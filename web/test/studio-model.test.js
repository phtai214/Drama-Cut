import { describe, expect, it } from 'vitest';
import { clampScroll, clock, compareBodies, cueAt, cutPoints, episodeTone, nextCut, recTc, rulerStep, segmentAt, segmentReasons, sheetCell, sourceTime, tc, zoomAround } from '../src/screens/studio/studio-model.js';

const tl = {
  len: 10,
  segments: [
    { clip: '3.mp4', label: 'E3', part: 'hook', recIn: 1, recOut: 4, srcIn: 112.8, srcOut: 115.8, cfps: 24, realtime: false },
    { clip: '9.mp4', label: 'E9', part: 'body', recIn: 4, recOut: 10, srcIn: 20, srcOut: 26, cfps: 50, realtime: true },
  ],
  cues: [{ s: 1.2, e: 2.5, t: 'Not here either.' }, { s: 4.1, e: 6, t: 'Someone please help me', clipped: true }],
};

describe('studio-model', () => {
  it('timecode như builder (23.976 → nb 24, hòa về số chẵn)', () => {
    expect(tc(0, 24)).toBe('00:00:00:00');
    expect(tc(24 * 61 + 5, 24)).toBe('00:01:01:05');
    expect(tc(3190, 24000 / 1001)).toBe('00:02:12:22');
    expect(recTc(2.5 / 24, 24)).toBe('00:00:00:02');
    expect(clock(83.9)).toBe('1:23');
  });

  it('màu tập theo số tập, lặp sau 10', () => {
    expect(episodeTone('E3')).toBe(2);
    expect(episodeTone('E13')).toBe(2);
    expect(episodeTone('E2.1')).toBe(1);
    expect(episodeTone(null)).toBe(0);
  });

  it('đoạn/câu tại t, AI lead-in không có đoạn', () => {
    expect(segmentAt(tl, 0.5)).toBeNull();
    expect(segmentAt(tl, 4).label).toBe('E9');
    expect(cueAt(tl, 5).clipped).toBe(true);
    expect(cueAt(tl, 3)).toBeNull();
  });

  it('giây nguồn: Interpret co theo fps, realtime giữ nguyên', () => {
    expect(sourceTime(tl.segments[0], 2, 24)).toBeCloseTo(113.8);
    expect(sourceTime({ ...tl.segments[0], cfps: 24000 / 1001 }, 2, 24)).toBeCloseTo(112.8 + 1.001, 6);
    expect(sourceTime(tl.segments[1], 5, 24)).toBeCloseTo(21);
  });

  it('điểm cắt trước/sau, đứng đúng điểm vẫn nhảy', () => {
    expect(cutPoints(tl)).toEqual([0, 1, 4, 10]);
    expect(nextCut(tl, 1, 1)).toBe(4);
    expect(nextCut(tl, 4, -1)).toBe(1);
    expect(nextCut(tl, 0.5, -1)).toBe(0);
    expect(nextCut(tl, 9.99, 1)).toBe(10);
  });

  it('zoom quanh chuột giữ nguyên giây dưới chuột, cuộn không vượt mép', () => {
    const z = zoomAround({ zoom: 10, scroll: 100 }, 20, 50);
    expect((z.scroll + 50) / 20).toBeCloseTo((100 + 50) / 10);
    expect(clampScroll(-5, 10, 10, 50)).toBe(0);
    expect(clampScroll(999, 10, 10, 50)).toBe(50);
    expect(rulerStep(1)).toBe(120);
    expect(rulerStep(100)).toBe(1);
  });

  it('ô contact sheet 12×6 mỗi trang 72 giây', () => {
    expect(sheetCell(['a.jpg', 'b.jpg'], 0)).toEqual({ file: 'a.jpg', col: 0, row: 0 });
    expect(sheetCell(['a.jpg', 'b.jpg'], 85.4)).toEqual({ file: 'b.jpg', col: 1, row: 1 });
    expect(sheetCell(['a.jpg'], 200)).toBeNull();
  });

  it('lý do: desc hook + beat chồng lên đoạn nguồn', () => {
    const episode = { beats: [{ t: 112.8, end: 126.3, kind: 'payoff', score: 9, desc: 'Victoria xé áo Sophia' }, { t: 128.6, end: 133, kind: 'cliff', desc: 'x' }] };
    const r = segmentReasons(tl.segments[0], { output: { hookDesc: 'Payoff E3' }, episode });
    expect(r.map((x) => x.kind)).toEqual(['hook', 'payoff']);
  });

  it('so sánh chỉ khi có B1 và B2', () => {
    expect(compareBodies([{ kind: 'body', segments: [] }])).toBeNull();
    expect(compareBodies([{ kind: 'body', segments: [], name: 'B1' }, { kind: 'body', segments: [], name: 'B2' }, { kind: 'output' }])).toHaveLength(2);
  });
});
