import { describe, expect, it } from 'vitest';
import { addMarker, nextMarker, nudgeEdge, parseTimecode, removeMarker } from '../src/screens/studio/tools-model.js';

describe('nhập timecode', () => {
  it('đủ dạng hh:mm:ss:ff, mm:ss:ff, m:ss, giây', () => {
    expect(parseTimecode('00:01:02:12', 24)).toBeCloseTo(62.5);
    expect(parseTimecode('1:02:12', 24)).toBeCloseTo(62.5);
    expect(parseTimecode('1:02', 24)).toBe(62);
    expect(parseTimecode('75.5', 24)).toBe(75.5);
  });
  it('sai thì null', () => {
    for (const bad of ['', 'abc', '1:60:00', '00:00:01:24', '1:2:3:4:5']) expect(parseTimecode(bad, 24)).toBeNull();
  });
});

describe('marker', () => {
  it('sắp theo thời gian, bỏ marker trùng < 1 frame, id tăng', () => {
    let m = addMarker([], 10, '');
    m = addMarker(m, 2, '');
    expect(m.map((x) => x.t)).toEqual([2, 10]);
    expect(addMarker(m, 10.01, '', 24)).toBe(m);
    expect(Math.max(...m.map((x) => x.id))).toBe(2);
    expect(removeMarker(m, 1).map((x) => x.t)).toEqual([2]);
  });
  it('marker kế tiếp / trước', () => {
    const m = [{ id: 1, t: 2 }, { id: 2, t: 10 }];
    expect(nextMarker(m, 5, 1).t).toBe(10);
    expect(nextMarker(m, 5, -1).t).toBe(2);
    expect(nextMarker(m, 10, 1)).toBeNull();
  });
});

describe('nhích mép', () => {
  const ci = { cfps: 24, dur: 100 };
  it('đi đúng n frame trên lưới frame', () => {
    expect(nudgeEdge({ a: 10, b: 20 }, 'in', 1, ci)).toBeCloseTo(10 + 1 / 24);
    expect(nudgeEdge({ a: 10, b: 20 }, 'out', -10, ci)).toBeCloseTo(20 - 10 / 24);
  });
  it('giữ tối thiểu 1 frame và trong [0, dur]', () => {
    expect(nudgeEdge({ a: 0, b: 20 }, 'in', -10, ci)).toBe(0);
    expect(nudgeEdge({ a: 10, b: 10 + 1 / 24 }, 'in', 10, ci)).toBeCloseTo(10);
    expect(nudgeEdge({ a: 10, b: 99.99 }, 'out', 10, ci)).toBeCloseTo(100);
  });
});

describe('bảng so sánh B1 | B2', async () => {
  const { compareStats } = await import('../src/screens/studio/compare-view.js');
  const tl = (len, labels, cues) => ({ len, segments: labels.map((label) => ({ label })), cues: Array(cues).fill({}) });
  it('độ dài, số đoạn, câu, khoảng tập, chênh lệch độ dài', () => {
    const rows = compareStats([tl(216.63, ['E1', 'E1', 'E2', 'E3'], 108), tl(390.79, ['E1', 'E7'], 203)]);
    expect(rows.map((r) => r.key)).toEqual(['length', 'cuts', 'cues', 'episodes']);
    expect(rows[0].diff).toBeCloseTo(174.16);
    expect(rows[1]).toMatchObject({ a: '4', b: '2' });
    expect(rows[3]).toMatchObject({ a: 'E1–E3', b: 'E1–E7' });
  });
});

describe('khe thả Kanban', async () => {
  const { slotIndex } = await import('../src/screens/hook-lab/board-drag.js');
  it('trước thẻ đầu tiên có tâm nằm dưới con trỏ, không có thì cuối cột', () => {
    expect(slotIndex([100, 200, 300], 50)).toBe(0);
    expect(slotIndex([100, 200, 300], 150)).toBe(1);
    expect(slotIndex([100, 200, 300], 350)).toBe(3);
    expect(slotIndex([], 10)).toBe(0);
  });
});

describe('ăn mừng hook xong', async () => {
  const { pickPets } = await import('../src/screens/hook-lab/celebrate.js');
  it('chọn 4 pet khác nhau trong 12 cung', () => {
    let i = 0;
    const pets = pickPets(() => ((i++ * 0.37) % 1));
    expect(pets).toHaveLength(4);
    expect(new Set(pets).size).toBe(4);
  });
});
