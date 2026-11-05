// Dữ liệu Báo cáo (F11) dùng chung: màn Báo cáo, thanh chỉ tiêu ở sidebar, số "đã làm" ở Thư viện / Tạo output.
// GET /api/reports; tải lại khi một job xong và khi mở các màn cần số mới (Xuất ở Studio không có sự kiện SSE).
import { createStore } from './store.js';

const RELOAD_DELAY = 300;

// Bỏ dấu, không phân biệt hoa thường (khớp server stats.js + quota-model)
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim();
// Như quota-model.findQuota: cùng seriesId HOẶC cùng tên (chỉ tiêu gắn id cũ khi phim quét lại ra id mới vẫn ghép được)
const matches = (q, row) => Boolean((q.seriesId && q.seriesId === row.seriesId) || (q.title && norm(q.title) === norm(row.title)));

// Chỉ đếm creative đã giao, không tính "chỉ xuất hook" (Trace chốt 05/11/2026)
export const countsToQuota = (row) => row.delivered && !row.hooksOnly;

// Tính ở web để sửa chỉ tiêu (Cài đặt) hiện số ngay, không chờ tải lại
export function quotaDone(rows, quota) {
  if (!rows || !quota) return null;
  return rows.filter((r) => countsToQuota(r) && matches(quota, r)).length;
}

// Batch đã giao gần nhất + số batch của một phim (cột Batch ở Thư viện)
export function seriesBatches(batches, seriesId) {
  const list = (batches ?? []).filter((b) => b.seriesId === seriesId && b.delivered && !b.hooksOnly);
  return { count: list.length, latest: list.sort((a, b) => b.date.localeCompare(a.date))[0] ?? null };
}

export function createReportsState({ api, events }) {
  const store = createStore({ rows: null, batches: [], stats: null, issues: [], loading: false, error: null });
  let pending = null;
  let again = false;
  let timer = 0;

  // Đang tải mà có yêu cầu mới (job vừa xong, vừa xuất) thì tải thêm một lần sau khi xong, không trả kết quả cũ
  function load() {
    if (pending) {
      again = true;
      return pending;
    }
    store.set({ loading: true });
    pending = api('/reports')
      .then(({ rows, batches, stats, issues }) => store.set({ rows, batches, stats, issues, loading: false, error: null }))
      .catch((err) => store.set({ loading: false, error: err.code || 'OFFLINE' }))
      .finally(() => {
        pending = null;
        if (again) {
          again = false;
          load();
        }
      });
    return pending;
  }

  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(load, RELOAD_DELAY);
  };
  events.on('job-done', later);
  events.on('open', later);

  return { ...store, load, reloadSoon: later };
}
