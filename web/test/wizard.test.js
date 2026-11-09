// Logic Wizard bước 2–4 (không DOM): nháp mặc định, đổi số video/chế độ, khóa bước, cảnh báo bước 4, nháp localStorage.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { addBody, canAddBody, clock, initialDraft, removeBody, parseClock, reachable, reviewWarnings, stepErrors, toRequest, typesPerBody, withCount, withMode, withRatio } from '../src/screens/wizard/wizard-model.js';
import { clearDraft, loadDraft, saveDraft } from '../src/state/drafts.js';
import { wrapLines } from '../src/screens/wizard/sub-preview.js';

const GD = JSON.parse(fs.readFileSync('fixtures/gd/series.json', 'utf8'));
const base = () => ({ ...initialDraft(GD, { quota: 4, formats: ['xml', 'srt'] }), hookRange: ['E20', 'E25'] });

describe('wizard-model', () => {
  it('nhiều body: thêm lấy 1 video từ body đông nhất, xóa trả video cho body trước, tên luôn B1…Bn, A/B/C chia đều', () => {
    const d = withCount(base(), 10);
    const three = addBody(d);
    expect(three.map((b) => [b.name, b.outputs])).toEqual([['B1', 4], ['B2', 5], ['B3', 1]]);
    const d3 = { ...d, bodies: three };
    expect(Object.values(typesPerBody(d3)).map((x) => x.A + x.B + x.C)).toEqual([4, 5, 1]);
    expect(stepErrors(d3, GD, 'request')).toEqual([]);
    const back = removeBody(d3, 1);
    expect(back.map((b) => [b.name, b.outputs])).toEqual([['B1', 9], ['B2', 1]]);
    expect(removeBody({ ...d, bodies: back }, 0).map((b) => [b.name, b.outputs])).toEqual([['B1', 10]]);
    const one = withCount(base(), 1);
    expect(canAddBody(one)).toBe(false);
    expect(addBody(one)).toBe(one.bodies);
    expect(removeBody(one, 0)).toBe(one.bodies);
  });
  it('nháp mặc định: chỉ tiêu 4 → 1 body 2/1/1, body nửa đầu, hook AI 10s', () => {
    const d = initialDraft(GD, { quota: 4, formats: ['xml', 'srt'] });
    expect(d).toMatchObject({ mode: 'full', count: 4, ratio: { A: 2, B: 1, C: 1 }, bodyRange: ['E1', 'E16'], hookRange: null, aiHookLen: 10 });
    expect(d.bodies).toEqual([{ name: 'B1', min: 225, max: 255, outputs: 4 }]);
  });

  it('đổi số video chia lại tỉ lệ và body; A/B/C đều giữa các body', () => {
    const d = withCount(base(), 10);
    expect(d.ratio).toEqual({ A: 4, B: 3, C: 3 });
    expect(d.bodies.map((b) => b.outputs)).toEqual([5, 5]);
    expect(typesPerBody(d)).toEqual({ B1: { A: 2, B: 2, C: 1 }, B2: { A: 2, B: 1, C: 2 } });
    expect(withRatio(d, { A: 5, B: 3, C: 3 }).count).toBe(11);
  });

  it('chỉ xuất hook: C dồn sang A, không body; quay lại đầy đủ lấy mặc định', () => {
    const h = withMode(base(), 'hooks');
    expect(h).toMatchObject({ mode: 'hooks', ratio: { A: 3, B: 1, C: 0 }, bodies: [] });
    expect(withCount(h, 5).ratio).toEqual({ A: 3, B: 2, C: 0 });
    expect(withMode(h, 'full')).toMatchObject({ ratio: { A: 2, B: 1, C: 1 }, bodies: [{ name: 'B1' }] });
  });

  it('khóa bước sau khi dữ liệu sai, kèm mã lỗi', () => {
    const d = { ...base(), hookRange: null };
    expect(stepErrors(d, GD, 'episodes').map((e) => e.code)).toEqual(['hookRangeRequired']);
    expect(reachable(d, GD, 'episodes')).toBe(true);
    expect(reachable(d, GD, 'request')).toBe(false);
    expect(reachable(base(), GD, 'review')).toBe(true);
    const bad = { ...base(), bodies: [{ name: 'B1', min: 300, max: 200, outputs: 4 }] };
    expect(stepErrors(bad, GD, 'request').map((e) => e.code)).toEqual(['bodyMinMax']);
  });

  it('toRequest bỏ step, chỉ gửi outRoot khi user đổi', () => {
    const r = toRequest({ ...base(), step: 'review' }, 'gd');
    expect(r).toMatchObject({ seriesId: 'gd', count: 4 });
    expect(r).not.toHaveProperty('step');
    expect(r).not.toHaveProperty('outRoot');
    expect(toRequest({ ...base(), outRoot: '/tmp/out' }, 'gd').outRoot).toBe('/tmp/out');
  });

  it('cảnh báo bước 4 bằng dữ liệu thật: E1–E5 23.976 → Interpret; body ngắn; đường dẫn ngoài ASCII', () => {
    const view = ['E1', 'E2', 'E3', 'E6'];
    const keys = (d, outDir = '/Users/trace/Downloads/claude_output/GD_Batch04') => reviewWarnings(GD, d, { viewLabels: view, outDir }).map((w) => w.key);
    expect(keys(base())).toEqual(['wizard.warn.interpret']);
    expect(reviewWarnings(GD, base(), { viewLabels: view }).at(0).vars.eps).toBe('E1, E2, E3');
    expect(keys({ ...base(), bodyRange: ['E6', 'E7'] })).toContain('wizard.warn.bodyShort');
    expect(keys({ ...base(), hookRange: ['E10', 'E20'] })).toContain('wizard.warn.overlap');
    expect(keys(base(), '/Users/trace/Downloads/4. 🟢 GD/out')).toContain('wizard.warn.nonAscii');
  });

  it('mm:ss', () => {
    expect(clock(225)).toBe('3:45');
    expect(parseClock('6:30')).toBe(390);
    expect(parseClock('200')).toBe(200);
    expect(parseClock('3:75')).toBeNull();
    expect(parseClock('abc')).toBeNull();
  });

  it('xem trước sub dùng đúng wrap của builder: không dòng nào quá giới hạn khi chia được', () => {
    expect(wrapLines({ maxChars: 32, singleLine: false })).toEqual([['If you want to approach men', 'on the cruise to make a fortune,'], ['you need an outfit like this.']]);
    for (const lines of wrapLines({ maxChars: 24, singleLine: true })) expect(lines).toHaveLength(1);
  });
});

describe('drafts (localStorage)', () => {
  const memory = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  };
  it('lưu, đọc lại, xóa theo phim', () => {
    const s = memory();
    saveDraft('gd', { step: 'request', count: 6 }, s);
    expect(loadDraft('gd', s)).toEqual({ step: 'request', count: 6 });
    expect(loadDraft('jem', s)).toBeNull();
    clearDraft('gd', s);
    expect(loadDraft('gd', s)).toBeNull();
  });
  it('storage hỏng hoặc bị chặn thì coi như không có nháp', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('x'); } };
    expect(loadDraft('gd', broken)).toBeNull();
    expect(() => saveDraft('gd', {}, broken)).not.toThrow();
    expect(() => clearDraft('gd', broken)).not.toThrow();
    const s = memory();
    s.setItem('dramacut.wizardDraft.gd', '{not json');
    expect(loadDraft('gd', s)).toBeNull();
  });
});
