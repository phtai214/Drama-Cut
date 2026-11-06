// Định dạng số liệu phim: thời lượng, fps, ngày, URL ảnh trong .dramacut/. Số luôn hiện bằng font mono ở nơi dùng.
const LOCALES = { vi: 'vi-VN', ko: 'ko-KR', en: 'en-US' };

const pad = (n, w = 2) => String(n).padStart(w, '0');

// 87.379 → "1:27.38"; ≥1 giờ → "1:02:03"; null → "–"
export function formatDuration(sec) {
  if (sec == null || !Number.isFinite(sec)) return '–';
  const cs = Math.round(sec * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor(cs / 6000) % 60;
  const s = Math.floor(cs / 100) % 60;
  if (h) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}.${pad(cs % 100)}`;
}

// [24000, 1001] → "23.976", [24, 1] → "24"
export function formatFps(fps) {
  if (!fps) return '–';
  const v = fps[0] / fps[1];
  return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/0+$/, '');
}

export const fpsKey = (fps) => (fps ? `${fps[0]}/${fps[1]}` : '');

export function formatDate(iso, lang) {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString(LOCALES[lang] ?? 'en-US', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ~/… cho đường dẫn trong home để cột không quá dài
export const shortPath = (p) => (p ?? '').replace(/^\/Users\/[^/]+/, '~');

// Ảnh trong <videoDir>/.dramacut/<rel> qua /api/media (server chỉ cho đọc trong folder đã đăng ký)
export const cacheUrl = (videoDir, rel) => (rel ? `/api/media?path=${encodeURIComponent(`${videoDir}/.dramacut/${rel}`)}` : null);

// "2 giờ trước", "hôm qua"… theo ngôn ngữ (Tạo output, Hoạt động gần đây ở Thư viện)
export function formatAgo(iso, lang, now = Date.now()) {
  if (!iso) return '–';
  // Đồng hồ lệch (mốc trong tương lai) thì coi như vừa xong
  const sec = Math.min(0, Math.round((new Date(iso).getTime() - now) / 1000));
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(sec) >= size) return rtf.format(Math.round(sec / size), unit);
  }
  return rtf.format(0, 'minute');
}
