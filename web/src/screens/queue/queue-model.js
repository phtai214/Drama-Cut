// Hàm thuần cho màn Hàng đợi: tiến độ, nút theo trạng thái, nhãn bước, thời gian, lọc log.
export const STEPS = ['measure', 'frame', 'speech', 'claude'];
const FINISHED = ['done', 'cached', 'error'];

// Badge trạng thái job (docs/03: màu chỉ cho trạng thái)
export const STATUS_TONE = { queued: 'queued', running: 'running', paused: 'queued', canceled: 'queued', error: 'error', analyzed: 'done' };

// Tiến độ cả job theo số bước (bước đang chạy tính phần %)
export function jobProgress(state) {
  let done = 0;
  let part = 0;
  for (const t of state.tasks) {
    const s = state.episodes.find((e) => e.label === t.ep)?.steps[t.step];
    if (!s) continue;
    if (FINISHED.includes(s.status)) done++;
    else if (s.status === 'running') part += s.pct ?? 0;
  }
  const total = state.tasks.length;
  return { done, total, ratio: total ? Math.min(1, (done + part) / total) : 1 };
}

export const errorCount = (state) => state.episodes.reduce((n, e) => n + Object.values(e.steps).filter((s) => s.status === 'error').length, 0);

// Nút ở đầu chi tiết job
export function jobActions(state) {
  switch (state.status) {
    case 'queued':
    case 'running':
      return ['pause', 'cancel'];
    case 'paused':
      return ['resume', 'cancel'];
    case 'error':
      return ['retry'];
    case 'canceled':
      return ['retry'];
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
