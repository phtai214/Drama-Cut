'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  crypto = require('node:crypto'),
  { execFile } = require('node:child_process');
const { clipRules, maxClipBytes } = require('../../../../web/hook-ai/ref-rules.js');
const { mediaLog, withRefunds, failed } = require('./media-log.cjs');
const short = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 160) : '');
const bin = path.resolve(__dirname, '../../../../node_modules/.bin/higgsfield');
const cli = fs.existsSync(bin) ? bin : 'higgsfield';
const runCli = (args, timeout = 18000) =>
  new Promise((resolve, reject) =>
    execFile(cli, [...args, '--json'], { timeout, maxBuffer: 4e6 }, (e, out, err) => {
      if (e) return reject(Object.assign(Error('cli'), { detail: e.killed ? '' : plainError(err) }));
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(Error('format'));
      }
    }),
  );
// The last line the tool printed, without links or ids that mean nothing to a person.
const ansi = new RegExp(String.fromCharCode(27) + '\\[[\\d;]*m', 'g');
const plainError = (text) =>
  String(text || '')
    .replace(ansi, '')
    .replace(/https?:\/\/\S+/g, '')
    .trim()
    .split('\n')
    .at(-1)
    .slice(0, 240);
// Some models name references their own way. The editor keeps one form and it is changed when sending.
const nativeTags = (id, prompt) =>
  id === 'kling_4_5_preview'
    ? prompt.replace(/@image[ \t]*(\d+)\b/gi, '<<<image_$1>>>')
    : id === 'kling_image_4_0'
      ? prompt.replace(/@image[ \t]*(\d+)\b/gi, '@image_$1')
      : prompt;
const ticket = () => crypto.randomUUID();
const valid = (id) => typeof id === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
function quote(x) {
  const cost = x.cost?.credits_exact ?? x.credits_exact ?? x.cost?.credits ?? x.credits ?? x.cost;
  if (!Number.isFinite(cost) || cost < 0 || Object.keys(x.adjustments || {}).length) throw Error('price');
  const original = x.original_credits ?? x.cost?.original_credits ?? x.credits_before_discount;
  const discount = x.discount_percent ?? x.cost?.discount_percent;
  return {
    cost,
    at: Date.now(),
    original: Number.isFinite(original) && original > cost ? original : null,
    discount: Number.isFinite(discount) && discount > 0 && discount <= 100 ? discount : null,
  };
}
function spec(models, v, withMedia = false) {
  const { type, id, ratio, res, duration, mode } = v;
  if (!['video', 'image'].includes(type) || id === 'auto') throw Error();
  const m = models[type].find((x) => x.id === id);
  if (!m || m.unknown) throw Error();
  const p = (k) => m.parameters.find((x) => x.name === k);
  const args = [id];
  if (ratio && ratio !== 'Mặc định') {
    if (!m.aspect_ratios.includes(ratio)) throw Error();
    args.push('--aspect-ratio', ratio);
  }
  if (res && res !== 'Mặc định') {
    const r = p('resolution') || p('quality') || p('mode');
    if (!r?.options?.some((x) => String(x) === res)) throw Error();
    args.push('--' + r.name, res);
  }
  if (type === 'video') {
    const d = p('duration') || m.duration_range || {},
      n = Number(duration);
    if (duration) {
      if (
        !Number.isInteger(n) ||
        !((d.options || m.durations)?.some((x) => Number(x) === n) || (n >= d.min && n <= d.max))
      )
        throw Error();
      args.push('--duration', String(n));
    }
    if (withMedia) {
      const roles = m.medias.flatMap((x) => x.roles || []);
      if (
        mode === 'frames'
          ? !['start_image', 'end_image'].every((r) => roles.includes(r))
          : mode !== 'refs' || !roles.includes('image_references')
      )
        throw Error();
      const opts = p('mode')?.options || [];
      const select = opts.includes('omni_reference')
        ? 'omni_reference'
        : opts.includes('reference-to-video')
          ? mode === 'refs'
            ? 'reference-to-video'
            : 'image-to-video'
          : null;
      if (select && !args.includes('--mode')) args.push('--mode', select);
    }
  }
  return args;
}
function createBridge({ catalog, dir, download, call = runCli }) {
  const prices = new Map();
  const store = path.join(dir, 'jobs');
  const registry = new Map();
  const writing = new Map();
  const fsp = fs.promises;
  let current = structuredClone(catalog),
    synced = 0,
    updating;
  async function models() {
    if (Date.now() - synced > 600000) {
      updating ??= Promise.all(
        ['video', 'image'].map(async (type) => {
          const rows = await call(['model', 'list', '--' + type]);
          if (!Array.isArray(rows) || !rows.length) throw Error();
          const result = [];
          for (const row of rows) {
            const id = row.job_type;
            if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(id) || id === 'auto') continue;
            const saved = catalog[type].find((m) => m.id === id);
            if (saved) {
              result.push({ ...saved, name: row.display_name || saved.name });
              continue;
            }
            result.push({
              id,
              name: row.display_name || id,
              output_type: type,
              parameters: [],
              medias: [],
              aspect_ratios: [],
              unknown: true,
            });
          }
          if (!result.length) throw Error();
          return [type, result];
        }),
      )
        .then((entries) => {
          current = Object.fromEntries(entries);
          synced = Date.now();
        })
        .catch(() => {})
        .finally(() => {
          updating = null;
        });
      await updating;
    }
    return { ...current, synced };
  }
  async function describe(type, id) {
    const m = current[type]?.find((x) => x.id === id);
    if (!m || !['video', 'image'].includes(type)) throw Error('model');
    if (!m.unknown) return m;
    const raw = await call(['model', 'get', id]);
    const fields = raw.params,
      roles = fields
        .filter((x) => ['start_image', 'end_image', 'image_references', 'video_references'].includes(x.name))
        .map((x) => x.name);
    const parameters = fields.map((p) => ({ ...p, options: p.enum, min: p.min ?? p.minimum, max: p.max ?? p.maximum }));
    Object.assign(m, {
      parameters,
      medias: [{ roles }],
      aspect_ratios: parameters.find((x) => x.name === 'aspect_ratio')?.options || [],
      unknown: false,
    });
    return m;
  }
  async function writeJob(id, meta) {
    await fsp.mkdir(store, { recursive: true, mode: 0o700 });
    const temp = path.join(store, id + '.' + ticket() + '.tmp');
    await fsp.writeFile(temp, JSON.stringify(meta), { mode: 0o600 });
    await fsp.rename(temp, path.join(store, id + '.json'));
    registry.set(id, meta);
  }
  async function job(id) {
    if (!valid(id)) throw Error('job');
    if (!registry.has(id)) registry.set(id, JSON.parse(await fsp.readFile(path.join(store, id + '.json'), 'utf8')));
    return registry.get(id);
  }

  async function price(models, q) {
    const args = spec(models, Object.fromEntries(q)),
      key = JSON.stringify(args),
      old = prices.get(key);
    if (old && Date.now() - old.at < 10000) return old.request;
    if (prices.size > 120) prices.clear();
    const request = call(['generate', 'cost', ...args, '--prompt', 'A cinematic scene.']).then(quote);
    prices.set(key, { at: Date.now(), request });
    return request;
  }
  const drafts = new Map(),
    uploads = new Map();
  async function upload(data, dir, i) {
    if (typeof data !== 'string' || data.length > 11200000) throw Error();
    const m = data.match(/^data:image\/(jpeg|webp|png);base64,/);
    if (!m) throw Error();
    const bytes = Buffer.from(data.slice(m[0].length), 'base64');
    if (!(
      (m[1] === 'jpeg' && bytes[0] === 255 && bytes[1] === 216) ||
      (m[1] === 'png' && bytes.subarray(1, 4).toString() === 'PNG') ||
      (m[1] === 'webp' && bytes.subarray(8, 12).toString() === 'WEBP')
    ))
      throw Error();
    return uploadBytes(bytes, dir, i, m[1]);
  }
  async function uploadBytes(bytes, dir, i, ext) {
    const key = crypto.createHash('sha256').update(bytes).digest('hex'),
      old = uploads.get(key);
    if (old && Date.now() - old.at < 900000) return old.id;
    if (uploads.size > 256) uploads.clear();
    const file = path.join(dir, i + '.' + ext);
    fs.writeFileSync(file, bytes, { mode: 0o600 });
    const x = await call(['upload', 'create', file], 90000),
      id = x.id || x.upload_id || x.media_id || x.data?.id || x;
    if (!valid(id)) throw Error('upload');
    uploads.set(key, { at: Date.now(), id });
    return id;
  }
  function mediaArgs(mode, ids) {
    return mode === 'frames'
      ? ['--start-image', ids[0], '--end-image', ids[1]]
      : ids.flatMap((id) => ['--image-references', id]);
  }
  function videoExt(b) {
    if (b.length > 12 && b.toString('ascii', 4, 8) === 'ftyp')
      return b.toString('ascii', 8, 12) === 'qt  ' ? 'mov' : 'mp4';
    if (b.length > 32 && b.readUInt32BE(0) === 0x1a45dfa3 && b.subarray(0, 256).includes('webm')) return 'webm';
    throw Error('format');
  }
  async function prepare(models, x, videos = [], direct = false) {
    const args = spec(models, x, true);
    if (typeof x.prompt !== 'string' || !Array.isArray(x.images)) throw Error();
    if (x.sheet && !x.images.length) throw Error('mapping');
    const refsInPrompt = new Set([...x.prompt.matchAll(/@image[ \t]*(\d+)\b/gi)].map((m) => +m[1]));
    if (refsInPrompt.size !== x.images.length || x.images.some((_, i) => !refsInPrompt.has(i + 1)))
      throw Error('mapping');
    const m = models[x.type].find((m) => m.id === x.id);
    const rule = clipRules(m),
      refs = x.mode === 'refs' && x.type === 'video';
    const tags = new Set([...x.prompt.matchAll(/@video[ \t]*(\d+)\b/gi)].map((a) => +a[1]));
    if (
      videos.length > (refs ? rule.max : 0) ||
      tags.size !== videos.length ||
      videos.some((_, i) => !tags.has(i + 1)) ||
      (rule.motion && !videos.length) ||
      videos.reduce((n, v) => n + v.size, 0) > maxClipBytes
    )
      throw Error('clips');
    for (const file of videos) videoExt(Buffer.from(await file.slice(0, 256).arrayBuffer()));

    if (
      typeof x.prompt !== 'string' ||
      !x.prompt.trim() ||
      x.prompt.length > 24000 ||
      /^\s*-|\0/.test(x.prompt) ||
      !Array.isArray(x.images) ||
      (x.mode === 'frames'
        ? x.type !== 'video' || x.images.length !== 2
        : x.mode !== 'refs' ||
          x.images.length < (x.type === 'video' && (!videos.length || rule.motion) ? 1 : 0) ||
          x.images.length >
            require('../../../../web/hook-ai/ref-rules.js').refLimit(models[x.type].find((m) => m.id === x.id)))
    )
      throw Error();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hooklab-'));
    try {
      const ids = [];
      for (let start = 0; start < x.images.length; start += 3) {
        const rows = await Promise.allSettled(
          x.images
            .slice(start, start + 3)
            .map(async (data, i) =>
              valid(data?.job) && (await job(data.job)).type === 'image' ? data.job : upload(data, dir, start + i),
            ),
        );
        for (const row of rows) {
          if (row.status === 'rejected') throw row.reason;
          ids.push(row.value);
        }
      }
      args.push(...mediaArgs(x.mode, ids));
      for (const [i, file] of videos.entries()) {
        const data = Buffer.from(await file.arrayBuffer());
        args.push('--video-references', await uploadBytes(data, dir, 'clip' + i, videoExt(data)));
      }
      args.push('--prompt', nativeTags(x.id, x.prompt));
      const label = { film: short(x.film), name: short(x.name) };
      if (direct) {
        const [priceNow, acc] = await Promise.all([call(['generate', 'cost', ...args]), call(['account', 'status'])]);
        const { cost } = quote(priceNow);
        return { ...(await create({ args, type: x.type, label }, acc, cost)), cost };
      }
      const bill = quote(await call(['generate', 'cost', ...args])),
        token = ticket();
      for (const [k, p] of drafts) if (Date.now() - p.bill.at >= 60000) drafts.delete(k);
      drafts.set(token, { args, bill, type: x.type, label });
      return { token, ...bill };
    } finally {
      fs.rmSync(dir, { force: true, recursive: true });
    }
  }
  async function submit({ token, approved }) {
    const plan = drafts.get(token);
    if (!plan || plan.bill.cost !== approved || Date.now() - plan.bill.at >= 60000) throw Error('expired');
    drafts.delete(token);
    const { args } = plan;
    const [priceNow, acc] = await Promise.all([call(['generate', 'cost', ...args]), call(['account', 'status'])]);
    const bill = quote(priceNow);
    if (bill.cost !== approved) return { error: 'changed', cost: bill.cost };
    return create(plan, acc, approved);
  }
  const requests = new Map();
  async function generate(input, videos) {
    const id = input.requestId;
    if (!valid(id)) throw Error('missing request id');
    if (requests.has(id)) return requests.get(id);
    const result = prepare(current, input, videos, true);
    requests.set(id, result);
    setTimeout(() => requests.delete(id), 3600000).unref();
    return result;
  }
  async function create({ args, type, label }, acc, approved) {
    await fsp.mkdir(store, { recursive: true, mode: 0o700 });
    if (!Number.isFinite(acc.credits) || acc.credits < approved) return { error: 'balance' };
    try {
      const x = await call(['generate', 'create', ...args], 100000);
      const body = x.data || x;
      const result = body.jobs || body.job || body;
      const first = Array.isArray(result) ? result[0] : result,
        id = first?.job_id || first?.id || first?.job_ids?.[0] || first;
      if (!valid(id)) throw Error();
      await writeJob(id, { type, price: approved, model: args[0], at: Date.now(), ...label });
      return { id };
    } catch (e) {
      return { error: 'unknown', detail: e.detail || '' };
    }
  }
  async function status(id) {
    const meta = await job(id);
    if (meta.file && fs.existsSync(path.join(dir, meta.file)))
      return { state: 'done', cost: meta.cost, url: '/api/hook-ai/assets/' + meta.file };
    const raw = await call(['generate', 'get', id]),
      x = raw.job || raw.data || raw;
    const s = String(x.status).toLowerCase(),
      url = x.result_url || x.result?.url;
    const cost = x.credits_used ?? x.cost?.credits_exact ?? x.cost?.credits;
    const state =
      ['completed', 'succeeded', 'finished'].includes(s) && typeof url === 'string' && /^https:\/\//i.test(url)
        ? 'done'
        : failed(s)
          ? 'failed'
          : /pending|queue|wait|created/.test(s)
            ? 'wait'
            : 'running';
    if (state === 'failed') {
      const detail = [x.error, x.error_message, x.failure_reason, x.message].find((t) => typeof t === 'string' && t);
      const [row] = withRefunds(
        [{ state, at: meta.at || Date.parse(x.created_at) || 0, price: meta.price, display: x.display_name || '' }],
        await transactions().catch(() => []),
      );
      if (meta.state !== 'failed') await writeJob(id, { ...meta, state, reason: s });
      return { state, reason: s, detail: plainError(detail), refunded: row.refunded };
    }
    if (state !== 'done') return { state };
    if (!writing.has(id)) {
      const task = download(url, dir, id, { kind: meta.type })
        .then(async ({ file }) => {
          const saved = { ...meta, file, cost: Number.isFinite(cost) ? cost : null };
          await writeJob(id, saved);
          return { state, url: '/api/hook-ai/assets/' + file, cost: saved.cost };
        })
        .finally(() => writing.delete(id));
      writing.set(id, task);
    }
    return writing.get(id);
  }
  const transactions = async () => {
    const x = await call(['account', 'transactions', '--size', '100']);
    return Array.isArray(x) ? x : x.items || [];
  };
  // What Higgsfield last answered, kept on disk so the log opens at once, also after a restart.
  const mediaFile = path.join(dir, 'media-log.json');
  let known = null,
    asking = null;
  const rows = (x) => (Array.isArray(x) ? x : x.items || x.jobs || x.data || []);
  async function askHistory() {
    const list = (kind) => call(['generate', 'list', '--' + kind, '--size', '100']);
    const answers = await Promise.all([list('image'), list('video'), transactions()].map((p) => p.catch(() => null)));
    if (answers.every((x) => !x)) return;
    const [images, videos, moves] = answers.map((x) => x || []);
    const old = new Map((known?.remote || []).map((x) => [x.id, x]));
    for (const { id, status, display_name, job_type, created_at, result_url } of [...rows(images), ...rows(videos)])
      old.set(id, { id, status, display_name, job_type, created_at, result_url: !!result_url });
    known = {
      at: Date.now(),
      remote: [...old.values()],
      moves: answers[2]
        ? moves.map(({ action, credits, created_at, display_name }) => ({ action, credits, created_at, display_name }))
        : known?.moves || [],
    };
    await fsp.writeFile(mediaFile, JSON.stringify(known), { mode: 0o600 }).catch(() => {});
  }
  async function history(wait) {
    const files = await fsp.readdir(store).catch(() => []);
    const stored = (
      await Promise.all(
        files
          .filter((f) => /^[\da-f-]{36}\.json$/i.test(f))
          .map(async (f) => ({ id: f.slice(0, -5), ...(await job(f.slice(0, -5)).catch(() => ({}))) })),
      )
    ).filter((x) => x.type);
    if (!stored.length) return { rows: [], fresh: true };
    known ??= await fsp
      .readFile(mediaFile, 'utf8')
      .then(JSON.parse)
      .catch(() => null);
    const recent = () => !!known && Date.now() - known.at < 15000;
    if (!recent()) {
      asking ??= askHistory().finally(() => (asking = null));
      if (wait) await asking;
    }
    return { rows: mediaLog(stored, known?.remote || [], known?.moves || []), fresh: wait || recent() };
  }
  let working = 0;
  async function handle(req, res) {
    const send = (x) => {
      res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' });
      res.end(JSON.stringify(x));
    };
    const run = req.path === '/hf/run',
      poll = req.path === '/hf/status';
    if (working >= 6 && !poll) return send({ error: 'busy' });
    if (!poll) working++;
    try {
      const mime = req.headers['content-type'],
        multi = mime.startsWith('multipart/form-data');
      const cap = poll || run ? 2048 : 45000000 + (multi ? maxClipBytes + 65536 : 0);
      let size = 0,
        parts = [];
      for await (const b of req) {
        size += b.length;
        if (size > cap) throw Error();
        parts.push(b);
      }
      const bytes = Buffer.concat(parts);
      const form = multi ? await new Response(bytes, { headers: { 'Content-Type': mime } }).formData() : null;
      const raw = form ? form.get('settings') : bytes.toString('utf8');
      if (typeof raw !== 'string' || raw.length > 45000000) throw Error();
      const v = JSON.parse(raw);
      const clips = form?.getAll('clip');
      send(
        await (poll
          ? status(v.id)
          : run
            ? submit(v)
            : req.path === '/hf/generate'
              ? generate(v, clips)
              : prepare(current, v, clips)),
      );
    } catch (e) {
      const why = ['mapping', 'clips', 'price', 'upload', 'cli'].includes(e.message) ? e.message : '';
      send({ error: e.message === 'expired' ? 'expired' : 'unavailable', why, detail: e.detail || '' });
    } finally {
      if (!poll) working--;
    }
  }
  return {
    models,
    describe,
    price: (q) => price(current, q),
    handle,
    status,
    history,
    submit,
    generate,
    prepare: (x, videos) => prepare(current, x, videos),
  };
}
module.exports = { createBridge, cli, quote, spec };
