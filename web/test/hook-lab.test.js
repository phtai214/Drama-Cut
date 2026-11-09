// @vitest-environment jsdom
// Hook Lab (web, F10 + F16): lọc + số đếm, nhóm phim › batch, ảnh hàng, khoảng chọn lại frame, sửa lạc quan (lỗi thì
// trả lại), logic Xưởng hook AI (chặng khóa, ảnh ref mặc định, tiến độ). Dữ liệu: hooks.json thật JEM Batch02 + GD Batch03.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardThumbs, facetCounts, filterHooks, flatKeys, groupHooks, heat, hookKey, matchesQuery, refWindow, seriesOptions, snapFrame, sourceLen } from '../src/screens/hook-lab/hook-model.js';
import { defaultImageInputs, jobStatuses, nextStage, runPhase, stageLock, assetsOf, lastQuote, clock } from '../src/screens/hook-lab/studio/studio-model.js';
import { richText } from '../src/screens/hook-lab/studio/stage-options.js';
import { matchModel } from '../src/screens/hook-lab/studio/model-picker.js';
import { modelsOf } from '../../server/src/services/hookgen/catalog.js';
import { createHookData } from '../src/screens/hook-lab/hook-data.js';

const read = (f) => JSON.parse(fs.readFileSync(`fixtures/hooks/${f}`, 'utf8'));
const JOBS = [
  { jobId: 'gd', seriesId: 'gd', title: 'Mistaken for a Gold Digger', createdAt: '2026-11-03T02:10:00.000Z' },
  { jobId: 'jem', seriesId: 'jem-2', title: "Jared's Estranged Mate", createdAt: '2026-11-03T06:28:58.128Z' },
];
const HOOKS = [
  ...read('gd_b03.json').map((hk) => ({ ...hk, jobId: 'gd', status: hk.status ?? 'idea', refs: hk.refs ?? [] })),
  ...read('jem_b02.json').map((hk) => ({ ...hk, jobId: 'jem', status: hk.status ?? 'idea', refs: hk.refs ?? [] })),
];

describe('lọc', () => {
  it('tìm không dấu trong tên creative, tiêu đề, lý do', () => {
    expect(matchesQuery(HOOKS[1], 'phong y te')).toBe(true);
    expect(matchesQuery(HOOKS[1], 'GD_V11')).toBe(true);
    expect(filterHooks(HOOKS, JOBS, { q: 'mat na bac' }).map((hk) => hk.hookId)).toEqual(['b1', 'c1']);
    expect(filterHooks(HOOKS, JOBS, { q: '  ' })).toHaveLength(8);
  });

  it('phim / loại / mức độ kết hợp; số đếm của mỗi bộ lọc bỏ qua chính nó', () => {
    const filters = { series: new Set(['jem-2']), types: new Set(['C']), tags: new Set() };
    expect(filterHooks(HOOKS, JOBS, filters).map(hookKey)).toEqual(['jem/c1', 'jem/c2']);
    const counts = facetCounts(HOOKS, JOBS, filters);
    expect(counts.types).toEqual({ A: 2, B: 2, C: 2 });
    expect(counts.series).toEqual({ gd: 1, 'jem-2': 2 });
    expect(counts.tags).toEqual({ hot: 1, 'very hot': 1 });
  });

  it('bộ lọc Phim: mỗi phim một mục', () => {
    expect(seriesOptions([...JOBS, { jobId: 'gd2', seriesId: 'gd', title: 'Mistaken for a Gold Digger' }])).toEqual([
      { value: 'gd', label: 'Mistaken for a Gold Digger' }, { value: 'jem-2', label: "Jared's Estranged Mate" },
    ]);
  });
});

describe('danh sách phim › batch (F16)', () => {
  it('job mới nhất trước, mỗi phim một nhóm, trong batch giữ thứ tự hooks.json; ↑↓ đi theo thứ tự đó', () => {
    const groups = groupHooks(HOOKS, JOBS);
    expect(groups.map((g) => g.title)).toEqual(["Jared's Estranged Mate", 'Mistaken for a Gold Digger']);
    expect(groups[0].batches[0].hooks.map((hk) => hk.hookId)).toEqual(['a1', 'b1', 'c1', 'a2', 'b2', 'c2']);
    expect(flatKeys(groups)).toEqual(['jem/a1', 'jem/b1', 'jem/c1', 'jem/a2', 'jem/b2', 'jem/c2', 'gd/a1', 'gd/c1']);
    expect(groupHooks([], JOBS)).toEqual([]);
  });

  it('ảnh thẻ: C tối đa 4 ref + phần dư, A/B frame giữa đoạn nguồn; độ nóng, độ dài đoạn', () => {
    const c1 = HOOKS.find((hk) => hk.jobId === 'jem' && hk.hookId === 'c1');
    expect(cardThumbs(c1)).toMatchObject({ more: 2 });
    expect(cardThumbs(c1).thumbs).toHaveLength(4);
    const a1 = HOOKS.find((hk) => hk.jobId === 'jem' && hk.hookId === 'a1');
    expect(cardThumbs(a1).thumbs[0]).toMatchObject({ ep: 'E9' });
    expect(cardThumbs(a1).thumbs[0].t).toBeCloseTo(93.355, 3);
    expect(sourceLen(a1)).toBeCloseTo(27.01, 2);
    expect([heat('romance'), heat('hot'), heat('very hot'), heat(undefined)]).toEqual([1, 2, 3, 0]);
  });
});

describe('chọn lại frame', () => {
  it('±3s quanh thời điểm Claude chọn (t0 khi đã chọn lại), không âm, không quá tập', () => {
    expect(refWindow({ t: 64 })).toMatchObject({ base: 64, min: 61, max: 67 });
    expect(refWindow({ t: 65.5, t0: 64 })).toMatchObject({ base: 64, min: 61, max: 67 });
    expect(refWindow({ t: 2 })).toMatchObject({ min: 0, max: 5 });
    expect(refWindow({ t: 152 }, 24, 153.5)).toMatchObject({ max: 153.5 });
    expect(snapFrame(64.51, 24)).toBeCloseTo(64.5, 6);
  });
});

describe('hook-data', () => {
  function fakeApi(fail = false) {
    const calls = [];
    const api = async (path, opts = {}) => {
      calls.push([opts.method ?? 'GET', path, opts.body]);
      if (opts.method === 'PUT' && fail) throw Object.assign(new Error('x'), { code: 'JOB_STATE' });
      if (opts.method === 'PUT') return { hook: { ...HOOKS[0], ...opts.body } };
      return { jobs: JOBS, hooks: HOOKS };
    };
    return { api, calls };
  }

  it('sửa: đổi ngay trên màn, gửi PUT đúng hook', async () => {
    const { api, calls } = fakeApi();
    const data = createHookData({ api });
    await data.load();
    const p = data.patch('gd/a1', { status: 'gen' });
    expect(data.find('gd/a1').status).toBe('gen');
    await p;
    expect(calls.at(-1)).toEqual(['PUT', '/hooks/gd/a1', { status: 'gen' }]);
    expect(data.find('gd/a1').status).toBe('gen');
  });

  it('server từ chối: trả lại giá trị cũ rồi ném lỗi', async () => {
    const { api } = fakeApi(true);
    const data = createHookData({ api });
    await data.load();
    await expect(data.patch('gd/a1', { status: 'done' })).rejects.toMatchObject({ code: 'JOB_STATE' });
    expect(data.find('gd/a1').status).toBe('idea');
  });
});

describe('Xưởng hook AI (F16)', () => {
  const session = (patch = {}) => ({ prompts: { image: 'p', video: '' }, picks: { image: null, video: null }, runs: [], ...patch });
  const cast = [
    { who: 'Jared (mặt nạ bạc)', shots: [{ kind: 'full', file: 'J_full.png' }, { kind: 'outfit', file: 'J_outfit.png' }, { kind: 'face', file: 'J_face.png' }] },
    { who: 'Jared (cận mặt)', shots: [{ kind: 'full', file: 'J2_full.png' }, { kind: 'face', file: 'J2_face.png' }] },
    { who: 'Brandon (sơ mi đen)', shots: [{ kind: 'full', file: 'B_full.png' }, { kind: 'face', file: 'B_face.png' }] },
    { who: 'location: trăng máu', place: true, shots: [{ kind: 'full', file: 'L_full.png' }] },
  ];

  it('chặng khóa có lý do: Ảnh cần prompt, Video cần ảnh khởi đầu, Xuất cần ít nhất một kết quả', () => {
    expect(stageLock('options', session())).toBeNull();
    expect(stageLock('image', session({ prompts: { image: '  ', video: '' } }))).toBe('noPrompt');
    expect(stageLock('video', session())).toBe('noStartImage');
    expect(stageLock('video', session({ picks: { image: 'a.png', video: null } }))).toBeNull();
    expect(stageLock('export', session())).toBe('nothingToExport');
    expect(stageLock('image', null)).toBe('loading');
    expect([nextStage('idea'), nextStage('export')]).toEqual(['options', null]);
  });

  it('ảnh ref mặc định (= @Image1…): mặt từng người (gộp "Jared (…)"), rồi bối cảnh, rồi toàn thân; tối đa 4', () => {
    expect(defaultImageInputs(cast)).toEqual(['cast:J_face.png', 'cast:B_face.png', 'cast:L_full.png', 'cast:J_full.png']);
    expect(defaultImageInputs([])).toEqual([]);
  });

  it('tiến độ lượt gen: pha theo trạng thái + bước, trạng thái job mới nhất, kết quả bỏ lượt báo giá', () => {
    const run = (status, codes = [], extra = {}) => ({ kind: 'image', status, steps: codes.map((code) => ({ code })), assets: [], ...extra });
    expect(runPhase(run('uploading'))).toBe(0);
    expect(runPhase(run('generating', ['start', 'call.generate_image']))).toBe(1);
    expect(runPhase(run('generating', ['call.jobs_wait']))).toBe(2);
    expect(runPhase(run('downloading'))).toBe(3);
    expect(runPhase(run('done'))).toBe(4);
    expect(jobStatuses({ steps: [{ code: 'x', jobs: [{ jobId: 'a', status: 'queued' }] }, { code: 'y', jobs: [{ jobId: 'a', status: 'in_progress' }] }] })).toEqual([{ jobId: 'a', status: 'in_progress' }]);
    const s = session({ runs: [run('quoted', [], { id: 'q', cost: 2 }), run('done', [], { id: 'r1', assets: [{ file: 'a.png' }] })] });
    expect(assetsOf(s, 'image')).toEqual([{ file: 'a.png', runId: 'r1' }]);
    expect(lastQuote(s, 'image').cost).toBe(2);
    expect(clock(75)).toBe('1:15');
  });

  it('tìm model theo từng từ: "kling 3" ra các bản Kling 3, "grok 2" ra Grok Image 2.0', () => {
    const names = (q, kind = 'video') => modelsOf(kind).filter((m) => matchModel(m, q)).map((m) => m.name);
    expect(names('kling 3')).toContain('Kling v3.0');
    expect(names('kling 3')).not.toContain('Kling 4.0');
    expect(names('grok 2', 'image')).toEqual(['Grok Image 2.0']);
    expect(names('bytedance', 'video').length).toBeGreaterThan(2);
  });
  it('chữ Claude: **đậm** thành <strong>, không dùng HTML thô', () => {
    const parts = richText('1. **Ban công bão:** <b>x</b>');
    expect(parts[0]).toBe('1. ');
    expect(parts[1].tagName).toBe('STRONG');
    expect(parts[2]).toBe(' <b>x</b>');
  });
});
