// Chấm điểm từng ô của contact sheet để chọn thumbnail/poster: nét, có tương phản, sáng vừa; có mặt người (Vision,
// faces.js) thì cộng điểm. Frame mờ chuyển cảnh, tối đen, cháy sáng bị loại.
import sharp from 'sharp';

// Ảnh xám cả tấm → điểm 0..1 cho từng ô; chỉ xét vùng giữa ô (mặt nhân vật thường ở đây với video dọc)
export async function scoreCells(image, { w, h, cols, rows, count }) {
  const { data, info } = await sharp(image).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const scores = [];
  for (let i = 0; i < Math.min(count, cols * rows); i++) {
    const x0 = (i % cols) * w + Math.round(w * 0.15);
    const y0 = Math.floor(i / cols) * h + Math.round(h * 0.2);
    const x1 = x0 + Math.round(w * 0.7);
    const y1 = y0 + Math.round(h * 0.5);
    let sum = 0;
    let sq = 0;
    let lap = 0;
    let n = 0;
    for (let y = y0 + 1; y < y1 - 1; y++) {
      for (let x = x0 + 1; x < x1 - 1; x++) {
        const p = data[y * W + x];
        sum += p;
        sq += p * p;
        lap += Math.abs(4 * p - data[y * W + x - 1] - data[y * W + x + 1] - data[(y - 1) * W + x] - data[(y + 1) * W + x]);
        n++;
      }
    }
    const mean = sum / n;
    const sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
    scores.push(frameScore({ mean, sd, lap: lap / n }));
  }
  return scores;
}

export function frameScore({ mean, sd, lap }) {
  if (mean < 40 || mean > 215) return 0;
  return 0.5 * Math.min(1, lap / 24) + 0.3 * Math.min(1, sd / 64) + 0.2 * (1 - Math.abs(mean - 120) / 120);
}

// Giây đẹp nhất trong 20–70% tập (qua mở đầu/recap, chưa tới cliffhanger), tránh ±0.5s quanh điểm đổi shot
export function pickFrame(scores, dur, scenes = []) {
  let best = null;
  scores.forEach((s, t) => {
    if (t < dur * 0.2 || t > dur * 0.7) return;
    if (scenes.some((c) => Math.abs(c - t) < 0.5)) return;
    if (!best || s > best.s) best = { t, s };
  });
  return best && best.s > 0 ? best.t : Math.round(dur * 0.4 * 1000) / 1000;
}

// Cộng điểm ô có mặt (tỉ lệ mặt trên ô 0..1; mặt chiếm ~1/3 ô là đủ điểm). Ô điểm 0 (đen / cháy) vẫn 0.
// faces null (không có Vision) → giữ nguyên
export const FACE_BONUS = 0.6;
export function withFaces(scores, faces) {
  if (!faces) return scores;
  return scores.map((s, i) => (s > 0 ? s + FACE_BONUS * Math.min(1, (faces[i] ?? 0) * 3) : 0));
}
