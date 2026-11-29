// Hàm thuần của Hook Lab (F10, F16): khóa hook, lọc + số đếm, nhóm theo phim › batch cho danh sách bên trái,
// độ nóng, thời lượng đoạn nguồn, đường dẫn ảnh xem trước, khoảng chọn lại frame ±3s.
// Trạng thái hook (F16 bỏ Kanban, giữ làm chip): Ý tưởng → Đang gen → Xong
export const COLUMNS = ['idea', 'gen', 'done'];
export const TAGS = ['romance', 'hot', 'very hot'];
export const TYPES = ['A', 'B', 'C'];
export const SCENES = ['kiss', 'fight', 'sexy', 'rescue', 'slap', 'caught', 'other'];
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

// Danh sách bên trái: phim › batch (job mới nhất trước), trong batch giữ thứ tự hooks.json (thứ tự creative)
export function groupHooks(hooks, jobs) {
  const order = [...jobs].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const films = new Map();
  for (const j of order) {
    const items = hooks.filter((hk) => hk.jobId === j.jobId);
    if (!items.length) continue;
    if (!films.has(j.seriesId)) films.set(j.seriesId, { seriesId: j.seriesId, title: j.title ?? j.show, batches: [] });
    films.get(j.seriesId).batches.push({ jobId: j.jobId, batch: j.batch, show: j.show, hooks: items });
  }
  return [...films.values()];
}

// Thứ tự phẳng theo danh sách (↑↓ trong rail)
export const flatKeys = (groups) => groups.flatMap((f) => f.batches.flatMap((b) => b.hooks.map(hookKey)));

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
