// Dữ liệu Hook Lab: GET /api/hooks (mọi job), sửa một hook bằng PUT (đổi ngay trên màn, server từ chối thì trả lại
// giá trị cũ), xuất ảnh ref, ghi tài liệu hook vào batch đã xuất.
import { createStore } from '../../state/store.js';
import { hookKey } from './hook-model.js';

export function createHookData({ api }) {
  const store = createStore({ jobs: null, hooks: null, loading: false, error: null });
  const enc = encodeURIComponent;

  async function load() {
    store.set({ loading: true });
    try {
      const { jobs, hooks } = await api('/hooks');
      store.set({ jobs, hooks, loading: false, error: null });
    } catch (err) {
      store.set({ loading: false, error: err.code || 'OFFLINE' });
    }
  }

  const find = (key) => store.get().hooks?.find((hk) => hookKey(hk) === key) ?? null;

  function replace(key, next) {
    store.set({ hooks: store.get().hooks.map((hk) => (hookKey(hk) === key ? next : hk)) });
  }

  // Lạc quan: đổi trên màn trước; lỗi thì trả bản cũ rồi ném lỗi cho màn báo
  async function patch(key, body) {
    const before = find(key);
    if (!before) return null;
    replace(key, { ...before, ...body, ...(body.scene ? { sceneGuess: false } : {}) });
    try {
      const { hook } = await api(`/hooks/${enc(before.jobId)}/${enc(before.hookId)}`, { method: 'PUT', body });
      replace(key, hook);
      return hook;
    } catch (err) {
      if (find(key)) replace(key, before);
      throw err;
    }
  }

  // index bỏ trống: mọi ref của hook; t: chọn lại frame
  async function exportRefs(key, { index, t } = {}) {
    const hk = find(key);
    const res = await api(`/hooks/${enc(hk.jobId)}/refs`, { method: 'POST', body: { hookId: hk.hookId, index, t } });
    replace(key, res.hook);
    return res;
  }

  const writeDocs = (jobId) => api(`/hooks/${enc(jobId)}/docs`, { method: 'POST' });

  return { ...store, load, find, patch, exportRefs, writeDocs };
}
