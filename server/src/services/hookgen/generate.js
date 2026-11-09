// Lượt gen ảnh/video qua Claude + connector Higgsfield (F16). Server kiểm tham số theo catalog, tự PUT ảnh ref lên
// URL ký sẵn, theo dõi tool_use/tool_result để đẩy tiến độ (hookgen:run), tải kết quả về máy ngay khi xong
// (URL có hạn). quote = chỉ báo giá credit (get_cost), không tạo job. Mỗi hook 1 lượt, cả app tối đa 2 lượt.
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { modelOf, normalizeParams, toHiggsfield } from './catalog.js';
import { MCP_ENV, HIGGSFIELD_PREFIX } from './connectors.js';
import { createStreamTracker, isTerminal } from './higgsfield-stream.js';
import { generatePrompt, uploadPrompt, GEN_TOOLS, RELAY_SYSTEM_PROMPT } from './prompts.js';
import { parseGenReply } from './reply.js';
import { assetsDir } from './session-store.js';
import { download as downloadDefault, putUpload as putDefault, mimeOf } from './assets.js';

const MAX_PARALLEL = 2;
const MAX_STEPS = 80;
const TIMEOUT_MS = { image: 10 * 60_000, video: 30 * 60_000 };
// Lượt gen là việc máy móc (prompt đã chốt ở chặng trước): Sonnet effort thấp là đủ, rẻ
const ORCHESTRATOR = { model: 'sonnet', effort: 'low' };
let seq = 0;
const runId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

export function createGenerator({ runner, store, hub, connectors, castFile, cwdOf, download = downloadDefault, putUpload = putDefault }) {
  const running = new Map();

  const emit = (job, hook, run) => hub.broadcast('hookgen:run', { jobId: job.jobId, hookId: hook.hookId, run });
  async function patchRun(job, hook, id, fn) {
    let out = null;
    await store.update(job, hook, (s) => {
      const r = s.runs.find((x) => x.id === id);
      if (r) {
        fn(r, s);
        r.steps = r.steps.slice(-MAX_STEPS);
        out = r;
      }
    });
    if (out) emit(job, hook, out);
    return out;
  }
  const step = (job, hook, id, code, extra = {}) => patchRun(job, hook, id, (r) => r.steps.push({ t: new Date().toISOString(), code, ...extra }));

  // inputs (thứ tự = @Image1, @Image2…): 'cast:<file>' (ảnh ref máy, cần tải lên) | 'asset:<file>' (ảnh đã gen, dùng job_id).
  // Vai trò theo model: ảnh → image_references/image; video → @Image1 là ảnh khởi đầu, còn lại là ảnh tham chiếu
  // (chỉ khi model nhận). Model chỉ nhận chữ thì không gửi ảnh. → { local: [{ name, role, slot }], medias: [{ role, value }] }
  // medias giữ đúng chỗ theo @ImageN: ảnh cần tải lên để một ô trống (value null), điền sau khi tải xong.
  function resolveInputs(session, kind, model, inputs) {
    const assets = new Map(session.runs.flatMap((r) => r.assets ?? []).map((a) => [a.file, a]));
    const roleAt = (i) => (kind === 'image' ? model.refRole : i === 0 ? model.startRole : model.refRole);
    const cap = kind === 'image' ? model.maxRefs : 1 + (model.refRole ? model.maxRefs : 0);
    const local = [];
    const medias = [];
    inputs.slice(0, cap).forEach((inp, i) => {
      const role = roleAt(i);
      if (!role) return;
      const [type, name] = String(inp).split(/:(.+)/);
      if (type === 'asset' && assets.get(name)?.jobId) medias.push({ role, value: assets.get(name).jobId });
      else if (type === 'cast' && /^[A-Za-z0-9_.-]+$/.test(name ?? '')) {
        if (session.uploads[name]) medias.push({ role, value: session.uploads[name] });
        else {
          local.push({ name, role, slot: medias.length });
          medias.push({ role, value: null });
        }
      } else throw new HttpError(400, 'VALIDATION', `Unknown input ${inp}`);
    });
    if (kind === 'video' && !medias.length && !local.length) throw new HttpError(400, 'NO_START_IMAGE', 'Pick a start image first');
    return { local, medias };
  }

  async function start({ job, hook }, { kind, params = {}, prompt, inputs = [], quote = false }) {
    const norm = normalizeParams(kind, params.model, params);
    if (!norm) throw new HttpError(400, 'VALIDATION', 'Unknown model for this step');
    const text = String(prompt ?? '').trim();
    if (!text) throw new HttpError(400, 'VALIDATION', 'Prompt is empty');
    const key = `${job.jobId}/${hook.hookId}`;
    if (running.has(key)) throw new HttpError(409, 'GEN_BUSY', 'A generation is already running for this hook');
    if (running.size >= MAX_PARALLEL) throw new HttpError(409, 'GEN_LIMIT', 'Two generations are already running');
    const hf = await connectors.higgsfield();
    if (!hf.connected) throw new HttpError(409, 'HIGGSFIELD_OFF', 'Higgsfield is not connected in Claude');

    const model = modelOf(norm.model);
    const session = await store.get(job, hook);
    // Báo giá không cần ảnh ref (giá theo model + tham số): không tải ảnh lên Higgsfield khi chỉ hỏi giá
    const { local, medias } = quote ? { local: [], medias: [] } : resolveInputs(session, kind, model, inputs);
    const id = runId();
    const run = { id, kind, status: quote ? 'quoting' : local.length ? 'uploading' : 'generating', params: norm, prompt: text, inputs, jobIds: [], assets: [], cost: null, error: null, steps: [{ t: new Date().toISOString(), code: 'start' }], startedAt: new Date().toISOString(), finishedAt: null };
    const ctl = new AbortController();
    running.set(key, ctl);
    store.markLive(id, true);
    await store.update(job, hook, (s) => {
      s.runs.push(run);
      s.gen[kind] = { ...norm };
      s.prompts[kind] = text;
    });
    emit(job, hook, run);
    execute({ job, hook, id, kind, norm, text, local, medias, quote, signal: ctl.signal })
      .finally(() => { running.delete(key); store.markLive(id, false); });
    return run;
  }

  const claude = (job, extra) => runner.run({ cacheDir: cwdOf(job), systemPrompt: RELAY_SYSTEM_PROMPT, useMcp: true, env: MCP_ENV, ...ORCHESTRATOR, ...extra });

  async function execute({ job, hook, id, kind, norm, text, local, medias, quote, signal }) {
    const onStep = (s) => { step(job, hook, id, s.code, s.jobs ? { jobs: s.jobs } : {}); };
    try {
      // 1. Ảnh ref máy → media_upload (Claude) → server PUT → confirm ở lượt sau
      const confirmIds = [];
      if (local.length) {
        const tracker = createStreamTracker({ onStep });
        const files = local.map(({ name }) => ({ filename: name, content_type: mimeOf(name) ?? 'image/png' }));
        await claude(job, { prompt: uploadPrompt(files), allowTools: ['ToolSearch', `${HIGGSFIELD_PREFIX}media_upload`], maxTurns: 6, timeoutMs: 3 * 60_000, signal, onMessage: tracker.onMessage });
        const ups = tracker.state.uploads;
        if (ups.length !== local.length) throw new HttpError(502, 'UPLOAD_FAILED', 'Higgsfield did not return upload URLs');
        for (const [i, u] of ups.entries()) {
          await putUpload(u.uploadUrl, await castFile(job, local[i].name), { contentType: u.contentType ?? undefined });
          confirmIds.push(u.mediaId);
          medias[local[i].slot].value = u.mediaId;
        }
        await store.update(job, hook, (s) => { local.forEach(({ name }, i) => { s.uploads[name] = ups[i].mediaId; }); });
        await patchRun(job, hook, id, (r) => { r.status = quote ? 'quoting' : 'generating'; r.steps.push({ t: new Date().toISOString(), code: 'uploaded', n: ups.length }); });
      }

      // 2. Báo giá hoặc gen + chờ xong
      const tracker = createStreamTracker({ onStep });
      const params = toHiggsfield(norm, { prompt: text, medias });
      const { result } = await claude(job, { prompt: generatePrompt({ kind, params, confirmIds, quote }), allowTools: GEN_TOOLS, maxTurns: quote ? 8 : 60, timeoutMs: TIMEOUT_MS[kind], signal, onMessage: tracker.onMessage });
      const reply = (() => { try { return parseGenReply(result.text); } catch { return { jobs: [], cost: null, error: result.ok ? 'BAD_REPLY' : result.text.slice(0, 200) }; } })();
      if (tracker.state.unlimChoice) throw new HttpError(409, 'UNLIM_CHOICE', 'Higgsfield asked whether to use unlimited generations');
      const cost = tracker.state.cost ?? reply.cost;
      // Claude không gọi tool nào mà ghi lý do: báo rõ, không im lặng
      const refused = !tracker.state.payloads.some((p) => p.tool.startsWith('generate_')) && reply.error;
      if (refused) throw new HttpError(422, 'GEN_REFUSED', reply.error);
      if (quote && cost == null) throw new HttpError(502, 'QUOTE_EMPTY', reply.error ?? 'No price returned');
      if (quote) {
        await patchRun(job, hook, id, (r) => Object.assign(r, { status: 'quoted', cost, finishedAt: new Date().toISOString() }));
        return;
      }

      // Số liệu thô của tool trước, lời Claude bổ sung (URL Claude chép thiếu)
      const byId = new Map(reply.jobs.map((j) => [j.jobId, j]));
      for (const j of tracker.jobs()) byId.set(j.jobId, { ...byId.get(j.jobId), ...j, urls: j.urls.length ? j.urls : byId.get(j.jobId)?.urls ?? [] });
      const jobs = [...byId.values()];
      await patchRun(job, hook, id, (r) => Object.assign(r, { status: 'downloading', jobIds: jobs.map((j) => j.jobId), cost }));
      const assets = [];
      for (const j of jobs.filter((x) => isTerminal(x.status ?? '') && String(x.status).toLowerCase() === 'completed')) {
        for (const url of j.urls) {
          const got = await download(url, assetsDir(job, hook.hookId), `${kind}_${id}_${assets.length + 1}`, { kind });
          assets.push({ file: got.file, kind, jobId: j.jobId, url });
        }
      }
      if (!assets.length) {
        const bad = jobs.find((j) => ['nsfw', 'failed'].includes(String(j.status).toLowerCase()));
        throw new HttpError(502, bad ? `GEN_${String(bad.status).toUpperCase()}` : 'GEN_EMPTY', reply.error ?? 'No result');
      }
      await patchRun(job, hook, id, (r, s) => {
        Object.assign(r, { status: 'done', assets, finishedAt: new Date().toISOString() });
        r.steps.push({ t: r.finishedAt, code: 'done', n: assets.length });
        s.picks[kind] ??= assets[0].file;
      });
    } catch (err) {
      const canceled = err.name === 'AbortError';
      await patchRun(job, hook, id, (r) => {
        Object.assign(r, { status: canceled ? 'canceled' : 'error', error: canceled ? null : err.code ?? 'GEN_FAILED', finishedAt: new Date().toISOString() });
        r.steps.push({ t: r.finishedAt, code: canceled ? 'canceled' : 'error', detail: canceled ? null : String(err.message ?? '').slice(0, 400) });
      }).catch(() => {});
    }
  }

  function cancel({ job, hook }) {
    running.get(`${job.jobId}/${hook.hookId}`)?.abort();
    return { ok: true };
  }

  return { start, cancel, assetPath: (job, hook, file) => path.join(assetsDir(job, hook.hookId), path.basename(file)) };
}
