// Hàng đợi phân tích: bền (state.json trong từng job folder, khởi động lại server thì chạy tiếp), chạy đúng
// 1 bước nặng một lúc trên toàn máy, job cũ trước. Tạm dừng / hủy dừng ngay tiến trình ffmpeg/whisper đang chạy;
// bước đó quay về chờ (kết quả ghi nguyên tử nên không có file dở). SSE: job, job-progress, job-log, job-done.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, createQueue } from './store.js';
import { cacheDir } from './services/series-store.js';
import { HttpError } from './http-error.js';
import { initialState, recoverState, readState, writeState, logFile, nextTask, stepOf, hasErrors, resetErrors } from './services/pipeline/job-state.js';
import { createRates, estimateRemaining } from './services/pipeline/eta.js';

const LOG_KEEP = 500;
const ACTIVE = ['queued', 'running'];

export function createJobQueue({ settings, series, pipeline, hub, notify = async () => {}, now = () => Date.now(), progressMs = 250 }) {
  const entries = new Map();
  const rates = createRates();
  let active = null;
  let loop = null;
  let again = false;

  const iso = () => new Date(now()).toISOString();
  const publish = (e) => hub.broadcast('job', e.state);
  const persist = (e) => e.save(() => writeState(e.job, e.state));
  const eta = (e) => { e.state.eta = estimateRemaining(e.state, rates); };

  // code: queued | start | done | cached | error | stopped | paused | resumed | canceled | retry | finished
  function log(e, task, code, note = null) {
    const entry = { t: iso(), ep: task?.ep ?? null, step: task?.step ?? null, code, note };
    e.logs.push(entry);
    if (e.logs.length > LOG_KEEP) e.logs.shift();
    fs.appendFile(logFile(e.job), `${JSON.stringify(entry)}\n`).catch(() => {});
    hub.broadcast('job-log', { jobId: e.job.jobId, entry });
  }

  function find(id) {
    const e = entries.get(id);
    if (!e) throw new HttpError(404, 'JOB_NOT_FOUND', 'Job not found');
    return e;
  }

  const track = (job, state, logs = []) => {
    const e = { job, state, logs, save: createQueue() };
    entries.set(job.jobId, e);
    return e;
  };

  async function readLogs(job) {
    const text = await fs.readFile(logFile(job), 'utf8').catch(() => '');
    return text.split('\n').filter(Boolean).slice(-LOG_KEEP).flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });
  }

  // Lúc khởi động: đọc mọi job của các phim trong Thư viện
  async function load() {
    for (const videoDir of (await settings.get()).knownSeries) {
      const dir = path.join(cacheDir(videoDir), 'jobs');
      for (const id of await fs.readdir(dir).catch(() => [])) {
        if (entries.has(id)) continue;
        const { data: job } = await readJson(path.join(dir, id, 'job.json')).catch(() => ({ data: null }));
        if (!job?.jobId) continue;
        let state = await readState(job);
        if (state) recoverState(state);
        else {
          // Job tạo trước khi có hàng đợi: hiện ra nhưng chờ user bấm Tiếp tục, không tự chạy việc nặng
          const s = await series.get(job.seriesId).catch(() => null);
          if (!s) continue;
          state = initialState(job, s, { status: 'paused' });
        }
        await persist(track(job, state, await readLogs(job)));
      }
    }
    kick();
  }

  async function add(job) {
    const s = await series.get(job.seriesId);
    const e = track(job, initialState(job, s));
    eta(e);
    await persist(e);
    log(e, null, 'queued');
    publish(e);
    kick();
    return e.state;
  }

  async function finalize(e) {
    Object.assign(e.state, { status: hasErrors(e.state) ? 'error' : 'analyzed', finishedAt: iso(), eta: 0 });
    await persist(e);
    log(e, null, 'finished', e.state.status);
    publish(e);
    hub.broadcast('job-done', { jobId: e.job.jobId, status: e.state.status });
    await notify(e.state).catch(() => {});
  }

  async function runOne(e, task) {
    const s = stepOf(e.state, task);
    const ep = e.state.episodes.find((x) => x.label === task.ep);
    if (e.state.status !== 'running') Object.assign(e.state, { status: 'running', startedAt: e.state.startedAt ?? iso() });
    Object.assign(s, { status: 'running', pct: 0, error: null });
    const controller = new AbortController();
    active = { jobId: e.job.jobId, controller };
    const started = now();
    eta(e);
    await persist(e);
    publish(e);
    log(e, task, 'start');

    let last = 0;
    const onPct = (p) => {
      s.pct = Math.max(0, Math.min(1, p));
      if (now() - last < progressMs) return;
      last = now();
      eta(e);
      hub.broadcast('job-progress', { jobId: e.job.jobId, ep: task.ep, step: task.step, pct: s.pct, eta: e.state.eta });
    };
    try {
      const r = await pipeline.runTask(e.job, task, { signal: controller.signal, onPct });
      const ms = now() - started;
      Object.assign(s, { status: r.cached ? 'cached' : 'done', pct: 1, ms });
      if (!r.cached) rates.learn(task.step, ep, ms);
      log(e, task, r.cached ? 'cached' : 'done', r.note ?? null);
    } catch (err) {
      if (controller.signal.aborted) {
        Object.assign(s, { status: 'pending', pct: 0 });
        log(e, task, 'stopped');
      } else {
        Object.assign(s, { status: 'error', pct: 0, error: err.message, ms: now() - started });
        log(e, task, 'error', err.message);
      }
    } finally {
      active = null;
    }
    eta(e);
    await persist(e);
    publish(e);
  }

  async function drain() {
    for (;;) {
      const e = [...entries.values()].filter((x) => ACTIVE.includes(x.state.status)).sort((p, q) => p.state.createdAt.localeCompare(q.state.createdAt))[0];
      if (!e) return;
      const task = nextTask(e.state);
      if (task) await runOne(e, task);
      else await finalize(e);
    }
  }

  // Một vòng chạy duy nhất; gọi lúc đang chạy thì vòng đó xét lại hàng đợi trước khi dừng
  function kick() {
    if (loop) {
      again = true;
      return loop;
    }
    loop = (async () => {
      do {
        again = false;
        await drain();
      } while (again);
    })()
      // Lỗi ngoài dự kiến (vd. không ghi được state.json): ghi log, vòng sau vẫn chạy được
      .catch((err) => console.error('[queue]', err))
      .finally(() => { loop = null; });
    return loop;
  }

  async function transition(id, allowed, status, code) {
    const e = find(id);
    if (!allowed.includes(e.state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${e.state.status}`);
    e.state.status = status;
    if (active?.jobId === id && !ACTIVE.includes(status)) active.controller.abort();
    eta(e);
    await persist(e);
    log(e, null, code);
    publish(e);
    kick();
    return e.state;
  }

  return {
    load,
    add,
    list: () => [...entries.values()].map((e) => e.state).sort((p, q) => q.createdAt.localeCompare(p.createdAt)),
    get(id) {
      const e = find(id);
      return { state: e.state, job: e.job, logs: e.logs };
    },
    pause: (id) => transition(id, ACTIVE, 'paused', 'paused'),
    resume: (id) => transition(id, ['paused'], 'queued', 'resumed'),
    cancel: (id) => transition(id, [...ACTIVE, 'paused'], 'canceled', 'canceled'),
    async retry(id) {
      const e = find(id);
      if (!['error', 'canceled', 'analyzed'].includes(e.state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${e.state.status}`);
      resetErrors(e.state);
      Object.assign(e.state, { finishedAt: null });
      return transition(id, [e.state.status], 'queued', 'retry');
    },
    // Phim đang có job chạy/xếp hàng (chặn xóa cache giữa chừng)
    busy: (seriesId) => [...entries.values()].some((e) => e.state.seriesId === seriesId && ACTIVE.includes(e.state.status)),
    whenIdle: () => loop ?? Promise.resolve(),
  };
}
