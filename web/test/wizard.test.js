// Logic Wizard bước 2–4 (không DOM): nháp mặc định, đổi số video/chế độ, khóa bước, cảnh báo bước 4, nháp localStorage.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { addBody, clock, initialDraft, labelRuns, migrateBodies, removeBody, parseClock, reachable, reviewWarnings, stepErrors, toRequest, withBodies, withCount, withMode, withRatio } from '../src/screens/wizard/wizard-model.js';
import { clearDraft, loadDraft, saveDraft } from '../src/state/drafts.js';
import { wrapLines } from '../src/screens/wizard/sub-preview.js';

const GD = JSON.parse(fs.readFileSync('fixtures/gd/series.json', 'utf8'));
const base = () => ({ ...initialDraft(GD, { quota: 4, formats: ['xml', 'srt'] }), hookRange: ['E20', 'E25'] });

describe('wizard-model', () => {
  const shape = (d) => d.bodies.map((b) => `${b.name}:${b.type}${b.outputs}`);

  it('nháp mặc định: chỉ tiêu 4 → tỉ lệ 2/1/1, mỗi loại một body, tập tự động, body nửa đầu, hook AI 10s', () => {
    const d = initialDraft(GD, { quota: 4, formats: ['xml', 'srt'] });
    expect(d).toMatchObject({ mode: 'full', count: 4, ratio: { A: 2, B: 1, C: 1 }, bodyRange: ['E1', 'E16'], hookRange: null, aiHookLen: 10 });
    expect(d.bodies[0]).toEqual({ name: 'B1', type: 'A', min: 225, max: 255, range: null, outputs: 2 });
    expect(shape(d)).toEqual(['B1:A2', 'B2:B1', 'B3:C1']);
  });

  it('đổi số video / kéo vòng tỉ lệ: body theo loại đi theo, giữ cài đặt; loại về 0 thì ẩn body', () => {
    const d = withCount(base(), 10);
    expect(d.ratio).toEqual({ A: 4, B: 3, C: 3 });
    expect(shape(d)).toEqual(['B1:A4', 'B2:B3', 'B3:C3']);
    const tuned = { ...d, bodies: d.bodies.map((b) => (b.type === 'C' ? { ...b, range: ['E2', 'E6'], min: 390, max: 420 } : b)) };
    const r = withRatio(tuned, { A: 5, B: 0, C: 3 });
    expect(r.count).toBe(8);
    expect(shape(r)).toEqual(['B1:A5', 'B2:C3']);
    expect(r.bodies[1]).toMatchObject({ range: ['E2', 'E6'], min: 390, max: 420 });
    expect(stepErrors(withCount(base(), 6), GD, 'request')).toEqual([]);
  });

  it('thêm / xóa / sửa body: tỉ lệ và tổng số video tính lại từ body; không xóa body cuối', () => {
    const d = withCount(base(), 10);
    const more = addBody(d);
    expect(shape(more)).toEqual(['B1:A4', 'B2:A1', 'B3:B3', 'B4:C3']);
    expect(more).toMatchObject({ count: 11, ratio: { A: 5, B: 3, C: 3 } });
    expect(stepErrors(more, GD, 'request')).toEqual([]);
    const typed = withBodies(more, more.bodies.map((b) => (b.name === 'B2' ? { ...b, type: 'C', outputs: 2 } : b)));
    // Body đổi loại giữ thứ tự cũ trong nhóm loại mới
    expect(shape(typed)).toEqual(['B1:A4', 'B2:B3', 'B3:C2', 'B4:C3']);
    expect(typed).toMatchObject({ count: 12, ratio: { A: 4, B: 3, C: 5 } });
    expect(shape(removeBody(typed, 1))).toEqual(['B1:A4', 'B2:C2', 'B3:C3']);
    const one = withCount(base(), 1);
    expect(removeBody(one, 0)).toBe(one);
  });

  it('khoảng tập riêng của body phải trong dải miễn phí; nháp cũ không có loại thì đổi sang body theo loại', () => {
    const d = withCount(base(), 6);
    const at = (range) => stepErrors({ ...d, bodies: d.bodies.map((b, i) => (i === 0 ? { ...b, range } : b)) }, GD, 'request').map((e) => e.code);
    expect(at(['E2', 'E5'])).toEqual([]);
    expect(at(['E10', 'E20'])).toEqual(['bodyEpsOutside']);
    expect(at(['E5', 'E2'])).toEqual(['rangeOrder']);
    expect(stepErrors({ ...d, ratio: { A: 3, B: 2, C: 1 } }, GD, 'request').map((e) => e.code)).toEqual(['bodyTypeSum']);
    const old = { ...d, bodies: [{ name: 'B1', min: 180, max: 210, outputs: 3 }, { name: 'B2', min: 375, max: 405, outputs: 3 }] };
    expect(shape(migrateBodies(old))).toEqual(['B1:A2', 'B2:B2', 'B3:C2']);
  });

  it('chỉ xuất hook: C dồn sang A, không body; quay lại đầy đủ lấy mặc định', () => {
    const h = withMode(base(), 'hooks');
    expect(h).toMatchObject({ mode: 'hooks', ratio: { A: 3, B: 1, C: 0 }, bodies: [] });
    expect(withCount(h, 5).ratio).toEqual({ A: 3, B: 2, C: 0 });
    const full = withMode(h, 'full');
    expect(full.ratio).toEqual({ A: 2, B: 1, C: 1 });
    expect(shape(full)).toEqual(['B1:A2', 'B2:B1', 'B3:C1']);
  });

  it('khóa bước sau khi dữ liệu sai, kèm mã lỗi', () => {
    const d = { ...base(), hookRange: null };
    expect(stepErrors(d, GD, 'episodes').map((e) => e.code)).toEqual(['hookRangeRequired']);
    expect(reachable(d, GD, 'episodes')).toBe(true);
    expect(reachable(d, GD, 'request')).toBe(false);
    expect(reachable(base(), GD, 'review')).toBe(true);
    const bad = { ...base(), bodies: base().bodies.map((b, i) => (i ? b : { ...b, min: 300, max: 200 })) };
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

describe('labelRuns', () => {
  const order = ['E1', 'E2', 'E2.1', 'E3', 'E4', 'E5', 'E6'];
  it('gộp tập liền thành đoạn, tập lẻ để riêng', () => {
    expect(labelRuns(order, ['E1', 'E2', 'E2.1', 'E3', 'E5'])).toBe('E1–E3, E5');
    expect(labelRuns(order, ['E6', 'E4'])).toBe('E4, E6');
    expect(labelRuns(order, [])).toBe('');
  });
});
