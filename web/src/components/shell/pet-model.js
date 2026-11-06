// Lịch chạy của pet trên sidebar (hàm thuần, test được): ai chạy, dừng ở đâu, nói câu nào, khi nào được chạy.
export const SLOGAN_COUNT = 24;
export const PET_SPEED = 36; // px/giây: đủ chậm để đọc, không gây rối mắt
export const PAUSE_MS = 3200;

// Chạy hết đường thì đổi sang con tiếp theo theo vòng 12 cung
export const nextPet = (index, total) => (index + 1) % total;

// Câu slogan ngẫu nhiên nhưng không lặp câu vừa nói
export function pickSlogan(rand, last = -1, count = SLOGAN_COUNT) {
  const n = Math.floor(rand() * (count - (last >= 0 ? 1 : 0)));
  return last >= 0 && n >= last ? n + 1 : n;
}

// Đường đi: vào từ mép trái (ẩn), dừng ở 35–65% làn để nói, ra hết mép phải. Thời gian theo tốc độ cố định.
export function walkPlan(laneWidth, petWidth, rand) {
  const from = -petWidth;
  const to = laneWidth;
  const stop = Math.round(laneWidth * (0.35 + rand() * 0.3) - petWidth / 2);
  const ms = (dx) => Math.round((Math.abs(dx) / PET_SPEED) * 1000);
  return { from, stop, to, inMs: ms(stop - from), pauseMs: PAUSE_MS, outMs: ms(to - stop) };
}

// Pet chỉ chạy khi user bật, không giảm chuyển động, cửa sổ đang được dùng, sidebar đang mở
export const petActive = ({ enabled, reducedMotion, idle, collapsed }) => Boolean(enabled && !reducedMotion && !idle && !collapsed);
