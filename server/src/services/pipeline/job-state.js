// Trạng thái hàng đợi của một job: .dramacut/jobs/<jobId>/state.json (bền qua khởi động lại server).
// Mỗi tập 4 bước như màn Hàng đợi: Đo (measure) → Frame → Thoại (speech) → Claude. Claude chạy một lần cho cả job
// (task { ep: null, step: 'claude' } cuối hàng, trạng thái ở state.claude); chấm Claude từng tập chỉ báo Claude đã
// đọc/xem tập đó chưa.
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';

export const STEPS = ['measure', 'frame', 'speech', 'claude'];
// pending → running → done | cached | error; na = tập không cần bước này
export const FINISHED = ['done', 'cached', 'error', 'na'];
export const CLAUDE_TASK = { ep: null, step: 'claude' };
// F18: dịch sub sau Claude (chỉ khi job chọn ngôn ngữ sub); lỗi dịch không làm hỏng job, hộp Xuất dịch lại được
export const SUBS_TASK = { ep: null, step: 'subs' };

export const jobDir = (job) => path.join(job.cacheDir, 'jobs', job.jobId);
export const stateFile = (job) => path.join(jobDir(job), 'state.json');
export const logFile = (job) => path.join(jobDir(job), 'analyze.log');

const step = (status) => ({ status, pct: 0, ms: null, error: null });

// Thứ tự chạy theo spec F06: đọc SRT cả bộ (rẻ) → đo + frame các tập được xem → Whisper cho tập thiếu SRT → Claude.
// F20: OCR sub cứng chạy trước bước đo như SRT, để bước đo có câu thoại mà kẹp đầu/đuôi tập không cắt vào câu
export function planTasks(episodes, { subs = false } = {}) {
  const tasks = [];
  const early = (e) => e.srt || e.ocr;
  episodes.filter(early).forEach((e) => tasks.push({ ep: e.label, step: 'speech' }));
  episodes.filter((e) => e.view).forEach((e) => tasks.push({ ep: e.label, step: 'measure' }, { ep: e.label, step: 'frame' }));
  episodes.filter((e) => !early(e)).forEach((e) => tasks.push({ ep: e.label, step: 'speech' }));
  tasks.push({ ...CLAUDE_TASK });
  if (subs) tasks.push({ ...SUBS_TASK });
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
      ...(series.subSource === 'burned' ? { ocr: true } : {}),
      view: v,
      steps: { measure: step(v ? 'pending' : 'na'), frame: step(v ? 'pending' : 'na'), speech: step('pending'), claude: step('pending') },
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
    claude: step('pending'),
    subs: step(job.request.subLangs?.length ? 'pending' : 'na'),
    tasks: planTasks(episodes, { subs: Boolean(job.request.subLangs?.length) }),
    episodes,
  };
}

// Job tạo trước F07: Claude 'waiting' (chưa có bước Claude) → thêm bước Claude chờ chạy. Job đã 'analyzed' giữ nguyên,
// user bấm "Lên plan với Claude" (retry) mới chạy, không tự tốn quota.
function migrate(state) {
  state.subs ??= step('na');
  if (state.claude) return;
  state.claude = step('pending');
  state.tasks.push({ ...CLAUDE_TASK });
  for (const ep of state.episodes) if (ep.steps.claude?.status === 'waiting') ep.steps.claude = step('pending');
}

// Server tắt giữa chừng: bước đang chạy quay về chờ, job đang chạy xếp hàng lại
export function recoverState(state) {
  migrate(state);
  if (state.status === 'running') state.status = 'queued';
  // Claude chạy lại từ đầu: chấm từng tập cũng về chờ
  if (state.claude.status === 'running') settleClaudeEps(state, 'pending');
  for (const s of allSteps(state)) if (s.status === 'running') Object.assign(s, { status: 'pending', pct: 0 });
  return state;
}

const allSteps = (state) => [...state.episodes.flatMap((ep) => Object.values(ep.steps)), ...(state.claude ? [state.claude] : []), ...(state.subs ? [state.subs] : [])];

export const stepOf = (state, { ep, step: name }) => (ep == null ? state[name] : state.episodes.find((e) => e.label === ep)?.steps[name]);
export const hasErrors = (state) => state.tasks.some((t) => stepOf(state, t)?.status === 'error');
// Lỗi làm hỏng job: lỗi dịch sub không tính (plan vẫn dùng được, Xuất báo thiếu và dịch lại)
export const hasHardErrors = (state) => state.tasks.some((t) => t.step !== 'subs' && stepOf(state, t)?.status === 'error');
// Claude chỉ chạy khi mọi bước máy đã xong không lỗi (thiếu số đo thì plan sai)
export const nextTask = (state) => state.tasks.find((t) => stepOf(state, t)?.status === 'pending' && (t.ep != null || !hasErrors(state))) ?? null;

// Chấm Claude từng tập: tập Claude vừa đọc/xem là 'running', tập đọc trước đó 'done'
export function markClaudeEp(state, label) {
  const ep = state.episodes.find((e) => e.label === label);
  if (!ep || ep.steps.claude.status === 'running') return false;
  for (const e of state.episodes) if (e.steps.claude.status === 'running') e.steps.claude.status = 'done';
  Object.assign(ep.steps.claude, { status: 'running', pct: 0 });
  return true;
}

// Bước Claude của job xong / lỗi / quay về chờ: chấm từng tập theo
export function settleClaudeEps(state, status) {
  for (const e of state.episodes) Object.assign(e.steps.claude, { status, pct: status === 'done' ? 1 : 0 });
}

// Chạy lại: bước lỗi về chờ; withClaude (job analyzed / cần xem): chạy lại cả bước Claude
export function resetErrors(state, { withClaude = false } = {}) {
  for (const t of state.tasks) {
    const s = stepOf(state, t);
    if (s?.status === 'error' || (withClaude && (t.step === 'claude' || t.step === 'subs'))) Object.assign(s, { status: 'pending', pct: 0, error: null, code: null, outcome: null, ms: null });
  }
  if (state.claude.status === 'pending') settleClaudeEps(state, 'pending');
  return state;
}

export async function readState(job) {
  const { data } = await readJson(stateFile(job)).catch(() => ({ data: null }));
  return data && data.version === 1 && Array.isArray(data.episodes) ? data : null;
}

export const writeState = (job, state) => writeJsonAtomic(stateFile(job), state);
