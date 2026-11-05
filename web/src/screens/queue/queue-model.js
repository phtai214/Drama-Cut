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
  return `${Math.floor(sec / 60)}m${String(Math.round(sec % 60)).padStart(2, '0')}s`;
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
    const lines = result?.reason ? [result.reason] : result?.buildError ? [result.buildError] : errs.slice(0, NOTICE_MAX).map((e) => e.message);
    return { tone: 'warn', key: 'queue.claude.review', vars: { n: errs.length }, lines, more: Math.max(0, errs.length - NOTICE_MAX) };
  }
  if (state.status === 'done' && result?.clipped?.length) return { tone: 'warn', key: 'queue.claude.clipped', vars: { n: result.clipped.length }, lines: result.clipped.slice(0, NOTICE_MAX) };
  return null;
}
