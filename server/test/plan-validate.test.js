// Mỗi luật: plan hợp lệ (ca đúng) và một đột biến phạm đúng luật đó (ca sai).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { episodeKey, formatErrors, validatePlan } from '../src/services/plan-validate.js';

const PLANS = path.resolve(import.meta.dirname, '../../fixtures/plans');
const load = (name) => JSON.parse(fs.readFileSync(path.join(PLANS, name), 'utf8'));

// Plan B1/B2 thật của Gold Digger: body E5–E9 (miễn phí), hook B ở E10; B1 5:24, B2 5:29, mỗi body 2 video
const REQUEST = {
  count: 4, ratio: { A: 2, B: 1, C: 1 }, bodyRange: ['E5', 'E9'], hookRange: ['E10', 'E12'],
  bodies: [{ name: 'B1', min: 300, max: 340, outputs: 2 }, { name: 'B2', min: 300, max: 340, outputs: 2 }],
};
const valid = () => load('abc_b1_b2_single.json');
const rules = (plan, request = REQUEST) => validatePlan(plan, { request }).map((e) => e.rule);
// Hook trong plan mẫu ngắn hơn 8s (dữ liệu thử builder), nên các ca cũ chỉ so lỗi chặn
const blocking = (plan, opts) => validatePlan(plan, opts).filter((e) => e.level !== 'warning');

describe('validatePlan', () => {
  it('accepts the real B1/B2 plan and every fixture plan', () => {
    expect(blocking(valid(), { request: REQUEST })).toEqual([]);
    for (const f of fs.readdirSync(PLANS).filter((n) => n !== 'abc_two_bodies.json')) expect(blocking(load(f)), f).toEqual([]);
  });

  it('abc_two_bodies: body 6:56.25 over max 6:00 (build_cuts.py warns the same)', () => {
    const errors = blocking(load('abc_two_bodies.json'));
    expect(errors.map((e) => e.message)).toEqual(['Body B1 dài 6:56.25, phải trong 3:30.00–6:00.00']);
  });

  it('episodeKey reads E/Ep labels and branches', () => {
    expect(episodeKey('E3')).toEqual([3, 0]);
    expect(episodeKey('Ep2.1')).toEqual([2, 1]);
    expect(episodeKey('intro')).toBeNull();
  });

  const cases = [
    ['schema', (p) => delete p.fps],
    ['schema', (p) => (p.outputs[3].hook = { desc: 'thiếu ai_len' })],
    ['schema', (p) => (p.outputs[0].name = 'GD/V10')],
    ['schema', (p) => delete p.srcdir],
    ['schema', (p) => (p.srcdir = 'Videos/GD')],
    ['schema', (p) => (p.clips['5.mp4'].frames = 0)],
    ['schema', (p) => (p.edl = 'yes')],
    ['clip-unknown', (p) => (p.bodies.B1[0][0] = '99.mp4')],
    ['label-unknown', (p) => (p.clips['5.mp4'].label = 'intro')],
    ['seg-order', (p) => (p.bodies.B1[1] = ['5.mp4', 21.85, 13.02])],
    ['seg-over-dur', (p) => (p.bodies.B1[3][2] = 71)],
    ['ep-backward', (p) => p.bodies.B2.push(['8.mp4', 108.0, 110.0])],
    ['time-backward', (p) => (p.bodies.B1[2] = ['5.mp4', 20.0, 45.79])],
    ['body-range', (p) => p.bodies.B2.push(['10.mp4', 0, 5])],
    ['hook-a-range', (p) => (p.outputs[0].hook.segments = [['10.mp4', 83.3, 97.8]])],
    ['hook-b-range', (p) => (p.outputs[2].hook.segments = [['7.mp4', 62.96, 69.6]])],
    ['hook-c-segments', (p) => (p.outputs[3].hook.segments = [['7.mp4', 1, 2]])],
    ['body-length', (p) => (p.bodies.B1 = p.bodies.B1.slice(0, 5))],
    ['body-length', (p) => p.bodies.B1.push(['9.mp4', 0, 84.45])],
    ['bodies-match', (p) => delete p.bodies.B2],
    ['body-outputs', (p) => (p.outputs[2].body = 'B1')],
    ['body-types', (p) => { p.outputs[3].type = 'A'; p.outputs[3].hook = { segments: [['8.mp4', 10, 20]] }; p.outputs[0].type = 'C'; p.outputs[0].hook = { ai_len: 10 }; }],
    ['name-eps', (p) => (p.outputs[1].name = 'GD_V11_E5-9')],
    ['body-unknown', (p) => (p.outputs[1].body = 'B3')],
    ['name-dup', (p) => (p.outputs[1].name = p.outputs[0].name)],
    ['name-dup', (p) => (p.outputs[1].name = 'GD_B1')],
    ['ratio', (p) => (p.outputs[1].type = 'B')],
    ['count', (p) => p.outputs.pop()],
    ['hook-one-episode', (p) => (p.outputs[0].hook.segments = [['7.mp4', 62.96, 69.6], ['8.mp4', 10, 20]])],
  ];
  for (const [rule, mutate] of cases) {
    it(`flags ${rule}: ${mutate.toString().slice(7, 70)}`, () => {
      const plan = valid();
      mutate(plan);
      expect(rules(plan)).toContain(rule);
    });
  }

  it('each body has its own length range', () => {
    const request = { ...REQUEST, bodies: [{ name: 'B1', min: 180, max: 210, outputs: 2 }, { name: 'B2', min: 375, max: 405, outputs: 2 }] };
    expect(blocking(valid(), { request }).map((e) => e.message)).toEqual([
      'Body B1 dài 5:24.04, phải trong 3:00.00–3:30.00',
      'Body B2 dài 5:29.04, phải trong 6:15.00–6:45.00',
    ]);
  });

  it('body theo loại hook (09/11/2026): video phải dùng body đúng loại, body có khoảng tập riêng chỉ dùng tập đó', () => {
    // Plan mẫu: B1 có A + C, B2 có A + B → gắn B1 = A thì video C trên B1 sai loại, B2 = B thì video A trên B2 sai loại
    const typed = (b1, b2) => ({ ...REQUEST, bodies: [{ name: 'B1', type: 'A', min: 300, max: 340, outputs: 2, range: b1 }, { name: 'B2', type: 'B', min: 300, max: 340, outputs: 2, range: b2 }] });
    const errs = blocking(valid(), { request: typed(null, null) });
    expect(errs.filter((e) => e.rule === 'body-type').map((e) => e.params.name).sort()).toEqual(['GD_V10_E6-9', 'GD_V13_E5-8']);
    expect(errs.map((e) => e.rule)).not.toContain('body-types');
    // B1 đi E5–E8: khoảng E6–E9 thì E5 ở ngoài; B2 (E6–E9) nằm trong E6–E9
    const range = blocking(valid(), { request: typed(['E6', 'E9'], ['E6', 'E9']) }).filter((e) => e.rule === 'body-eps');
    expect(range.length).toBeGreaterThan(0);
    expect(range.every((e) => e.path.startsWith('bodies.B1') && e.params.ep === 'E5')).toBe(true);
  });

  it('skips request-only rules when no request is given', () => {
    const plan = valid();
    delete plan.bodies.B2;
    plan.outputs = plan.outputs.filter((o) => o.body === 'B1');
    expect(blocking(plan)).toEqual([]);
  });

  it('formats errors as a bullet list for Claude', () => {
    const plan = valid();
    plan.bodies.B1[3][2] = 71;
    const text = formatErrors(validatePlan(plan, { request: REQUEST }));
    expect(text).toMatch(/^- \[seg-over-dur\] bodies\.B1\[3\]: OUT 71 vượt thời lượng E5 \(70\.35s\)$/m);
  });
});

describe('hook rules (Trace chốt 03/11/2026, độ dài F17)', () => {
  // F17 (Trace chốt 12/11/2026): đích 15–20s; < 12s hoặc 20–21s nhắc, > 21s chặn
  it('hook 15–20s: dài quá 21s chặn, hơi ngắn/hơi dài chỉ nhắc', () => {
    const plan = valid();
    const hookErr = () => validatePlan(plan, { request: REQUEST }).find((e) => e.rule === 'hook-length' && e.path === 'outputs[0].hook.segments');
    plan.outputs[0].hook.segments = [['7.mp4', 40, 62]];
    expect(hookErr()).toMatchObject({ path: 'outputs[0].hook.segments', params: { min: 15, max: 20 } });
    expect(hookErr().level).toBeUndefined();
    expect(hookErr().message).toMatch(/nên 15–20s/);
    plan.outputs[0].hook.segments = [['7.mp4', 40, 60.5]];
    expect(hookErr()).toMatchObject({ level: 'warning' });
    expect(formatErrors([hookErr()])).toMatch(/^- \[hook-length\] \(nhắc\) /);
    plan.outputs[0].hook.segments = [['7.mp4', 40, 50]];
    expect(hookErr()).toMatchObject({ level: 'warning' });
    plan.outputs[0].hook.segments = [['7.mp4', 50, 68]];
    expect(hookErr()).toBeUndefined();
  });

  // Plan chỉ xuất hook: không body, mỗi output là một hook trong segments, xuất dư chỉ tiêu được
  const HOOKS_REQUEST = { mode: 'hooks', ratio: { A: 1, B: 1, C: 0 }, bodyRange: ['E5', 'E9'], hookRange: ['E10', 'E12'] };
  const hooksPlan = () => {
    const p = valid();
    p.bodies = {};
    delete p.body_min;
    delete p.body_max;
    p.outputs = [
      { name: 'GD_HookA1_E7_Nga_xuong_ho', type: 'A', segments: [['7.mp4', 55, 75]], hook: { desc: 'bị gạt ngã xuống hồ' } },
      { name: 'GD_HookA2_E8_Binh_hoa', type: 'A', segments: [['8.mp4', 30, 50]], hook: { desc: 'bình hoa rơi' } },
      { name: 'GD_HookB1_E10_Ca_si_ngat', type: 'B', segments: [['10.mp4', 80, 98]], hook: { desc: 'ca sĩ ngất' } },
    ];
    return p;
  };

  it('accepts a hooks-only plan with more hooks than the quota', () => {
    expect(validatePlan(hooksPlan(), { request: HOOKS_REQUEST })).toEqual([]);
  });

  const hookCases = [
    ['hook-one-episode', (p) => p.outputs[0].segments.push(['8.mp4', 0, 5])],
    ['hook-name', (p) => (p.outputs[0].name = 'GD_V1_E7-7')],
    ['hook-name', (p) => (p.outputs[0].name = 'GD_HookA1_E8_Nga_xuong_ho')],
    ['hook-name', (p) => (p.outputs[2].name = 'GD_HookA3_E10_Ca_si_ngat')],
    ['hook-b-range', (p) => (p.outputs[2].segments = [['7.mp4', 55, 75]])],
    ['hook-a-range', (p) => (p.outputs[0].segments = [['10.mp4', 80, 98]])],
    ['hooks-type', (p) => { p.outputs[0].type = 'C'; p.outputs[0].hook = { ai_len: 10 }; }],
    ['ratio', (p) => p.outputs.pop()],
  ];
  for (const [rule, mutate] of hookCases) {
    it(`hooks-only flags ${rule}: ${mutate.toString().slice(7, 70)}`, () => {
      const plan = hooksPlan();
      mutate(plan);
      expect(rules(plan, HOOKS_REQUEST)).toContain(rule);
    });
  }

  describe('F12: series.json (tập nhánh, thứ tự map) và hook trùng', () => {
    const SERIES = { episodes: ['5', '6', '7', '8', '9', '10'].map((n) => ({ file: `${n}.mp4`, label: `E${n}` })) };

    it('tập nhánh phụ trong body / hook A → branch-episode', () => {
      const series = { episodes: SERIES.episodes.map((e) => (e.file === '7.mp4' ? { ...e, branch: true } : e)) };
      const errs = validatePlan(valid(), { request: REQUEST, series }).filter((e) => e.rule === 'branch-episode');
      expect(errs.length).toBeGreaterThan(0);
      expect(errs.some((e) => e.path.startsWith('outputs[0].hook'))).toBe(true);
      expect(errs.every((e) => e.params.ep === 'E7')).toBe(true);
    });

    it('label lạ vẫn so thứ tự theo map của series', () => {
      const plan = valid();
      plan.clips['6.mp4'].label = 'E5';
      plan.clips['5.mp4'].label = 'E6';
      // Không có series: đọc số trong label → tưởng đi lùi
      expect(rules(plan)).toContain('ep-backward');
      // Có series: 5.mp4 đứng trước 6.mp4 trong map → không lùi
      expect(validatePlan(plan, { request: REQUEST, series: SERIES }).map((e) => e.rule)).not.toContain('ep-backward');
    });

    it('hai creative cùng một đoạn hook → nhắc hook-duplicate (không chặn)', () => {
      const plan = valid();
      plan.outputs[1].hook.segments = structuredClone(plan.outputs[0].hook.segments);
      const dup = validatePlan(plan, { request: REQUEST }).filter((e) => e.rule === 'hook-duplicate');
      expect(dup).toHaveLength(1);
      expect(dup[0].level).toBe('warning');
      expect(dup[0].params).toMatchObject({ name: plan.outputs[1].name, other: plan.outputs[0].name });
      expect(rules(valid())).not.toContain('hook-duplicate');
    });
  });
});
