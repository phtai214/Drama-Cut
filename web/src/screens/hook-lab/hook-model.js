// Hàm thuần của Hook Lab (F10): khóa thẻ, lọc + số đếm, chia cột Kanban, độ nóng, thời lượng đoạn nguồn,
// đường dẫn ảnh xem trước, khoảng chọn lại frame ±3s.
export const COLUMNS = ['idea', 'gen', 'done'];
export const TAGS = ['romance', 'hot', 'very hot'];
export const TYPES = ['A', 'B', 'C'];
export const SCENES = ['kiss', 'fight', 'rescue', 'slap', 'caught', 'other'];
export const REF_WINDOW = 3;
export const MAX_THUMBS = 4;

export const hookKey = (hk) => `${hk.jobId}/${hk.hookId}`;
// 'very hot' → 'veryHot' cho khóa i18n
export const tagKey = (tag) => (tag === 'very hot' ? 'veryHot' : tag);
// Độ nóng: số vạch đầy trên 3 (romance 1, hot 2, very hot 3)
export const heat = (tag) => TAGS.indexOf(tag) + 1;

export function sourceLen(hk) {
  const s = hk.source;
  return s && Number.isFinite(s.t) && Number.isFinite(s.end) ? Math.max(0, s.end - s.t) : null;
}

// Giây gọn: 79.85 → "79.85", 64 → "64"
export const sec = (t) => String(Number(Number(t).toFixed(2)));

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

// Ô tìm khớp tên creative, tiêu đề, ý tưởng, lý do chọn (không dấu)
export function matchesQuery(hk, q) {
  const needle = fold(q).trim();
  if (!needle) return true;
  return fold([hk.output, hk.title, hk.idea, hk.why, hk.overlay].filter(Boolean).join(' ')).includes(needle);
}

// filters: { q, series: Set<seriesId>, types: Set, tags: Set }; Set rỗng = không lọc
export function filterHooks(hooks, jobs, filters = {}) {
  const seriesOf = new Map(jobs.map((j) => [j.jobId, j.seriesId]));
  const pass = (set, v) => !set?.size || set.has(v);
  return hooks.filter((hk) => matchesQuery(hk, filters.q)
    && pass(filters.series, seriesOf.get(hk.jobId))
    && pass(filters.types, hk.type)
    && pass(filters.tags, hk.tag));
}

// Số đếm của từng bộ lọc tính trên kết quả của các bộ lọc khác (như DataTableFacetedFilter)
export function facetCounts(hooks, jobs, filters = {}) {
  const seriesOf = new Map(jobs.map((j) => [j.jobId, j.seriesId]));
  const count = (key, without, pick) => {
    const out = {};
    for (const hk of filterHooks(hooks, jobs, { ...filters, [without]: null })) {
      const v = pick(hk);
      if (v != null) out[v] = (out[v] ?? 0) + 1;
    }
    return out;
  };
  return {
    series: count('series', 'series', (hk) => seriesOf.get(hk.jobId)),
    types: count('types', 'types', (hk) => hk.type),
    tags: count('tags', 'tags', (hk) => hk.tag ?? null),
  };
}

// Phim có trong danh sách hook (bộ lọc Phim): mỗi seriesId một mục, tên phim của job mới nhất
export function seriesOptions(jobs) {
  const seen = new Map();
  for (const j of jobs) if (!seen.has(j.seriesId)) seen.set(j.seriesId, j.title ?? j.show);
  return [...seen].map(([value, label]) => ({ value, label }));
}

// Thứ tự trong cột: job mới nhất trước, trong job giữ thứ tự hooks.json (thứ tự creative)
export function columns(hooks, jobs) {
  const rank = new Map([...jobs].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map((j, i) => [j.jobId, i]));
  const sorted = hooks.map((hk, i) => ({ hk, i })).sort((a, b) => (rank.get(a.hk.jobId) ?? 0) - (rank.get(b.hk.jobId) ?? 0) || a.i - b.i).map((x) => x.hk);
  // Thẻ đã kéo sắp (order trong hooks.json) đứng trước theo order; thẻ chưa sắp giữ thứ tự mặc định phía sau
  const keyOf = (hk, i) => (Number.isFinite(hk.order) ? hk.order : UNORDERED + i);
  const pos = new Map(sorted.map((hk, i) => [hk, i]));
  return Object.fromEntries(COLUMNS.map((c) => [c, sorted.filter((hk) => (hk.status ?? 'idea') === c).sort((a, b) => keyOf(a, pos.get(a)) - keyOf(b, pos.get(b)))]));
}

const UNORDERED = 1_000_000;
const ORDER_STEP = 10;

// Đặt thẻ key vào vị trí index của cột (danh sách đã gồm hoặc chưa gồm thẻ đó) → đánh số lại cả cột,
// chỉ trả các thẻ đổi số: [{ key, order }] (nợ F10: kéo đổi thứ tự trong cột)
export function reorder(list, key, index) {
  const keys = list.map(hookKey).filter((k) => k !== key);
  keys.splice(Math.max(0, Math.min(index, keys.length)), 0, key);
  const byKey = new Map(list.map((hk) => [hookKey(hk), hk]));
  return keys.map((k, i) => ({ key: k, order: (i + 1) * ORDER_STEP })).filter(({ key: k, order }) => byKey.get(k)?.order !== order);
}

// ⌥← / ⌥→ chuyển thẻ sang cột bên cạnh; ngoài biên → null
export function neighborColumn(status, dir) {
  const i = COLUMNS.indexOf(status) + dir;
  return i >= 0 && i < COLUMNS.length ? COLUMNS[i] : null;
}

export const frameUrl = (jobId, ep, t) => `/api/hooks/${encodeURIComponent(jobId)}/frame?ep=${encodeURIComponent(ep)}&t=${Number(t).toFixed(3)}`;

// Ảnh thu nhỏ của thẻ: C = các ref (tối đa 4, phần dư thành +n); A/B = frame giữa đoạn nguồn
export function cardThumbs(hk) {
  if (hk.type !== 'C') {
    const s = hk.source;
    return { thumbs: s ? [{ ep: s.ep, t: (s.t + s.end) / 2, who: s.ep }] : [], more: 0 };
  }
  const refs = hk.refs ?? [];
  return { thumbs: refs.slice(0, MAX_THUMBS), more: Math.max(0, refs.length - MAX_THUMBS) };
}

// Thanh trượt chọn lại frame: ±3s quanh thời điểm Claude chọn (t0 nếu đã chọn lại), bước 1 frame, không ra ngoài tập
export function refWindow(ref, fps = 24, dur = null) {
  const base = ref.t0 ?? ref.t;
  const step = 1 / fps;
  const min = Math.max(0, base - REF_WINDOW);
  const max = dur != null ? Math.min(dur, base + REF_WINDOW) : base + REF_WINDOW;
  return { base, min, max, step };
}

// Giây gắn vào lưới frame (để ảnh xem trước và PNG xuất cùng một frame)
export const snapFrame = (t, fps = 24) => Math.round(t * fps) / fps;

// Vị trí thả trong cột đang hiện (có thể đã lọc) → vị trí trong cột đầy đủ: ngay sau thẻ hiện đứng trước nó,
// thả lên đầu thì ngay trước thẻ hiện đầu tiên; cột hiện trống thì cuối cột
export function fullIndex(full, visible, key, index) {
  const rest = full.filter((hk) => hookKey(hk) !== key);
  const shown = visible.filter((hk) => hookKey(hk) !== key);
  const pos = (hk) => rest.findIndex((x) => hookKey(x) === hookKey(hk));
  const before = shown[index - 1];
  if (before) return pos(before) + 1;
  return shown.length ? Math.max(0, pos(shown[0])) : rest.length;
}
