// Chỉ tiêu (settings.quotas) và tên đã dùng: hàm thuần dùng chung cho hộp thoại Thêm series và Inspector.
// Luật body lấy thẳng từ server (body-plan.js) để chỉ có một nơi giữ luật nghiệp vụ.
import { BODY_DEFAULT, defaultRatio } from '../../../../server/src/services/body-plan.js';
import { normalize } from '../../lib/fuzzy.js';

const MAX_RECENT = 50;
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// Câu nhắc luật body theo số video (09/11/2026): tỉ lệ A:B:C mặc định 4:3:3, mỗi loại một body ~4:00
export function bodyRule(n) {
  if (!Number.isInteger(n) || n < 1 || n > 999) return null;
  const r = defaultRatio(n);
  const bodies = ['A', 'B', 'C'].filter((t) => r[t] > 0).length;
  return { key: 'addSeries.ruleTyped', vars: { n, a: r.A, b: r.B, c: r.C, bodies, len: `${clock(BODY_DEFAULT.min)}–${clock(BODY_DEFAULT.max)}` } };
}

const sameTitle = (a, b) => normalize(a) === normalize(b);

export const findQuota = (quotas, { title, seriesId }) =>
  quotas.find((q) => (seriesId && q.seriesId === seriesId) || (title && sameTitle(q.title, title))) ?? null;

// Có rồi (cùng phim hoặc cùng tên) thì sửa số + gắn phim; chưa có thì thêm cuối
export function upsertQuota(quotas, { title, target, seriesId }) {
  const hit = findQuota(quotas, { title, seriesId });
  const sid = seriesId ?? hit?.seriesId;
  const next = { title, target, ...(sid ? { seriesId: sid } : {}) };
  return hit ? quotas.map((q) => (q === hit ? next : q)) : [...quotas, next];
}

export const removeQuota = (quotas, q) => quotas.filter((x) => x !== q);

// Tên vừa dùng lên đầu, bỏ bản trùng (không phân biệt hoa thường, dấu)
export const rememberTitle = (list, title) => [title, ...list.filter((x) => !sameTitle(x, title))].slice(0, MAX_RECENT);

// Chỉ tiêu gắn id phim cũ (phim quét lại ra id mới, vd. JEM: chỉ tiêu ghi "jem", Thư viện là "jem-2") hoặc chưa
// gắn id: gắn lại theo tên phim trong Thư viện (nợ F11). Trả null khi không có gì đổi để khỏi ghi settings thừa.
export function relinkQuotas(quotas, seriesList) {
  const ids = new Set(seriesList.map((s) => s.id).filter(Boolean));
  let changed = false;
  const next = quotas.map((q) => {
    if (q.seriesId && ids.has(q.seriesId)) return q;
    const hit = seriesList.find((s) => s.id && s.title && sameTitle(s.title, q.title));
    if (!hit || hit.id === q.seriesId) return q;
    changed = true;
    return { ...q, seriesId: hit.id };
  });
  return changed ? next : null;
}
