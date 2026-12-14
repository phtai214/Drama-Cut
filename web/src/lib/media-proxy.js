// Phát tập gốc trình duyệt không giải mã được (HEVC…): xin server dựng bản xem H.264 rồi dùng thay.
// Nhớ trong phiên: tập đã có proxy thì lần sau mediaUrl trả thẳng proxy, không chớp lỗi lại.
import { api } from './api.js';

const POLL_MS = 1000;
const ready = new Map(); // file gốc → file proxy
const pending = new Map(); // file gốc → Promise<file proxy>

export const mediaUrl = (file) => `/api/media?path=${encodeURIComponent(ready.get(file) ?? file)}`;
export const hasProxy = (file) => ready.has(file);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// onPct(0..1) khi đang dựng. Lỗi dựng → Promise reject (nơi gọi báo lỗi codec như cũ)
export function ensureProxy(file, { onPct = () => {} } = {}) {
  if (ready.has(file)) return Promise.resolve(ready.get(file));
  if (!pending.has(file)) {
    const job = (async () => {
      for (;;) {
        const r = await api('/media/proxy', { method: 'POST', body: { path: file } });
        if (r.status === 'ready') {
          ready.set(file, r.file);
          return r.file;
        }
        if (r.status === 'error') throw new Error(r.error || 'proxy failed');
        onPct(r.pct ?? 0);
        await wait(POLL_MS);
      }
    })();
    pending.set(file, job);
    job.finally(() => pending.delete(file)).catch(() => {});
  }
  return pending.get(file);
}
