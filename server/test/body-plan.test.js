import { describe, expect, it } from 'vitest';
import { defaultBodies, spreadTypes } from '../src/services/body-plan.js';

describe('defaultBodies', () => {
  it('≤4 video: một body ~4:00 cho tất cả', () => {
    expect(defaultBodies(4)).toEqual([{ name: 'B1', min: 225, max: 255, outputs: 4 }]);
  });

  it('từ 5 video: B1 3:00–3:30 và B2 ~6:30, chia đôi, B1 nhận video lẻ', () => {
    expect(defaultBodies(10)).toEqual([{ name: 'B1', min: 180, max: 210, outputs: 5 }, { name: 'B2', min: 375, max: 405, outputs: 5 }]);
    expect(defaultBodies(6).map((b) => b.outputs)).toEqual([3, 3]);
    expect(defaultBodies(7).map((b) => b.outputs)).toEqual([4, 3]);
  });
});

describe('spreadTypes', () => {
  it('10 video 4:3:3 → mỗi body đủ cả 3 loại, lệch tối đa 1', () => {
    expect(spreadTypes({ A: 4, B: 3, C: 3 }, defaultBodies(10))).toEqual({ B1: { A: 2, B: 2, C: 1 }, B2: { A: 2, B: 1, C: 2 } });
  });

  it('6 video 2:2:2 → mỗi body A1 B1 C1', () => {
    expect(spreadTypes({ A: 2, B: 2, C: 2 }, defaultBodies(6))).toEqual({ B1: { A: 1, B: 1, C: 1 }, B2: { A: 1, B: 1, C: 1 } });
  });

  it('4 video 2:1:1 → một body nhận hết', () => {
    expect(spreadTypes({ A: 2, B: 1, C: 1 }, defaultBodies(4))).toEqual({ B1: { A: 2, B: 1, C: 1 } });
  });

  it('không vượt số video của từng body', () => {
    const r = spreadTypes({ A: 3, B: 2, C: 2 }, defaultBodies(7));
    expect(r).toEqual({ B1: { A: 2, B: 1, C: 1 }, B2: { A: 1, B: 1, C: 1 } });
  });
});
