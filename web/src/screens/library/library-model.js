// Hàng của bảng Thư viện: phim đã quét (kèm chỉ tiêu ghép theo seriesId hoặc tên) + chỉ tiêu chưa có folder.
// Lọc, sắp xếp, đếm cho bộ lọc. Hàm thuần để test không cần DOM.
const norm = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

// Folder đang mất: không có series.json để đọc tên, lấy tên folder cha cho dễ nhận
const dirTitle = (dir) => dir.split('/').filter(Boolean).slice(-2).join(' / ');

export function libraryRows(series = [], quotas = []) {
  const used = new Set();
  const rows = series.map((s) => {
    const qi = quotas.findIndex((q, i) => !used.has(i) && ((s.id && q.seriesId === s.id) || (s.title && norm(q.title) === norm(s.title))));
    if (qi >= 0) used.add(qi);
    const state = s.missing ? 'missing' : s.unscanned ? 'unscanned' : 'ready';
    return { key: s.id ?? s.videoDir, state, ...s, title: s.title ?? dirTitle(s.videoDir), quota: quotas[qi]?.target ?? null, quotaTitle: quotas[qi]?.title ?? null };
  });
  quotas.forEach((q, i) => {
    if (!used.has(i)) rows.push({ key: `quota:${q.title}`, state: 'quota', title: q.title, quota: q.target, quotaTitle: q.title });
  });
  return rows;
}

// Trạng thái để lọc: thiếu chỉ tiêu (chưa đủ creative: F11 mới đếm, nên có chỉ tiêu là còn thiếu),
// cần chú ý (tập có cảnh báo hoặc folder mất), chưa quét (chỉ có chỉ tiêu)
export const rowFlags = (r) => ({
  needsQuota: r.quota != null,
  warnings: r.state === 'missing' || (r.warnings ?? 0) > 0,
  unscanned: r.state === 'quota' || r.state === 'unscanned',
});

export function filterRows(rows, { query = '', kinds = new Set(), flags = new Set() } = {}) {
  const q = norm(query);
  return rows.filter((r) => {
    if (q && !norm(`${r.title} ${r.code ?? ''}`).includes(q)) return false;
    if (kinds.size && !kinds.has(r.kind)) return false;
    const f = rowFlags(r);
    return [...flags].every((k) => f[k]);
  });
}

export function facetCounts(rows) {
  const kinds = { original: 0, supplied: 0 };
  const flags = { needsQuota: 0, warnings: 0, unscanned: 0 };
  for (const r of rows) {
    if (r.kind in kinds) kinds[r.kind]++;
    const f = rowFlags(r);
    for (const k of Object.keys(flags)) if (f[k]) flags[k]++;
  }
  return { kinds, flags };
}

const SORT_VALUE = {
  title: (r) => norm(r.title),
  analyzed: (r) => (r.episodes ? r.analyzed / r.episodes : -1),
  totalDur: (r) => r.totalDur ?? -1,
  warnings: (r) => r.warnings ?? -1,
  quota: (r) => r.quota ?? -1,
  scannedAt: (r) => r.scannedAt ?? '',
};

// Mặc định: phim đã quét, mới cập nhật trước; chỉ tiêu chưa có folder để cuối
export function sortRows(rows, { id, dir } = {}) {
  const value = SORT_VALUE[id];
  const sign = dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    if (!value) return (a.state === 'quota') - (b.state === 'quota') || String(b.scannedAt ?? '').localeCompare(String(a.scannedAt ?? ''));
    const va = value(a);
    const vb = value(b);
    return (va < vb ? -1 : va > vb ? 1 : 0) * sign;
  });
}
