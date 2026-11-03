// Trạng thái hàng đợi của một job: .dramacut/jobs/<jobId>/state.json (bền qua khởi động lại server).
// Mỗi tập 4 bước như màn Hàng đợi: Đo (measure) → Frame → Thoại (speech) → Claude (F07).
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';

export const STEPS = ['measure', 'frame', 'speech', 'claude'];
// pending → running → done | cached | error; na = tập không cần bước này; waiting = chờ F07
export const FINISHED = ['done', 'cached', 'error', 'na', 'waiting'];

export const jobDir = (job) => path.join(job.cacheDir, 'jobs', job.jobId);
export const stateFile = (job) => path.join(jobDir(job), 'state.json');
export const logFile = (job) => path.join(jobDir(job), 'analyze.log');

const step = (status) => ({ status, pct: 0, ms: null, error: null });

// Thứ tự chạy theo spec F06: đọc SRT cả bộ (rẻ) → đo + frame các tập được xem → Whisper cho tập thiếu SRT
export function planTasks(episodes) {
  const tasks = [];
  episodes.filter((e) => e.srt).forEach((e) => tasks.push({ ep: e.label, step: 'speech' }));
  episodes.filter((e) => e.view).forEach((e) => tasks.push({ ep: e.label, step: 'measure' }, { ep: e.label, step: 'frame' }));
  episodes.filter((e) => !e.srt).forEach((e) => tasks.push({ ep: e.label, step: 'speech' }));
  return tasks;
}

export function initialState(job, series, { status = 'queued' } = {}) {
  const byLabel = new Map(series.episodes.map((e) => [e.label, e]));
  const view = new Set(job.episodesToView);
  const episodes = job.episodesToRead.map((label) => {
    const e = byLabel.get(label) ?? {};
    const v = view.has(label);
    return {
      label,
      dur: e.dur ?? 0,
      srt: Boolean(e.srt),
      view: v,
      steps: { measure: step(v ? 'pending' : 'na'), frame: step(v ? 'pending' : 'na'), speech: step('pending'), claude: step('waiting') },
    };
  });
  return {
    version: 1,
    jobId: job.jobId,
    seriesId: job.seriesId,
    title: series.title,
    show: job.show,
    batch: job.batch,
    mode: job.request.mode,
    createdAt: job.createdAt,
    status,
    startedAt: null,
    finishedAt: null,
    eta: null,
    tasks: planTasks(episodes),
    episodes,
  };
}

// Server tắt giữa chừng: bước đang chạy quay về chờ, job đang chạy xếp hàng lại
export function recoverState(state) {
  if (state.status === 'running') state.status = 'queued';
  for (const ep of state.episodes) for (const s of Object.values(ep.steps)) if (s.status === 'running') Object.assign(s, { status: 'pending', pct: 0 });
  return state;
}

export const stepOf = (state, { ep, step: name }) => state.episodes.find((e) => e.label === ep)?.steps[name];
export const nextTask = (state) => state.tasks.find((t) => stepOf(state, t)?.status === 'pending') ?? null;
export const hasErrors = (state) => state.tasks.some((t) => stepOf(state, t)?.status === 'error');

// Chạy lại: bước lỗi về chờ
export function resetErrors(state) {
  for (const t of state.tasks) {
    const s = stepOf(state, t);
    if (s?.status === 'error') Object.assign(s, { status: 'pending', pct: 0, error: null, ms: null });
  }
  return state;
}

export async function readState(job) {
  const { data } = await readJson(stateFile(job)).catch(() => ({ data: null }));
  return data && data.version === 1 && Array.isArray(data.episodes) ? data : null;
}

export const writeState = (job, state) => writeJsonAtomic(stateFile(job), state);
