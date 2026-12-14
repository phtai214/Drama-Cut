// Dữ liệu Studio từ server: kết quả job (/api/results/:id), sóng âm từng clip (cache trong phiên).
const peakCache = new Map();

const enc = encodeURIComponent;
// Tập gốc đã có bản xem H.264 (HEVC…) thì trỏ thẳng proxy
export { mediaUrl } from '../../lib/media-proxy.js';

function decodePeaks({ rate, data }) {
  const bin = atob(data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { rate, data: out };
}

export function createStudioData({ api }) {
  return {
    load: (jobId) => api(`/results/${enc(jobId)}`),
    // Sóng âm theo clip của mọi timeline đang mở; lỗi một clip thì bỏ qua clip đó (track trống)
    async peaks(jobId, clips) {
      const out = {};
      await Promise.all(clips.map(async (clip) => {
        const key = `${jobId}|${clip}`;
        if (!peakCache.has(key)) peakCache.set(key, api(`/results/${enc(jobId)}/peaks/${enc(clip)}`).then(decodePeaks).catch((err) => { peakCache.delete(key); throw err; }));
        out[clip] = await peakCache.get(key).catch(() => null);
      }));
      return out;
    },
  };
}

// Tab khác (hoặc Claude chạy lại) vừa lưu plan của job đang mở (SSE plan-saved, F12): chưa sửa dở thì tải lại
// im lặng; đang sửa dở thì để phiên sửa báo xung đột như cũ (không ghi đè phần đang sửa)
export function watchPlanSaved({ el, events, model, busy, reload }) {
  const off = events?.on('plan-saved', ({ jobId, rev }) => {
    if (!el.isConnected) return off?.();
    const m = model();
    if (!m || m.job.jobId !== jobId || m.rev === rev || busy(rev)) return;
    reload(jobId);
  });
}
