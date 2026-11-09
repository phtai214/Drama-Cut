// Body theo loại hook (Trace chốt 09/11/2026, thay luật 1/2 body ngày 02/11): mỗi body gắn MỘT loại A/B/C, mọi
// creative loại đó dùng chung body, chỉ khác hook (A = hook tập miễn phí, B = tập trả phí, C = hook AI).
// Mặc định mỗi loại một body, chia theo tỉ lệ A:B:C 4:3:3; editor thêm body (cùng loại hoặc loại khác) khi tăng số video.
// Tỉ lệ luôn = tổng số video các body từng loại. Mỗi body có thể chọn khoảng tập riêng (range) trong dải miễn phí.
export const TYPES = ['A', 'B', 'C'];
// Độ dài mặc định một body (~4:00), editor chỉnh từng body
export const BODY_DEFAULT = { min: 225, max: 255 };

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

// Tên luôn B1…Bn theo thứ tự A → B → C (giữ thứ tự thêm trong cùng loại)
export const sortBodies = (bodies) => TYPES.flatMap((t) => bodies.filter((b) => b.type === t)).map((b, i) => ({ ...b, name: `B${i + 1}` }));

export const ratioOf = (bodies) => Object.fromEntries(TYPES.map((t) => [t, bodies.filter((b) => b.type === t).reduce((s, b) => s + b.outputs, 0)]));

// Body cho một tỉ lệ, giữ cài đặt (độ dài, khoảng tập) của body cũ cùng loại. Loại có 0 video thì không có body;
// tổng video của loại đổi thì chia đều lại cho các body loại đó (loại ít video hơn số body thì bớt body ở cuối).
export function bodiesFor(ratio, prev = []) {
  const out = [];
  for (const t of TYPES) {
    const n = ratio[t] ?? 0;
    if (n <= 0) continue;
    const own = prev.filter((b) => b.type === t);
    const keep = own.length ? own.slice(0, Math.min(own.length, n)) : [{ type: t, ...BODY_DEFAULT, range: null }];
    const same = keep.length === own.length && own.reduce((s, b) => s + b.outputs, 0) === n;
    keep.forEach((b, i) => out.push({ ...b, outputs: same ? b.outputs : Math.floor(n / keep.length) + (i < n % keep.length ? 1 : 0) }));
  }
  return sortBodies(out);
}

export const defaultBodies = (count) => bodiesFor(defaultRatio(count));

// Job cũ (trước 09/11/2026, body không gắn loại): rải lần lượt A…, B…, C… sang các body theo vòng, bỏ qua body
// đã đủ số video. Chỉ validator dùng để kiểm plan của job cũ.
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
