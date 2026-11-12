// F17: Claude đặt IN/OUT theo số shot trong digest nên hay lệch 1–2 frame, dính frame của shot bên cạnh (chớp hình
// ở điểm chuyển). Sau khi Claude ghi plan, server căn mỗi mép đoạn nằm gần điểm đổi shot (±0.3s) về đúng frame:
// IN = frame đầu shot mới + 1, OUT (mép mở) = frame đầu shot mới − 1. Một frame an toàn vì scene detect có thể
// lệch 1 frame. Không dời khi sẽ cắt vào câu thoại, ra ngoài headIn/tailOut hoặc làm đoạn ngắn hơn 1 frame.
// Builder không đổi: golden với build_cuts.py giữ nguyên, chỉ plan đầu vào chính xác hơn.
import { toFrames } from '../builder/timecode.js';
import { cueAcross, episodeOf, fpsOf, nearestShot, segmentLists } from './segments.js';

export const SNAP = { window: 0.3, marginFrames: 1 };
const round3 = (x) => Math.round(x * 1000) / 1000;

// Một mép: trả giây mới hoặc null nếu giữ nguyên
export function snapEdgeToShot(t, edge, { scenes, cues, cf, headIn = 0, tailOut = Infinity, other }) {
  const s = nearestShot(scenes, t, SNAP.window);
  if (s == null) return null;
  const k = toFrames(s, cf);
  const f = edge === 'in' ? k + SNAP.marginFrames : k - SNAP.marginFrames;
  if (f === toFrames(t, cf)) return null;
  const x = round3(f / cf);
  if (cueAcross(cues, x)) return null;
  if (edge === 'in' && (x < headIn - 1e-6 || toFrames(other, cf) - f < 1)) return null;
  if (edge === 'out' && (x > tailOut + 1e-6 || f - toFrames(other, cf) < 1)) return null;
  return x;
}

// → { plan: bản mới (không sửa bản cũ), moved: [{ path, edge, from, to }] }
export function snapPlan(plan, episodes) {
  const next = structuredClone(plan);
  const moved = [];
  for (const { key, segs } of segmentLists(next)) {
    segs.forEach((seg, i) => {
      const [c, a, b] = seg;
      const ep = episodeOf(next, episodes, c);
      if (!ep?.scenes?.length) return;
      const ctx = { scenes: ep.scenes, cues: ep.cues, cf: fpsOf(next, c), headIn: ep.edges?.headIn ?? 0, tailOut: ep.edges?.tailOut ?? ep.dur ?? Infinity };
      // Đoạn nối liền đoạn kề trong cùng tập (builder gộp lại) là một mạch liền: không tách ra
      const joinedPrev = i > 0 && segs[i - 1][0] === c && Math.abs(segs[i - 1][2] - a) < 1e-6;
      const joinedNext = i < segs.length - 1 && segs[i + 1][0] === c && Math.abs(segs[i + 1][1] - b) < 1e-6;
      const a2 = joinedPrev ? null : snapEdgeToShot(a, 'in', { ...ctx, other: b });
      const b2 = joinedNext ? null : snapEdgeToShot(b, 'out', { ...ctx, other: a2 ?? a });
      if (a2 != null) moved.push({ path: `${key}[${i}]`, edge: 'in', from: a, to: a2 });
      if (b2 != null) moved.push({ path: `${key}[${i}]`, edge: 'out', from: b, to: b2 });
      if (a2 != null || b2 != null) segs[i] = [c, a2 ?? a, b2 ?? b];
    });
  }
  return { plan: next, moved };
}
