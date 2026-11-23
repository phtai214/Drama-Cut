// Duyệt mọi đoạn cắt của plan kèm đường dẫn kiểu plan-validate ("bodies.B1[3]", "outputs[0].hook.segments[0]",
// "outputs[2].segments[0]" khi chỉ xuất hook) và tập đo được của clip. Dùng chung cho snap-plan và cut-checks (F17).
import { clipFps } from '../builder/index.js';

// lists: [{ kind: 'body' | 'hook', key, segs }]; key là tiền tố đường dẫn của mảng đoạn
export function segmentLists(plan) {
  const lists = Object.entries(plan.bodies ?? {}).map(([name, segs]) => ({ kind: 'body', key: `bodies.${name}`, segs }));
  (plan.outputs ?? []).forEach((o, i) => {
    if (Array.isArray(o.hook?.segments)) lists.push({ kind: 'hook', key: `outputs[${i}].hook.segments`, segs: o.hook.segments });
    // Chế độ chỉ xuất hook: hook nằm thẳng trong outputs[].segments
    else if (!o.body && Array.isArray(o.segments) && (o.type === 'A' || o.type === 'B')) lists.push({ kind: 'hook', key: `outputs[${i}].segments`, segs: o.segments });
  });
  return lists.filter((l) => Array.isArray(l.segs));
}

// episodes: { [label]: episode json } → tập của clip c (theo nhãn trong plan, không có thì theo tên file)
export function episodeOf(plan, episodes, c) {
  const label = plan.clips?.[c]?.label;
  return (label && episodes[label]) || Object.values(episodes).find((e) => e?.file === c) || null;
}

export const fpsOf = (plan, c) => clipFps(plan, c);

// Câu đang bị t cắt ngang (bỏ qua mép lẹm < 0.05s như builder)
const CUE_SLACK = 0.05;
export const cueAcross = (cues, t) => (cues ?? []).find((q) => t > q.s + CUE_SLACK && t < q.e - CUE_SLACK) ?? null;

// Khoảng không thoại giữa hai câu ≥ min giây, trong headIn–tailOut: nhìn nhau, khựng lại, phản ứng, nhạc.
// Phim ngắn luôn có nhạc nền (đo thật SWH E1: trung bình −12dB, không có đoạn < −28dB) nên "lặng" tính theo thoại,
// không theo âm lượng.
export const QUIET_MIN = 2;
const r3 = (x) => Math.round(x * 1000) / 1000;
export function quietGaps(ep, min = QUIET_MIN) {
  const cues = [...(ep?.cues ?? [])].sort((p, q) => p.s - q.s);
  const lo = ep?.edges?.headIn ?? 0;
  const hi = ep?.edges?.tailOut ?? ep?.dur ?? Infinity;
  const out = [];
  let end = cues[0]?.e ?? 0;
  for (const q of cues.slice(1)) {
    const a = Math.max(end, lo);
    const b = Math.min(q.s, hi);
    if (b - a >= min) out.push([r3(a), r3(b)]);
    end = Math.max(end, q.e);
  }
  return out;
}

// Điểm đổi shot gần t nhất trong ±win giây (null nếu không có)
export function nearestShot(scenes, t, win) {
  let best = null;
  for (const s of scenes ?? []) if (Math.abs(s - t) <= win && (best == null || Math.abs(s - t) < Math.abs(best - t))) best = s;
  return best;
}
