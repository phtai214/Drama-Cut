// Chọn frame + khung cắt 3 ảnh ref nhân vật (F16): toàn thân, outfit, mặt cận. Hàm thuần trên kết quả dc-person
// (pixel, gốc trên-trái). Không có kết quả Vision → khung dự phòng theo bố cục phim dọc 9:16 (người đứng giữa).
export const SHOTS = ['full', 'outfit', 'face'];
const FACE_SCALE = 2.2;

const area = (b) => b[2] * b[3];
const contains = (p, x, y) => x >= p[0] && x <= p[0] + p[2] && y >= p[1] && y <= p[1] + p[3];
const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

// Khung trong ảnh, số chẵn (ffmpeg crop + yuv cần chẵn)
export function clampBox([x, y, w, h], W, H) {
  const cw = even(Math.min(w, W));
  const ch = even(Math.min(h, H));
  const cx = Math.min(Math.max(0, Math.round(x)), W - cw);
  const cy = Math.min(Math.max(0, Math.round(y)), H - ch);
  return { x: cx - (cx % 2), y: cy - (cy % 2), w: cw, h: ch };
}

// Mặt chính (to nhất) + người chứa tâm mặt đó
export function subject(det) {
  const face = [...(det?.faces ?? [])].sort((a, b) => area(b) - area(a))[0] ?? null;
  if (!face) return null;
  const fx = face[0] + face[2] / 2;
  const fy = face[1] + face[3] / 2;
  const person = [...(det.people ?? [])].filter((p) => contains(p, fx, fy)).sort((a, b) => area(b) - area(a))[0] ?? null;
  return { face, person };
}

// Điểm của frame: mặt to + thấy được cả người (toàn thân cao) + tự tin; không có mặt = 0
export function frameScore(det) {
  const s = subject(det);
  if (!s || !det.w || !det.h) return 0;
  const faceN = area(s.face) / (det.w * det.h);
  const bodyN = s.person ? s.person[3] / det.h : 0;
  return (Math.min(faceN, 0.08) / 0.08) * 0.5 + bodyN * 0.4 + (s.face[4] ?? 0.5) * 0.1;
}

// skip[i] (F20, phim sub cứng): frame i có chữ sub trên hình → chỉ dùng khi mọi frame có mặt đều dính sub
export function pickFrame(dets, skip = []) {
  const pick = (clean) => {
    let best = -1;
    let score = 0;
    (dets ?? []).forEach((d, i) => {
      if (clean && skip[i]) return;
      const sc = frameScore(d);
      if (sc > score) { best = i; score = sc; }
    });
    return best;
  };
  const clean = skip.some(Boolean) ? pick(true) : -1;
  return clean >= 0 ? clean : pick(false);
}

export function cropBoxes(det, W = det?.w, H = det?.h) {
  const s = subject(det);
  if (!s) {
    // Dự phòng: cả khung, nửa trên 65%, ô vuông giữa phía trên
    const side = W * 0.5;
    return { full: clampBox([0, 0, W, H], W, H), outfit: clampBox([0, 0, W, H * 0.65], W, H), face: clampBox([(W - side) / 2, H * 0.12, side, side], W, H), vision: false };
  }
  const [fx, fy, fw, fh] = s.face;
  let full;
  if (s.person) {
    const [px, py, pw, ph] = s.person;
    full = [px - pw * 0.08, Math.min(py, fy - fh * 0.4) - ph * 0.04, pw * 1.16, ph * 1.08];
  } else {
    const w = Math.min(W, fw * 4.5);
    full = [fx + fw / 2 - w / 2, fy - fh * 0.8, w, H];
  }
  const fullBox = clampBox(full, W, H);
  const outfit = clampBox([fullBox.x, fullBox.y, fullBox.w, fullBox.h * 0.62], W, H);
  const side = Math.max(fw, fh) * FACE_SCALE;
  const face = clampBox([fx + fw / 2 - side / 2, fy + fh / 2 - side * 0.55, side, side], W, H);
  return { full: fullBox, outfit, face, vision: true };
}
