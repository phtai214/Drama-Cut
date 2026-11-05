// F10 Hook Lab (web): lọc + số đếm, chia cột Kanban, chuyển cột bằng phím, ảnh thẻ, khoảng chọn lại frame,
// sửa lạc quan (lỗi thì trả lại). Dữ liệu: hooks.json thật của JEM Batch02 + GD Batch03.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardThumbs, columns, facetCounts, filterHooks, heat, hookKey, matchesQuery, neighborColumn, refWindow, seriesOptions, snapFrame, sourceLen } from '../src/screens/hook-lab/hook-model.js';
import { createHookData } from '../src/screens/hook-lab/hook-data.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../fixtures/hooks/${f}`, import.meta.url), 'utf8'));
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

describe('Kanban', () => {
  it('cột theo status, job mới nhất trước, trong job giữ thứ tự hooks.json', () => {
    const cols = columns(HOOKS.map((hk) => (hk.hookId === 'b1' ? { ...hk, status: 'done' } : hk)), JOBS);
    expect(cols.idea.map(hookKey)).toEqual(['jem/a1', 'jem/c1', 'jem/a2', 'jem/b2', 'jem/c2', 'gd/a1', 'gd/c1']);
    expect(cols.gen).toEqual([]);
    expect(cols.done.map(hookKey)).toEqual(['jem/b1']);
  });

  it('⌥←/→: cột bên cạnh, ngoài biên null', () => {
    expect(neighborColumn('idea', 1)).toBe('gen');
    expect(neighborColumn('done', -1)).toBe('gen');
    expect(neighborColumn('idea', -1)).toBeNull();
    expect(neighborColumn('done', 1)).toBeNull();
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

describe('đổi thứ tự thẻ trong cột (F12)', async () => {
  const { reorder, columns } = await import('../src/screens/hook-lab/hook-model.js');
  const hk = (id, extra = {}) => ({ jobId: 'j1', hookId: id, status: 'idea', ...extra });

  it('kéo thẻ c lên đầu: đánh số lại, chỉ trả thẻ đổi số', () => {
    const col = [hk('a', { order: 10 }), hk('b', { order: 20 }), hk('c', { order: 30 })];
    expect(reorder(col, 'j1/c', 0)).toEqual([{ key: 'j1/c', order: 10 }, { key: 'j1/a', order: 20 }, { key: 'j1/b', order: 30 }]);
    expect(reorder(col, 'j1/a', 0)).toEqual([]);
  });

  it('thẻ từ cột khác chèn vào giữa', () => {
    const col = [hk('a', { order: 10 }), hk('b', { order: 20 })];
    expect(reorder(col, 'j1/x', 1)).toEqual([{ key: 'j1/x', order: 20 }, { key: 'j1/b', order: 30 }]);
  });

  it('cột xếp theo order trước, thẻ chưa sắp giữ thứ tự mặc định phía sau', () => {
    const hooks = [hk('a'), hk('b', { order: 20 }), hk('c', { order: 10 }), hk('d')];
    expect(columns(hooks, [{ jobId: 'j1', createdAt: '2026-11-05' }]).idea.map((x) => x.hookId)).toEqual(['c', 'b', 'a', 'd']);
  });
});

describe('đổi thứ tự khi đang lọc (F12, sau review)', async () => {
  const { fullIndex, reorder } = await import('../src/screens/hook-lab/hook-model.js');
  const hk = (id, order) => ({ jobId: 'j1', hookId: id, status: 'idea', order });
  const full = [hk('a', 10), hk('h1', 20), hk('b', 30), hk('h2', 40), hk('c', 50)];
  const visible = [full[0], full[2], full[4]]; // h1, h2 đang ẩn vì bộ lọc

  it('thả c giữa a và b (vị trí 1 trong cột đang hiện) → ngay sau a trong cột đầy đủ, thẻ ẩn không trùng số', () => {
    const at = fullIndex(full, visible, 'j1/c', 1);
    expect(at).toBe(1);
    const changes = new Map(reorder(full, 'j1/c', at).map((x) => [x.key, x.order]));
    const order = (id) => changes.get(`j1/${id}`) ?? full.find((x) => x.hookId === id).order;
    const sorted = ['a', 'h1', 'b', 'h2', 'c'].sort((p, q) => order(p) - order(q));
    expect(sorted).toEqual(['a', 'c', 'h1', 'b', 'h2']);
    expect(new Set(sorted.map(order)).size).toBe(5);
  });

  it('thả lên đầu cột đang hiện → trước thẻ hiện đầu tiên; cột hiện trống → cuối', () => {
    expect(fullIndex(full, visible, 'j1/c', 0)).toBe(0);
    expect(fullIndex(full, [], 'j1/x', 0)).toBe(5);
  });
});
