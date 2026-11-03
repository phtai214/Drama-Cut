// Dữ liệu Studio từ server: kết quả job (/api/results/:id), sóng âm từng clip (cache trong phiên), preview + SSE.
const peakCache = new Map();

const enc = encodeURIComponent;
export const mediaUrl = (file) => `/api/media?path=${enc(file)}`;

function decodePeaks({ rate, data }) {
  const bin = atob(data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { rate, data: out };
}

export function createStudioData({ api, events }) {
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
    requestPreview: (jobId, name) => api(`/results/${enc(jobId)}/preview/${enc(name)}`, { method: 'POST' }),
    // Sự kiện preview của job này; trả hàm hủy
    onPreview(jobId, fn) {
      const offs = ['preview-progress', 'preview-done'].map((type) => events.on(type, (d) => d?.jobId === jobId && fn(type, d)));
      return () => offs.forEach((off) => off());
    },
  };
}
