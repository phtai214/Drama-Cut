// Dữ liệu phim cho Thư viện / Wizard: danh sách tóm tắt, chi tiết theo id, quét, sửa map.
// Server báo thay đổi qua SSE (series, series-scan, series-thumbs) → tải lại danh sách, báo màn đang mở.
import { createStore } from './store.js';
import { t } from '../lib/i18n.js';

const RELOAD_DELAY = 150;

export function createSeriesState({ api, events }) {
  const store = createStore({ list: null, loading: false, error: null, scan: null, thumbs: null });
  const changed = new Set();
  let timer = 0;

  // Đang tải thì dùng chung lần tải đó (app tải lúc mở, Thư viện / Tạo output cũng gọi khi mở màn): một lần dựng lại
  let inflight = null;
  function load() {
    if (inflight) return inflight;
    store.set({ loading: true });
    inflight = api('/series')
      .then(({ series }) => store.set({ list: series, loading: false, error: null }))
      .catch((err) => store.set({ loading: false, error: err.code || 'OFFLINE' }))
      .finally(() => { inflight = null; });
    return inflight;
  }

  // Nhiều sự kiện liền nhau (quét xong + thumbnail xong) gộp thành một lần tải
  events.on('series', (data) => {
    clearTimeout(timer);
    timer = setTimeout(load, RELOAD_DELAY);
    changed.forEach((fn) => fn(data ?? {}));
  });
  events.on('series-scan', (p) => store.set({ scan: p }));
  events.on('series-thumbs', (p) => store.set({ thumbs: p.done >= p.total ? null : p }));
  events.on('open', () => store.get().list && load());

  return {
    ...store,
    load,
    // Chi tiết một phim (đủ tập); get() vẫn là đọc store
    detail: (id) => api(`/series/${encodeURIComponent(id)}`),
    async scan(body) {
      store.set({ scan: { videoDir: body.videoDir, done: 0, total: 0 } });
      try {
        return await api('/series/scan', { method: 'POST', body });
      } finally {
        store.set({ scan: null });
      }
    },
    saveMapping: (id, episodes) => api(`/series/${encodeURIComponent(id)}/mapping`, { method: 'PUT', body: { episodes } }),
    saveMeta: (id, patch) => api(`/series/${encodeURIComponent(id)}`, { method: 'PUT', body: patch }),
    // Folder phim gợi ý trong ~/Downloads (server giữ 30s)
    folders: ({ refresh = false } = {}) => api(`/series/folders${refresh ? '?refresh=1' : ''}`).then((r) => r.folders),
    // Folder vừa chọn bằng hộp thoại: server đoán folder tập + SRT như khi quét
    inspectFolder: (videoDir) => api('/series/folders/inspect', { method: 'POST', body: { videoDir } }).then((r) => r.folder),
    // Mở folder phim trong Finder (server chỉ nhận folder đã có trong Thư viện)
    reveal: (videoDir) => api('/series/reveal', { method: 'POST', body: { videoDir } }),
    // Xóa kết quả đo + contact sheet (server chặn khi phim đang có job chạy)
    clearCache: (id) => api(`/series/${encodeURIComponent(id)}/clear-cache`, { method: 'POST' }).then((r) => { load(); return r; }),
    // Tải lại ngay, không đợi SSE (mất kết nối thì danh sách vẫn đúng)
    remove: (videoDir) => api('/series/remove', { method: 'POST', body: { videoDir } }).then((r) => { load(); return r; }),
    // Hộp thoại chọn folder của macOS; bấm Hủy → null
    async pickFolder(promptKey) {
      const res = await api('/system/pick-folder', { method: 'POST', body: { prompt: t(promptKey) } });
      return res.canceled ? null : res.path;
    },
    // Màn đang mở một phim nghe để tải lại chi tiết khi server báo đổi
    onChange(fn) {
      changed.add(fn);
      return () => changed.delete(fn);
    },
  };
}
