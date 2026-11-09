// Hàm thuần của bảng giá credit (F16), dùng chung web + server (không import gì của server): khóa cache, mốc thời
// lượng cần hỏi giá, credit ước tính cho thời lượng × số ảnh (nội suy tuyến tính giữa hai mốc).
const MAX_OPTIONS = 4;

export const priceKey = (norm) => [norm.model, norm.ratio ?? '', norm.res ?? '', norm.quality ?? ''].join('|');

// Mốc thời lượng cần hỏi giá (video); ảnh: một mốc (count 1)
export function samplesFor(model) {
  if (model.kind === 'image' || !model.durations) return [null];
  const d = model.durations;
  return d.options ? d.options.slice(0, MAX_OPTIONS) : [...new Set([d.min, d.max])];
}

// points: [{ duration, credits }] → credit cho duration × count (null nếu chưa có giá)
export function estimate(points, { duration = null, count = 1 } = {}) {
  const pts = (points ?? []).filter((p) => Number.isFinite(p.credits));
  if (!pts.length) return null;
  if (duration == null || pts.length === 1 || pts[0].duration == null) return Math.round(pts[0].credits * count * 10) / 10;
  const sorted = [...pts].sort((a, b) => a.duration - b.duration);
  const exact = sorted.find((p) => p.duration === duration);
  if (exact) return Math.round(exact.credits * count * 10) / 10;
  const lo = [...sorted].reverse().find((p) => p.duration < duration) ?? sorted[0];
  const hi = sorted.find((p) => p.duration > duration) ?? sorted.at(-1);
  const v = lo === hi ? lo.credits : lo.credits + ((hi.credits - lo.credits) * (duration - lo.duration)) / (hi.duration - lo.duration);
  return Math.round(v * count * 10) / 10;
}
