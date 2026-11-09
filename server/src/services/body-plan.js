// Số body và độ dài body theo số video, chia creative A/B/C đều giữa các body (Trace chốt 02/11/2026):
// ≤4 video: 1 body ~4:00 cho tất cả; từ 5 video: B1 ngắn 3:00–3:30 và B2 dài ~6:30, mỗi body một nửa số video.
// Đây là mặc định: Wizard cho thêm B3, B4… (09/11/2026), spreadTypes chia A/B/C vòng tròn cho N body.
export const BODY_PRESETS = {
  single: { min: 225, max: 255 },
  short: { min: 180, max: 210 },
  long: { min: 375, max: 405 },
};
export const SINGLE_BODY_MAX = 4;
const TYPES = ['A', 'B', 'C'];

// Mặc định cho wizard (F05): [{ name, min, max, outputs }]; B1 nhận video lẻ
export function defaultBodies(count) {
  if (count <= SINGLE_BODY_MAX) return [{ name: 'B1', ...BODY_PRESETS.single, outputs: count }];
  const first = Math.ceil(count / 2);
  return [
    { name: 'B1', ...BODY_PRESETS.short, outputs: first },
    { name: 'B2', ...BODY_PRESETS.long, outputs: count - first },
  ];
}

// Rải lần lượt A…, B…, C… sang các body theo vòng, bỏ qua body đã đủ số video.
// 10 video 4:3:3 → B1 A2 B2 C1, B2 A2 B1 C2; 6 video 2:2:2 → mỗi body A1 B1 C1.
export function spreadTypes(ratio, bodies) {
  const out = Object.fromEntries(bodies.map((b) => [b.name, { A: 0, B: 0, C: 0 }]));
  const left = bodies.map((b) => b.outputs);
  let k = 0;
  for (const t of TYPES) {
    for (let n = 0; n < (ratio[t] ?? 0); n++) {
      let tries = 0;
      while (left[k] <= 0 && tries++ < bodies.length) k = (k + 1) % bodies.length;
      if (left[k] <= 0) return out;
      out[bodies[k].name][t] += 1;
      left[k] -= 1;
      k = (k + 1) % bodies.length;
    }
  }
  return out;
}

// Tỉ lệ A:B:C mặc định 4:3:3 (docs/00): chia theo phần dư lớn nhất, hòa thì ưu tiên A rồi B.
// 10 → 4/3/3, 6 → 2/2/2, 4 → 2/1/1, 7 → 3/2/2, 3 → 1/1/1, 1 → 1/0/0.
export const RATIO_WEIGHTS = { A: 0.4, B: 0.3, C: 0.3 };
export function defaultRatio(count) {
  const exact = TYPES.map((t) => count * RATIO_WEIGHTS[t]);
  const out = exact.map(Math.floor);
  let left = count - out.reduce((a, b) => a + b, 0);
  const order = TYPES.map((_, i) => i).sort((i, j) => exact[j] - out[j] - (exact[i] - out[i]) || i - j);
  for (const i of order) if (left-- > 0) out[i] += 1;
  return Object.fromEntries(TYPES.map((t, i) => [t, out[i]]));
}
