import { describe, it, expect } from 'vitest';
import { smoothPct } from '../src/services/pipeline/smooth-pct.js';

function harness() {
  let t = 0;
  let tickFn = null;
  const seen = [];
  const s = smoothPct((p) => seen.push(Math.round(p * 1000) / 1000), { now: () => t, setTimer: (fn) => { tickFn = fn; return 1; }, clearTimer: () => { tickFn = null; } });
  return { s, seen, advance: (ms) => { t += ms; tickFn?.(); } };
}

describe('% tiến độ mượt (Frame / Whisper)', () => {
  it('giữa hai nấc thật thì tăng dần theo tốc độ, không vượt nấc kế tiếp, không lùi', () => {
    const { s, seen, advance } = harness();
    advance(10_000);
    s.onPct(0.25); // trang sheet đầu sau 10s
    advance(2_000);
    advance(2_000);
    expect(seen.at(-1)).toBeCloseTo(0.35, 2); // 0.25 + 0.025/s × 4s
    advance(20_000);
    expect(seen.at(-1)).toBeLessThan(0.5); // không vượt nấc kế (0.25 + 0.25×0.95)
    s.onPct(0.3); // báo thật thấp hơn số đang hiện: giữ, không lùi
    expect(seen.at(-1)).toBeGreaterThan(0.3);
    s.onPct(0.5);
    expect(seen.at(-1)).toBe(0.5);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    s.stop();
  });

  it('chưa có báo thật thì đứng yên ở 0', () => {
    const { seen, advance, s } = harness();
    advance(5_000);
    expect(seen).toEqual([]);
    s.stop();
  });
});
