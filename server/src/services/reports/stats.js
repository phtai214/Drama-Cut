// Số liệu cho tab Thống kê + thanh chỉ tiêu ở sidebar (hàm thuần trên các dòng creative đã gom).
// Chỉ đếm creative đã giao (delivered) và không phải "chỉ xuất hook" (Trace chốt 05/11/2026).

const pad2 = (n) => String(n).padStart(2, '0');

// Tuần ISO 8601 theo giờ máy: "2026-W45" (tuần bắt đầu thứ Hai, tuần 1 chứa thứ Năm đầu năm)
export function isoWeek(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (day.getDay() + 6) % 7;
  // Dời về thứ Năm cùng tuần: năm của thứ Năm là năm của tuần ISO
  day.setDate(day.getDate() - dow + 3);
  const jan1 = new Date(day.getFullYear(), 0, 1);
  const week = Math.floor(Math.round((day - jan1) / 86400000) / 7) + 1;
  return `${day.getFullYear()}-W${pad2(week)}`;
}

// Thứ Hai của tuần ISO (để web hiện "03/11")
export function weekStart(week) {
  const m = /^(\d{4})-W(\d{2})$/.exec(week ?? '');
  if (!m) return null;
  const jan4 = new Date(Number(m[1]), 0, 4);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (Number(m[2]) - 1) * 7);
  return `${monday.getFullYear()}-${pad2(monday.getMonth() + 1)}-${pad2(monday.getDate())}`;
}

// Ghép chỉ tiêu với phim: theo seriesId, chưa gắn thì theo tên (bỏ dấu, không phân biệt hoa thường) như web quota-model
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim();
// Như quota-model.findQuota: cùng seriesId HOẶC cùng tên (chỉ tiêu gắn id cũ khi phim quét lại ra id mới vẫn ghép được)
export const quotaMatches = (q, row) => Boolean((q.seriesId && q.seriesId === row.seriesId) || (q.title && norm(q.title) === norm(row.title)));

export const counted = (row) => row.delivered && !row.hooksOnly;

const TYPES = ['A', 'B', 'C'];
const typeKey = (t) => (TYPES.includes(t) ? t : 'other');

export function quotaProgress(quotas, rows) {
  const done = rows.filter(counted);
  return (quotas ?? []).map((q) => ({ ...q, done: done.filter((r) => quotaMatches(q, r)).length }));
}

export function buildStats(rows, { weeks = 12, now = new Date() } = {}) {
  const done = rows.filter(counted);
  const films = new Map();
  for (const r of done) {
    const key = r.seriesId ?? r.title;
    if (!films.has(key)) films.set(key, { seriesId: r.seriesId ?? null, title: r.title, show: r.show, A: 0, B: 0, C: 0, other: 0, total: 0 });
    const f = films.get(key);
    f[typeKey(r.type)]++;
    f.total++;
  }
  // Các tuần gần nhất kể cả tuần trống, cũ trước mới sau
  const list = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const d = new Date(now);
    d.setDate(d.getDate() - k * 7);
    list.push(isoWeek(d));
  }
  const byWeek = list.map((week) => {
    const inWeek = done.filter((r) => r.week === week);
    return { week, start: weekStart(week), total: inWeek.length, ...Object.fromEntries([...TYPES, 'other'].map((t) => [t, inWeek.filter((r) => typeKey(r.type) === t).length])) };
  });
  return { byFilm: [...films.values()].sort((a, b) => b.total - a.total || a.title.localeCompare(b.title)), byWeek };
}
