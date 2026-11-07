// @vitest-environment jsdom
// F14: Hàng đợi hiện model + token + giá của lần chạy Claude
import { describe, expect, it } from 'vitest';
import { usageSummary } from '../src/screens/queue/job-inspector.js';

describe('usage Claude ở Hàng đợi', () => {
  it('cộng JOB + FIX, model không trùng', () => {
    const u = usageSummary([
      { model: 'sonnet', costUsd: 0.4, usage: { input: 10, output: 1000, cacheRead: 40000, cacheWrite: 5000 } },
      { model: 'sonnet', costUsd: 0.05, usage: { input: 1, output: 100, cacheRead: 3000, cacheWrite: 0 } },
    ]);
    expect(u).toEqual({ tokens: 49111, cost: 0.45, models: ['sonnet'] });
  });

  it('job trước F14 không có usage: chỉ còn giá', () => {
    expect(usageSummary([{ costUsd: 4.95 }])).toEqual({ tokens: null, cost: 4.95, models: [] });
  });
});
