// Hàm thuần cho màn Hàng đợi: tiến độ, nút theo trạng thái, nhãn bước, thời gian, lọc log.
export const STEPS = ['measure', 'frame', 'speech', 'claude'];
const FINISHED = ['done', 'cached', 'error'];

// Badge trạng thái job (docs/03: màu chỉ cho trạng thái)
export const STATUS_TONE = { queued: 'queued', running: 'running', paused: 'queued', canceled: 'queued', error: 'error', analyzed: 'done', done: 'done', review: 'warning' };

// Bước của một task; task Claude cả job có ep null (trạng thái ở state.claude)
export const stepOf = (state, { ep, step }) => (ep == null ? state[step] : state.episodes.find((e) => e.label === ep)?.steps[step]);

// Tiến độ cả job theo số bước (bước đang chạy tính phần %)
export function jobProgress(state) {
  let done = 0;
  let part = 0;
  for (const t of state.tasks) {
    const s = stepOf(state, t);
    if (!s) continue;
    if (FINISHED.includes(s.status)) done++;
    else if (s.status === 'running') part += s.pct ?? 0;
  }
  const total = state.tasks.length;
  return { done, total, ratio: total ? Math.min(1, (done + part) / total) : 1 };
}

export const errorCount = (state) => state.tasks.filter((t) => stepOf(state, t)?.status === 'error').length;

// Nút ở đầu chi tiết job
export function jobActions(state) {
  switch (state.status) {
    case 'queued':
    case 'running':
      return ['pause', 'cancel'];
    case 'paused':
      return ['resume', 'cancel'];
    case 'error':
    case 'canceled':
      return ['retry', 'hide'];
    // Job trước F07: máy xong, chưa lên plan
    case 'analyzed':
      return ['plan', 'hide'];
    case 'review':
      return ['studio', 'replan', 'hide'];
    case 'done':
      return ['studio', 'hide'];
    default:
      return [];
  }
}

// Phút còn lại để hiện "còn ~4 phút"; dưới 1 phút → 'soon'
export function etaLabel(state) {
  if (!['running', 'queued'].includes(state.status) || state.eta == null) return null;
  if (state.eta < 60) return { key: 'queue.etaSoon' };
  return { key: 'queue.eta', vars: { n: Math.round(state.eta / 60) } };
}

// Tổng thời gian máy đã chạy cho một tập (ms → giây)
export const episodeSeconds = (ep) => Object.values(ep.steps).reduce((s, x) => s + (x.status === 'done' || x.status === 'error' ? x.ms ?? 0 : 0), 0) / 1000;

export function formatSeconds(sec) {
  if (sec < 1) return '–';
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m${String(Math.round(sec % 60)).padStart(2, '0')}s`;
  return `${Math.floor(sec / 3600)}h${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}m`;
}

// Tập đang có bước chạy (để cuộn tới và nhấn mạnh)
export const runningEpisode = (state) => state.episodes.find((e) => Object.values(e.steps).some((s) => s.status === 'running'))?.label ?? null;

export const filterLogs = (logs, ep) => (ep ? logs.filter((l) => l.ep === ep) : logs);

// Giờ máy (HH:MM:SS) cho cột thời gian của log
export const clock = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 8) : '');

// Tập Claude đang đọc/xem (chấm Claude của tập đang chạy)
export const claudeEpisode = (state) => state.episodes.find((e) => e.steps.claude?.status === 'running')?.label ?? null;

// Lỗi máy của bước Claude cần chỉ sang Cài đặt (cài / đăng nhập / bản quá cũ)
const SETUP_CODES = ['CLAUDE_LOGIN', 'CLAUDE_MISSING', 'CLAUDE_FLAGS'];
const NOTICE_MAX = 5;

// Khối thông báo trên bảng tập theo bước Claude; result = result.json (lỗi validator, CLIPPED) nếu đã tải
export function claudeNotice(state, result) {
  const c = state.claude;
  if (!c) return null;
  if (c.status === 'error') {
    if (SETUP_CODES.includes(c.code)) return { tone: 'err', key: `queue.claude.${c.code}`, settings: true };
    return { tone: 'err', key: 'queue.claude.failed', lines: [c.error].filter(Boolean) };
  }
  if (state.status === 'review') {
    const errs = (result?.errors ?? []).filter((e) => e.level !== 'warning');
    // Claude tự dừng (PLAN_FAIL) hoặc build nháp hỏng: không có lỗi validator để đếm, nói thẳng lý do
    const stopped = result?.reason ?? result?.buildError;
    if (stopped) return { tone: 'warn', key: result.reason ? 'queue.claude.stopped' : 'queue.claude.buildFailed', lines: [stopped] };
    const lines = errs.slice(0, NOTICE_MAX).map((e) => e.message);
    return { tone: 'warn', key: 'queue.claude.review', vars: { n: errs.length }, lines, more: Math.max(0, errs.length - NOTICE_MAX) };
  }
  if (state.status === 'done' && result?.clipped?.length) return { tone: 'warn', key: 'queue.claude.clipped', vars: { n: result.clipped.length }, lines: result.clipped.slice(0, NOTICE_MAX) };
  return null;
}

// F15 · Hàng đợi trực quan: tổng hợp theo chặng (Đo → Frame → Thoại → Claude) cho thanh chặng
// → [{ step, total, done, errors, running, pct, status: done | running | error | pending }]
// F18: chặng Dịch sub (một bước cả job) chỉ có khi job chọn ngôn ngữ sub
const jobStep = (step, c) => {
  const done = c.status === 'done' || c.status === 'cached' ? 1 : 0;
  return { step, total: 1, done, errors: c.status === 'error' ? 1 : 0, running: c.status === 'running' ? 1 : 0, pct: done ? 1 : c.pct ?? 0, status: done ? 'done' : c.status === 'error' ? 'error' : c.status === 'running' ? 'running' : 'pending' };
};

export function stageStats(state) {
  const subs = state.subs && state.subs.status !== 'na' ? [jobStep('subs', state.subs)] : [];
  return [...STEPS.map((step) => {
    if (step === 'claude') {
      const c = state.claude ?? { status: 'pending', pct: 0 };
      const done = c.status === 'done' ? 1 : 0;
      return { step, total: 1, done, errors: c.status === 'error' ? 1 : 0, running: c.status === 'running' ? 1 : 0, pct: done ? 1 : c.pct ?? 0, status: c.status === 'done' ? 'done' : c.status === 'error' ? 'error' : c.status === 'running' ? 'running' : 'pending' };
    }
    const list = state.episodes.map((e) => e.steps[step]).filter((s) => s && s.status !== 'na');
    const total = list.length;
    const done = list.filter((s) => s.status === 'done' || s.status === 'cached').length;
    const errors = list.filter((s) => s.status === 'error').length;
    const running = list.filter((s) => s.status === 'running');
    const pct = total ? Math.min(1, (done + running.reduce((n, s) => n + (s.pct ?? 0), 0)) / total) : 1;
    const status = errors ? 'error' : total && done === total ? 'done' : running.length || done ? 'running' : total ? 'pending' : 'done';
    return { step, total, done, errors, running: running.length, pct, status };
  }), ...subs];
}

// Thời gian job đã chạy (ms); job đang chạy tính tới bây giờ
export function elapsedMs(state, now = Date.now()) {
  if (!state.startedAt) return 0;
  const end = state.finishedAt && !['running', 'queued'].includes(state.status) ? Date.parse(state.finishedAt) : now;
  return Math.max(0, end - Date.parse(state.startedAt));
}

// Việc máy đang làm ngay lúc này (dòng "Đang làm" có chấm nhấp nháy) → { ep, step, pct } | { claude, ep } | null
export function currentActivity(state) {
  if (state.claude?.status === 'running') return { claude: true, ep: claudeEpisode(state) };
  if (state.subs?.status === 'running') return { subs: true, pct: state.subs.pct ?? 0 };
  for (const ep of state.episodes) {
    for (const step of STEPS) {
      const s = ep.steps[step];
      if (s?.status === 'running' && step !== 'claude') return { ep: ep.label, step, pct: s.pct ?? 0 };
    }
  }
  return null;
}

// Trạng thái gộp của một ô tập trong lưới: lỗi > đang chạy > xong (mọi bước xong / bỏ qua) > chờ
export function tileStatus(ep) {
  const all = Object.values(ep.steps);
  if (all.some((s) => s.status === 'error')) return 'error';
  if (all.some((s) => s.status === 'running')) return 'running';
  if (all.every((s) => ['done', 'cached', 'na'].includes(s.status))) return 'done';
  return all.some((s) => s.status === 'done' || s.status === 'cached') ? 'partial' : 'pending';
}

// Lọc log nhanh: tất cả | lỗi | Claude (theo mã dòng log)
export const LOG_KINDS = ['all', 'error', 'claude'];
export function filterLogKind(logs, kind) {
  if (kind === 'error') return logs.filter((l) => l.code === 'error' || (l.code === 'finished' && ['error', 'review'].includes(l.note)));
  if (kind === 'claude') return logs.filter((l) => l.step === 'claude' || String(l.code).startsWith('claude'));
  return logs;
}
