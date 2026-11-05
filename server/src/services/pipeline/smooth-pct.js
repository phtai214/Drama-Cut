// % tiến độ mượt (nợ F06): bước Frame chỉ báo % mỗi trang contact sheet (72s video), Whisper với file ngắn nhảy
// 10% → 100%. Giữa hai lần báo thật, ước % theo tốc độ đã thấy, không vượt quá "bước nhảy" kế tiếp dự đoán
// (bằng bước nhảy lớn nhất đã gặp) và không bao giờ lùi. Báo thật luôn thắng.
const TICK_MS = 250;
const FIRST_JUMP = 0.1;
const CEIL = 0.99;

export function smoothPct(onPct, { tick = TICK_MS, now = () => Date.now(), setTimer = setInterval, clearTimer = clearInterval } = {}) {
  const start = now();
  let real = 0;
  let realAt = start;
  let shown = 0;
  let jump = FIRST_JUMP;
  const emit = (p) => {
    if (p <= shown) return;
    shown = p;
    onPct(p);
  };
  const timer = setTimer(() => {
    const elapsed = realAt - start;
    if (real <= 0 || elapsed <= 0) return;
    const rate = real / elapsed;
    emit(Math.min(CEIL, real + jump * 0.95, real + rate * (now() - realAt)));
  }, tick);
  return {
    onPct(p) {
      if (p > real) jump = Math.max(jump, p - real);
      real = Math.max(real, p);
      realAt = now();
      emit(real);
    },
    stop() {
      clearTimer(timer);
    },
  };
}
