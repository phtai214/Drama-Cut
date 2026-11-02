// Tìm nhanh tên phim: khớp đầu chuỗi > đầu một từ > chữ cái đầu (mã GD, "mgd" hoặc chỉ "gd" → Mistaken for a
// Gold Digger) > mọi từ gõ đều khớp đầu một từ > chứa chuỗi. Không phân biệt hoa thường, bỏ dấu (gõ "kich" ra "kích").
export const normalize = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'my']);

// 0 = không khớp; càng cao càng khớp. code: mã phim (GD) nếu có
export function matchScore(query, text, code = '') {
  const q = normalize(query);
  if (!q) return 1;
  const t = normalize(text);
  const words = t.split(' ');
  if (t.startsWith(q)) return 100;
  if (words.some((w) => w.startsWith(q))) return 80;
  const initials = words.filter((w) => !STOP.has(w)).map((w) => w[0]).join('');
  const compact = q.replace(/ /g, '');
  if ((code && normalize(code).replace(/ /g, '').startsWith(compact)) || initials.startsWith(compact)) return 70;
  // Mã hay gọi tắt bỏ từ đầu (GD cho Mistaken for a Gold Digger): cụm chữ đầu nằm giữa, cần ≥2 chữ cho đỡ nhiễu
  if (compact.length >= 2 && initials.includes(compact)) return 65;
  const tokens = q.split(' ');
  if (tokens.length > 1 && tokens.every((tk) => words.some((w) => w.startsWith(tk)))) return 60;
  if (t.includes(q)) return 40;
  return 0;
}

// Vị trí [đầu, cuối) của chuỗi gõ trong tên gốc để tô đậm; không tìm thấy (khớp chữ cái đầu) → null
export function matchRange(query, text) {
  const q = (query ?? '').trim().toLowerCase();
  if (!q) return null;
  const i = text.toLowerCase().indexOf(q);
  return i < 0 ? null : [i, i + q.length];
}
