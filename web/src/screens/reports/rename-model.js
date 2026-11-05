// Tab Đặt tên export (hàm thuần): đếm theo trạng thái của bảng xem trước, khoảng ID, phim chứa folder.

export const STATUS_ORDER = ['ok', 'conflict', 'error', 'named'];

export function summarize(items) {
  const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0]));
  for (const it of items ?? []) counts[it.status] = (counts[it.status] ?? 0) + 1;
  const ids = (items ?? []).filter((i) => i.status === 'ok').map((i) => i.id);
  return { counts, first: ids[0] ?? null, last: ids.at(-1) ?? null };
}

// "90041–90046" hoặc "90041"
export const idRange = (a, b) => (a == null ? '' : a === b ? String(a) : `${a}–${b}`);

// Phim chứa folder Output (cha của folder video là tổ tiên của folder đã chọn) — gợi ý, server cũng đoán như vậy
export function guessSeries(list, dir) {
  const parent = (p) => p.replace(/\/[^/]+\/?$/, '');
  const hits = (list ?? []).filter((s) => s.id && s.videoDir && `${dir}/`.startsWith(`${parent(s.videoDir)}/`));
  return hits.sort((a, b) => b.videoDir.length - a.videoDir.length)[0]?.id ?? null;
}

export const entryRange = (e) => idRange(e.items[0]?.id, e.items.at(-1)?.id);
