// Chọn tập cho job: khoảng tập theo nhãn, bỏ tập nhánh phụ. Hàm thuần, web (Wizard) dùng chung.
import { compareEpisodes, labelKey } from '../scan/labels.js';

// Tập dùng được: có nhãn, không phải nhánh phụ (bad ending), xếp theo số tập
export const usableEpisodes = (series) => (series.episodes ?? []).filter((e) => e.label && !e.branch).sort(compareEpisodes);

// [from, to] tính cả hai đầu; "to" = E10 gồm cả E10.1, E10.2 như validator
export function episodesIn(episodes, range) {
  if (!range) return [];
  const [from, to] = range.map(labelKey);
  if (!from || !to) return [];
  return episodes.filter((e) => {
    const k = labelKey(e.label);
    return (k[0] > from[0] || (k[0] === from[0] && k[1] >= from[1])) && k[0] <= to[0];
  });
}

// Mặc định Wizard bước 2: body = nửa đầu các tập dùng được, hook trả phí để trống
export function defaultRanges(series) {
  const eps = usableEpisodes(series);
  if (!eps.length) return { bodyRange: null, hookRange: null };
  const half = eps.slice(0, Math.ceil(eps.length / 2));
  return { bodyRange: [half[0].label, half.at(-1).label], hookRange: null };
}

export const rangesOverlap = (eps, a, b) => {
  const inA = new Set(episodesIn(eps, a).map((e) => e.label));
  return episodesIn(eps, b).some((e) => inA.has(e.label));
};

const labels = (list) => list.map((e) => e.label);
const union = (...lists) => [...new Set(lists.flat())];

// Thêm 1 tập đệm mỗi đầu khoảng: đủ mạch truyện nối vào/ra khoảng mà không phải đọc cả bộ
export function padded(order, list, pad = 1) {
  const idx = list.map((l) => order.indexOf(l)).filter((i) => i >= 0);
  if (!idx.length) return [];
  const out = new Set(list);
  for (const i of idx) for (let d = -pad; d <= pad; d += 1) if (order[i + d]) out.add(order[i + d]);
  return order.filter((l) => out.has(l));
}

// Tập body thật dùng (Trace 22/11/2026): hợp khoảng riêng từng body đã kéo ở bước 3. Còn body "Tự động" (range null)
// thì Claude tự chọn trong cả khoảng body bước 2, nên phải xem hết khoảng đó. Chỉ hook: hook A lấy trong khoảng body.
export function bodyEpisodes(eps, request) {
  const all = labels(episodesIn(eps, request.bodyRange));
  const bodies = request.mode === 'hooks' ? [] : request.bodies ?? [];
  if (!bodies.length || bodies.some((b) => !b.range)) return all;
  const used = new Set(bodies.flatMap((b) => labels(episodesIn(eps, b.range))));
  return all.filter((l) => used.has(l));
}

// episodesToRead (F14): chỉ khoảng body + khoảng hook (±1 tập), không đọc cả bộ (JEM Batch02 đọc 40 tập
// trong khi chỉ dùng E1–E9 + E15–E26, làm tốn usage Claude). episodesToView: contact sheet các tập đã chọn.
// hookScan: tập Claude quét sheet tìm hook (luật hook A/B 03/11/2026): A trong khoảng body, B trong khoảng trả phí.
export function jobEpisodes(series, request) {
  const eps = usableEpisodes(series);
  const body = bodyEpisodes(eps, request);
  const hook = labels(episodesIn(eps, request.hookRange));
  const scan = union(request.ratio.A > 0 ? body : [], request.ratio.B > 0 ? hook : []);
  const view = request.mode === 'hooks' ? scan : union(body, hook);
  const order = labels(eps);
  const sorted = (list) => order.filter((l) => list.includes(l));
  return { episodesToRead: padded(order, union(body, hook)), episodesToView: sorted(view), hookScan: sorted(scan) };
}
