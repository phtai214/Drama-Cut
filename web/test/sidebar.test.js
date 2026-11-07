import { describe, expect, it } from 'vitest';
import { PET_COLS, PET_ROWS, PET_SIGNS, petGrid, petSvg } from '../src/components/shell/pet-sprites.js';
import { nextPet, petActive, pickSlogan, walkPlan, SLOGAN_COUNT, PET_SPEED } from '../src/components/shell/pet-model.js';
import { quotaTotals } from '../src/components/shell/sidebar-quota.js';
import vi from '../src/i18n/vi.json';
import ko from '../src/i18n/ko.json';
import en from '../src/i18n/en.json';

describe('pet 12 cung', () => {
  it('đủ 12 cung, lưới đúng cỡ ở cả hai frame', () => {
    expect(PET_SIGNS).toHaveLength(12);
    for (const sign of PET_SIGNS) {
      for (const f of [0, 1]) {
        const grid = petGrid(sign, f);
        expect(grid).toHaveLength(PET_ROWS);
        grid.forEach((row) => expect(row).toHaveLength(PET_COLS));
      }
    }
  });

  it('mỗi cung khác nhau (lớp đặc trưng đè lên thân chung)', () => {
    const shapes = new Set(PET_SIGNS.map((s) => petGrid(s, 0).join('')));
    expect(shapes.size).toBe(12);
  });

  it('SVG có hai frame', () => {
    const svg = petSvg('leo');
    expect(svg).toContain('pet__f0');
    expect(svg).toContain('pet__f1');
  });

  it('chạy hết đường thì sang con kế, vòng lại sau con cuối', () => {
    expect(nextPet(0, 12)).toBe(1);
    expect(nextPet(11, 12)).toBe(0);
  });

  it('slogan không lặp câu vừa nói, luôn trong khoảng', () => {
    const rands = [0, 0.5, 0.99];
    for (const r of rands) {
      for (let last = -1; last < SLOGAN_COUNT; last += 1) {
        const n = pickSlogan(() => r, last);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(SLOGAN_COUNT);
        expect(n).not.toBe(last);
      }
    }
  });

  it('đường đi: vào từ ngoài mép trái, dừng giữa làn, ra hết mép phải, thời gian theo tốc độ', () => {
    const p = walkPlan(200, 48, () => 0.5);
    expect(p.from).toBe(-48);
    expect(p.to).toBe(200);
    expect(p.stop).toBe(76);
    expect(p.inMs).toBe(Math.round((124 / PET_SPEED) * 1000));
  });

  it('chỉ chạy khi bật, không giảm chuyển động, không idle, sidebar mở', () => {
    const on = { enabled: true, reducedMotion: false, idle: false, collapsed: false };
    expect(petActive(on)).toBe(true);
    for (const k of ['reducedMotion', 'idle', 'collapsed']) expect(petActive({ ...on, [k]: true })).toBe(false);
    expect(petActive({ ...on, enabled: false })).toBe(false);
  });

  it('đủ câu slogan cho vi / ko / en', () => {
    for (const d of [vi, ko, en]) {
      for (let i = 1; i <= SLOGAN_COUNT; i += 1) expect(d.pet.slogan[String(i)]).toBeTruthy();
    }
  });
});

describe('tổng chỉ tiêu', () => {
  it('phim làm dư không bù cho phim thiếu', () => {
    expect(quotaTotals([{ done: 8, target: 6 }, { done: 0, target: 10 }])).toEqual({ done: 6, target: 16, pct: 38, known: true });
  });

  it('chưa có số báo cáo thì known=false', () => {
    expect(quotaTotals([{ done: null, target: 5 }]).known).toBe(false);
    expect(quotaTotals([]).pct).toBe(0);
  });
});
