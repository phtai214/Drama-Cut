// Video ảo của Studio: quy đổi giây timeline ↔ giây nguồn theo đoạn (Interpret 23.976, realtime 50 fps, hook AI).
import { describe, expect, it } from 'vitest';
import { segmentIndexAt, sourceAt, sourceRate } from '../src/screens/studio/live-video.js';

const tl = {
  len: 30,
  segments: [
    { clip: '3.mp4', recIn: 8, recOut: 18, srcIn: 112.8, cfps: 24000 / 1001, realtime: false },
    { clip: '9.mp4', recIn: 18, recOut: 30, srcIn: 20, cfps: 50, realtime: true },
  ],
};

describe('live video', () => {
  it('Interpret (23.976 trong sequence 24) chạy nhanh hơn 1.001×, realtime giữ 1×', () => {
    expect(sourceRate(tl.segments[0], 24)).toBeCloseTo(1.001, 6);
    expect(sourceRate(tl.segments[1], 24)).toBe(1);
  });
  it('giây nguồn tại giây timeline', () => {
    expect(sourceAt(tl.segments[0], 13, 24)).toBeCloseTo(112.8 + 5 * 1.001, 6);
    expect(sourceAt(tl.segments[1], 20, 24)).toBe(22);
  });
  it('đoạn tại giây timeline: khoảng hook AI đầu và cuối timeline không thuộc đoạn nào', () => {
    expect(segmentIndexAt(tl, 3)).toBe(-1);
    expect(segmentIndexAt(tl, 8)).toBe(0);
    expect(segmentIndexAt(tl, 18)).toBe(1);
    expect(segmentIndexAt(tl, 30)).toBe(-1);
    expect(segmentIndexAt(null, 1)).toBe(-1);
  });
});
