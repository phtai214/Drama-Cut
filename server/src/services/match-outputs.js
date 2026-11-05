// Quét ngược video export (F11): video đã render dùng đoạn nào của tập nào → bảng scenario thực tế.
// Mỗi lần quét là một bản ghi <appSupport>/matches/<id>.json (giữ 50 lần gần nhất), chạy lần lượt từng lần quét
// (nặng: ffmpeg + so khung), tiến độ qua SSE match-progress / match-done, hủy được. User sửa tay vai trò từng đoạn
// hoặc chữ scenario; bản máy tính vẫn giữ trong `auto` để "Về kết quả máy".
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { HttpError } from '../http-error.js';
import { createQueue, readJson, writeJsonAtomic } from '../store.js';
import { compareEpisodes } from './scan/labels.js';
import { episodeGray, extractGray, normalize, D } from './match/frames.js';
import { buildRuns, frameHits } from './match/correlate.js';
import { assignRoles, describe, toSegments } from './match/scenario.js';

const VIDEO_RE = /\.(mp4|mov|m4v)$/i;
const ROLES = ['ai-hook', 'payoff', 'body', 'end-card', 'unknown'];
const KEEP = 50;
const EP_SHARE = 0.4;

// Một worker cho cả lần quét: gửi bộ khung tập gốc một lần (chuyển hẳn bộ nhớ, không chép) rồi so từng video.
// Worker chết (lỗi, hết bộ nhớ) hoặc bị hủy → mọi lần so đang chờ / sau đó đều lỗi, hàng đợi không bao giờ treo.
function createCorrelator(S) {
  const worker = new Worker(new URL('./match/worker.js', import.meta.url));
  let dead = null;
  let pending = null;
  const fail = (err) => {
    dead = dead ?? err;
    pending?.reject(dead);
    pending = null;
  };
  worker.on('error', fail);
  worker.on('exit', () => fail(Object.assign(new Error('worker exited'), { code: 'WORKER_EXIT' })));
  worker.on('message', (m) => {
    if (m.type === 'pct') return pending?.onPct(m.pct);
    pending?.resolve(m);
    pending = null;
  });
  worker.postMessage({ type: 'set', S }, [S.buffer]);
  return {
    run(O, onPct, signal) {
      if (dead) return Promise.reject(dead);
      return new Promise((resolve, reject) => {
        pending = { resolve, reject, onPct };
        // Hủy giữa lúc so: dừng worker ngay (không chờ hết video)
        signal?.addEventListener('abort', () => worker.terminate(), { once: true });
        worker.postMessage({ type: 'run', O }, [O.buffer]);
      });
    },
    close: () => worker.terminate(),
  };
}

const exportId = (name) => /^video(\d+)_/i.exec(name)?.[1] ?? null;

// Khoảng tập trả phí của job mới nhất có hook B (job.json trong .dramacut/jobs): tách payoff A / B
export async function latestPaidRange(videoDir) {
  const jobsDir = path.join(videoDir, '.dramacut', 'jobs');
  const ids = (await fs.readdir(jobsDir).catch(() => [])).sort().reverse();
  for (const id of ids) {
    const job = await fs.readFile(path.join(jobsDir, id, 'job.json'), 'utf8').then(JSON.parse, () => null);
    if (Array.isArray(job?.request?.hookRange)) return job.request.hookRange;
  }
  return null;
}

export function createMatcher({ dir, series, hub, extract = extractGray, epGray = episodeGray, correlator = createCorrelator, now = () => new Date(), heavy = null }) {
  const root = path.join(dir, 'matches');
  const file = (id) => path.join(root, `${id}.json`);
  const running = new Map();
  let chain = Promise.resolve();
  // Mỗi bản ghi một hàng ghi: hai lần sửa tay sát nhau không mất lần đầu
  const queues = new Map();
  const serial = (id, fn) => {
    if (!queues.has(id)) queues.set(id, createQueue());
    return queues.get(id)(fn);
  };

  const save = (rec) => writeJsonAtomic(file(rec.id), rec);

  // Server tắt giữa lúc quét: bản ghi còn queued/running mà không có trong bộ nhớ → lỗi INTERRUPTED (quét lại được)
  async function settle(rec) {
    if (!rec || running.has(rec.id) || !['queued', 'running'].includes(rec.status)) return rec;
    const fixed = { ...rec, status: 'error', error: 'INTERRUPTED' };
    await save(fixed);
    return fixed;
  }

  // Giữ KEEP lần quét gần nhất, xóa bản ghi cũ hơn (file của tool, không phải của user)
  async function prune() {
    const names = (await fs.readdir(root).catch(() => [])).filter((f) => f.endsWith('.json')).sort().reverse();
    await Promise.all(names.slice(KEEP).map((n) => fs.rm(path.join(root, n), { force: true })));
  }

  async function list() {
    const names = (await fs.readdir(root).catch(() => [])).filter((f) => f.endsWith('.json')).sort().reverse();
    const recs = [];
    for (const n of names.slice(0, KEEP)) {
      const { data } = await readJson(path.join(root, n)).catch(() => ({ data: null }));
      if (data?.id) recs.push(await settle(data));
    }
    return recs;
  }

  async function get(id) {
    if (!/^m[0-9a-f]+$/.test(id ?? '')) throw new HttpError(404, 'MATCH_NOT_FOUND', 'Unknown match');
    const { data } = await readJson(file(id));
    if (!data) throw new HttpError(404, 'MATCH_NOT_FOUND', 'Unknown match');
    return settle(data);
  }

  async function start(body = {}) {
    const files = Array.isArray(body.files) ? body.files : [];
    if (!files.length || files.length > 50) throw new HttpError(400, 'VALIDATION', 'Pick 1–50 videos');
    for (const f of files) {
      if (typeof f !== 'string' || !path.isAbsolute(f) || !VIDEO_RE.test(f)) throw new HttpError(400, 'BAD_PATH', 'Absolute video paths required', { file: f });
      if (!(await fs.stat(f).then((s) => s.isFile(), () => false))) throw new HttpError(404, 'FILE_NOT_FOUND', 'Video not found', { file: f });
    }
    const s = await series.get(String(body.seriesId ?? ''));
    const eps = s.episodes.filter((e) => e.label && !e.branch && e.file).sort(compareEpisodes);
    if (!eps.length) throw new HttpError(400, 'NO_EPISODES', 'Series has no labeled episodes');
    const at = now();
    const rec = {
      id: `m${at.getTime()}${crypto.randomBytes(3).toString('hex')}`, at: at.toISOString(), seriesId: s.id, title: s.title, show: s.code, timer: body.timer !== false,
      paidRange: await latestPaidRange(s.videoDir),
      status: 'queued', pct: 0, error: null,
      videos: files.map((f) => ({ file: f, name: path.basename(f), exportId: exportId(path.basename(f)), status: 'pending' })),
    };
    await save(rec);
    await prune();
    const ctrl = new AbortController();
    running.set(rec.id, ctrl);
    // Trả bản chụp lúc tạo: bản trong hàng đợi đổi dần khi chạy
    const snapshot = structuredClone(rec);
    // Quét ngược giải mã video export: vào khe nặng chung với hàng đợi phân tích (nợ F11).
    // Hủy lúc đang chờ khe: vẫn gọi run() để nó ghi trạng thái "đã hủy" (run thấy signal.aborted ngay đầu)
    const exec = () => run(rec, s, eps, ctrl.signal);
    chain = chain.then(() => (heavy ? heavy.run(exec, { signal: ctrl.signal }).catch(() => exec()) : exec())).catch(() => {});
    return snapshot;
  }

  function progress(rec, pct, extra = {}) {
    rec.pct = Math.round(pct * 1000) / 1000;
    hub.broadcast('match-progress', { id: rec.id, pct: rec.pct, ...extra });
  }

  async function run(rec, s, eps, signal) {
    let corr = null;
    try {
      if (signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
      rec.status = 'running';
      await save(rec);
      const cacheDir = path.join(s.videoDir, '.dramacut');
      const grays = [];
      for (const [i, ep] of eps.entries()) {
        progress(rec, (EP_SHARE * i) / eps.length, { stage: 'episodes', label: ep.label });
        grays.push(await epGray(cacheDir, ep, path.join(s.videoDir, ep.file), { signal }));
      }
      const offsets = [];
      let n = 0;
      for (const g of grays) {
        offsets.push(n);
        n += g.length / D;
      }
      const all = new Uint8Array(n * D);
      grays.forEach((g, i) => all.set(g, offsets[i] * D));
      grays.length = 0;
      corr = correlator(normalize(all));
      const episodes = eps.map((e, i) => ({ label: e.label, order: i }));
      for (const [vi, v] of rec.videos.entries()) {
        const share = (1 - EP_SHARE) / rec.videos.length;
        const base = EP_SHARE + share * vi;
        progress(rec, base, { stage: 'video', file: v.name });
        try {
          const O = normalize(await extract(v.file, { signal }));
          const dur = O.length / D / 4;
          const m = await corr.run(O, (p) => progress(rec, base + share * p, { stage: 'video', file: v.name }), signal);
          const segments = assignRoles(toSegments(buildRuns(frameHits(m, offsets)), episodes));
          Object.assign(v, { status: 'done', dur: Math.round(dur * 100) / 100, segments, auto: segments.map((x) => x.role), ...describe(segments, { timer: rec.timer, paidRange: rec.paidRange }) });
        } catch (err) {
          // Hủy hoặc worker chết: dừng cả lần quét; lỗi đọc một video thì chỉ video đó lỗi
          if (signal.aborted || err.code === 'WORKER_EXIT' || !err.code) throw err;
          Object.assign(v, { status: 'error', error: err.code });
        }
        await save(rec);
      }
      rec.status = 'done';
      progress(rec, 1);
    } catch (err) {
      rec.status = signal.aborted ? 'canceled' : 'error';
      rec.error = signal.aborted ? null : (err.code ?? 'FAILED');
    } finally {
      corr?.close();
      running.delete(rec.id);
      await save(rec);
      hub.broadcast('match-done', { id: rec.id, status: rec.status });
    }
  }

  async function cancel(id) {
    const rec = await get(id);
    running.get(id)?.abort();
    return rec;
  }

  // Sửa tay: { roles?: [...], scenario?: string|null (null = về chữ máy tính), reset?: true }
  const edit = (id, index, body = {}) => serial(id, () => editOnce(id, index, body));

  async function editOnce(id, index, body) {
    if (running.has(id)) throw new HttpError(409, 'MATCH_RUNNING', 'Match is still running');
    const rec = await get(id);
    const v = rec.videos[Number(index)];
    if (!v || v.status !== 'done') throw new HttpError(404, 'VIDEO_NOT_FOUND', 'Unknown video');
    if (body.reset) {
      v.segments.forEach((s, i) => { s.role = v.auto[i]; });
      delete v.scenarioManual;
    }
    if (body.roles != null) {
      if (!Array.isArray(body.roles) || body.roles.length !== v.segments.length || !body.roles.every((r) => ROLES.includes(r))) {
        throw new HttpError(400, 'VALIDATION', 'roles must match segments');
      }
      // Đoạn không khớp tập nào không thể là body/payoff
      if (body.roles.some((r, i) => !v.segments[i].label && (r === 'body' || r === 'payoff'))) throw new HttpError(400, 'VALIDATION', 'Unmatched segment cannot be body or payoff');
      v.segments.forEach((s, i) => { s.role = body.roles[i]; });
    }
    if (body.timer != null) rec.timer = Boolean(body.timer);
    if (body.scenario === null) delete v.scenarioManual;
    else if (typeof body.scenario === 'string') {
      if (body.scenario.length > 300) throw new HttpError(400, 'VALIDATION', 'Scenario too long');
      v.scenarioManual = body.scenario.trim() || undefined;
    }
    for (const x of rec.videos.filter((y) => y.status === 'done')) Object.assign(x, describe(x.segments, { timer: rec.timer, paidRange: rec.paidRange }));
    v.edited = v.segments.some((s, i) => s.role !== v.auto[i]) || Boolean(v.scenarioManual);
    await save(rec);
    return rec;
  }

  return { start, list, get, cancel, edit, whenIdle: () => chain };
}
