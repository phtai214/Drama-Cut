// Body theo loại hook (09/11/2026): mỗi loại một body mặc định, tỉ lệ 4:3:3, giữ cài đặt khi đổi tỉ lệ; luật cũ
// rải A/B/C vòng tròn chỉ còn cho job cũ.
import { describe, it, expect } from 'vitest';
import { BODY_DEFAULT, bodiesFor, defaultBodies, defaultRatio, ratioOf, sortBodies, spreadTypes } from '../src/services/body-plan.js';

const shape = (bodies) => bodies.map((b) => `${b.name}:${b.type}${b.outputs}`);

describe('body theo loại hook', () => {
  it('mặc định mỗi loại một body theo 4:3:3: 10 → A4 B3 C3, 6 → 2/2/2, 4 → 2/1/1, 1 → chỉ A', () => {
    expect(shape(defaultBodies(10))).toEqual(['B1:A4', 'B2:B3', 'B3:C3']);
    expect(shape(defaultBodies(6))).toEqual(['B1:A2', 'B2:B2', 'B3:C2']);
    expect(shape(defaultBodies(4))).toEqual(['B1:A2', 'B2:B1', 'B3:C1']);
    expect(shape(defaultBodies(1))).toEqual(['B1:A1']);
    expect(defaultBodies(10)[0]).toMatchObject({ ...BODY_DEFAULT, range: null });
  });

  it('đổi tỉ lệ giữ độ dài + khoảng tập của body cùng loại; loại về 0 thì bỏ body; tên luôn B1…Bn theo A → B → C', () => {
    const prev = defaultBodies(10).map((b) => (b.type === 'B' ? { ...b, min: 300, max: 330, range: ['E3', 'E8'] } : b));
    const next = bodiesFor({ A: 5, B: 3, C: 0 }, prev);
    expect(shape(next)).toEqual(['B1:A5', 'B2:B3']);
    expect(next[1]).toMatchObject({ min: 300, max: 330, range: ['E3', 'E8'] });
  });

  it('nhiều body cùng loại: giữ số video từng body khi tổng loại không đổi, đổi tổng thì chia đều lại, ít video hơn body thì bớt body', () => {
    const two = sortBodies([{ type: 'A', outputs: 3, min: 1, max: 2 }, { type: 'A', outputs: 1, min: 3, max: 4 }, { type: 'C', outputs: 2, min: 5, max: 6 }]);
    expect(shape(bodiesFor({ A: 4, B: 0, C: 2 }, two))).toEqual(['B1:A3', 'B2:A1', 'B3:C2']);
    expect(shape(bodiesFor({ A: 6, B: 0, C: 2 }, two))).toEqual(['B1:A3', 'B2:A3', 'B3:C2']);
    expect(shape(bodiesFor({ A: 1, B: 0, C: 2 }, two))).toEqual(['B1:A1', 'B2:C2']);
    expect(ratioOf(two)).toEqual({ A: 4, B: 0, C: 2 });
  });

  it('tỉ lệ mặc định 4:3:3 theo phần dư lớn nhất', () => {
    expect(defaultRatio(10)).toEqual({ A: 4, B: 3, C: 3 });
    expect(defaultRatio(7)).toEqual({ A: 3, B: 2, C: 2 });
    expect(defaultRatio(3)).toEqual({ A: 1, B: 1, C: 1 });
  });
});

describe('spreadTypes (job cũ, body không gắn loại)', () => {
  const old = (...n) => n.map((outputs, i) => ({ name: `B${i + 1}`, outputs }));
  it('10 video 4:3:3 hai body 5/5 → mỗi body đủ 3 loại, lệch tối đa 1', () => {
    expect(spreadTypes({ A: 4, B: 3, C: 3 }, old(5, 5))).toEqual({ B1: { A: 2, B: 2, C: 1 }, B2: { A: 2, B: 1, C: 2 } });
  });
  it('không vượt số video của từng body', () => {
    const r = spreadTypes({ A: 3, B: 2, C: 2 }, old(4, 3));
    expect(Object.values(r).map((c) => c.A + c.B + c.C)).toEqual([4, 3]);
  });
});
