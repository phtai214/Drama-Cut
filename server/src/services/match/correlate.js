// Phần tính thuần của quét ngược: khung nào của video export giống khung nào của tập gốc nhất, rồi gộp thành đoạn.
// Thông số như match_outputs.py: tương quan ≥ 0.8 là khớp, nhiễu "??" < 2s và tập lóe < 1.5s gộp vào đoạn trước.
// Khác bản Python một chỗ: cùng tập nhưng giây nguồn nhảy lùi (> 4s) hoặc tới quá xa (> 15s) thì tách đoạn, vì
// payoff hay lấy từ chính tập mở body (90038: E3 112.8–126.3 rồi E3 từ 25.7); Python gộp hai đoạn này làm một.
// Lùi ≤ 4s vẫn là liền mạch: cảnh gần như đứng yên ở hai bên điểm cắt khớp nhầm vài giây sớm hơn (đo trên 6 video GD).
// So khung hai tầng cho nhanh: lọc thô bằng ảnh 6×8 lấy 64 ứng viên, rồi so đủ 18×32 trên ứng viên (~50× nhanh hơn,
// cùng kết quả với so hết trên 6 video GD).
import { D, FPS, H, W } from './frames.js';

export const THRESHOLD = 0.8;
const NOISE_NONE = 2;
const NOISE_EP = 1.5;
export const BACK = 4;
const AHEAD = 15;

const CW = 6;
const CH = 8;
const CD = CW * CH;
const BW = W / CW;
const BH = H / CH;
const TOP = 64;

// Ảnh thô 6×8 (trung bình khối 3×4) đã chuẩn hóa, để lọc ứng viên
export function coarse(F) {
  const n = F.length / D;
  const out = new Float32Array(n * CD);
  for (let f = 0; f < n; f++) {
    const o = f * D;
    const c = f * CD;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[c + Math.floor(y / BH) * CW + Math.floor(x / BW)] += F[o + y * W + x];
    let mean = 0;
    for (let k = 0; k < CD; k++) mean += out[c + k];
    mean /= CD;
    let ss = 0;
    for (let k = 0; k < CD; k++) {
      out[c + k] -= mean;
      ss += out[c + k] ** 2;
    }
    const inv = 1 / Math.max(Math.sqrt(ss), 1e-6);
    for (let k = 0; k < CD; k++) out[c + k] *= inv;
  }
  return out;
}

function dot(A, a, B, b, len) {
  let a0 = 0;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  for (let k = 0; k < len; k += 4) {
    a0 += A[a + k] * B[b + k];
    a1 += A[a + k + 1] * B[b + k + 1];
    a2 += A[a + k + 2] * B[b + k + 2];
    a3 += A[a + k + 3] * B[b + k + 3];
  }
  return a0 + a1 + a2 + a3;
}

// best[t] = chỉ số khung gốc giống nhất, score[t] = tương quan đủ 18×32; Sc = coarse(S) tính sẵn (dùng lại mọi video)
export function bestMatches(O, S, { onRow, Sc = null, top = TOP } = {}) {
  const nO = O.length / D;
  const nS = S.length / D;
  const best = new Int32Array(nO);
  const score = new Float32Array(nO);
  const exact = !Sc || nS <= top;
  const Oc = exact ? null : coarse(O);
  const candI = new Int32Array(top);
  const candS = new Float32Array(top);
  for (let t = 0; t < nO; t++) {
    let bi = 0;
    let bs = -Infinity;
    if (exact) {
      for (let j = 0; j < nS; j++) {
        const v = dot(O, t * D, S, j * D, D);
        if (v > bs) {
          bs = v;
          bi = j;
        }
      }
    } else {
      // Giữ `top` ứng viên tốt nhất theo ảnh thô (mảng nhỏ, chèn tuyến tính)
      let filled = 0;
      let minK = 0;
      for (let j = 0; j < nS; j++) {
        const v = dot(Oc, t * CD, Sc, j * CD, CD);
        if (filled < top) {
          candI[filled] = j;
          candS[filled] = v;
          filled++;
          if (filled === top) for (let k = 1; k < top; k++) if (candS[k] < candS[minK]) minK = k;
        } else if (v > candS[minK]) {
          candI[minK] = j;
          candS[minK] = v;
          minK = 0;
          for (let k = 1; k < top; k++) if (candS[k] < candS[minK]) minK = k;
        }
      }
      for (let k = 0; k < filled; k++) {
        const v = dot(O, t * D, S, candI[k] * D, D);
        if (v > bs || (v === bs && candI[k] < bi)) {
          bs = v;
          bi = candI[k];
        }
      }
    }
    best[t] = bi;
    score[t] = nS ? bs : 0;
    onRow?.(t);
  }
  return { best, score };
}

// Khung → (tập, giây nguồn); offsets[i] = khung đầu của tập i trong S
export function frameHits({ best, score }, offsets, threshold = THRESHOLD) {
  return Array.from(best, (j, t) => {
    if (score[t] < threshold) return { ep: -1, src: 0 };
    let i = offsets.length - 1;
    while (i > 0 && offsets[i] > j) i--;
    return { ep: i, src: (j - offsets[i]) / FPS };
  });
}

const continues = (run, ep, src, frame) => {
  if (run.ep !== ep) return false;
  if (ep < 0) return true;
  const delta = src - (run.s2 + (frame - run.z) / FPS);
  return delta >= -BACK && delta <= AHEAD;
};

// Đoạn [{ep, a, z, s1, s2}] theo chỉ số khung (a..z gồm cả hai đầu), s1/s2 = giây nguồn khung đầu/cuối
export function buildRuns(hits) {
  const raw = [];
  hits.forEach(({ ep, src }, t) => {
    const last = raw.at(-1);
    if (last && continues(last, ep, src, t)) Object.assign(last, { z: t, s2: src });
    else raw.push({ ep, a: t, z: t, s1: src, s2: src });
  });
  const out = [];
  for (const r of raw) {
    const last = out.at(-1);
    const d = (r.z - r.a + 1) / FPS;
    if (last && ((r.ep < 0 && d < NOISE_NONE) || (r.ep >= 0 && d < NOISE_EP))) last.z = r.z;
    else if (last && continues(last, r.ep, r.s1, r.a)) Object.assign(last, { z: r.z, s2: r.s2 });
    else out.push({ ...r });
  }
  return out;
}
