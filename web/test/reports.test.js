// F11 Báo cáo (web, hàm thuần): lọc + số đếm bộ lọc, sắp xếp độ dài, cột Scenario để dán sheet, CSV, chỉ tiêu
// (chỉ đếm đã giao, không chỉ hook), batch theo phim, bảng xem trước đổi tên, dải scenario quét ngược, router tab.
import { describe, expect, it } from 'vitest';
import { facetCounts, filterRows, filmOptions, lenSec, rowState, scenarioColumn, sortRows, toCsv, weekOptions, CSV_COLUMNS } from '../src/screens/reports/creative-model.js';
import { guessSeries, idRange, summarize } from '../src/screens/reports/rename-model.js';
import { rolesFor, shownScenario, stripParts, trackWidth } from '../src/screens/reports/match-model.js';
import { quotaDone, seriesBatches } from '../src/state/reports.js';
import { parseHash, toHash } from '../src/router.js';

const base = { seriesId: 'gd', title: 'Mistaken for a Gold Digger', batch: 'Batch03', hook: '', cliff: '', bodyEps: '', delivered: true, hooksOnly: false };
const ROWS = [
  { ...base, id: '1', output: 'GD_V7_E9-11', type: 'A', scenario: 'Pay Off E8 + Time + E9', timelineLen: '3:39.54', week: '2026-W45', date: '2026-11-04T09:00:00Z' },
  { ...base, id: '2', output: 'GD_V11_E8-11', type: 'C', scenario: 'Hook AI + Time + E8', timelineLen: '6:12.00', week: '2026-W45', date: '2026-11-04T09:00:00Z', cliff: 'E11@76.2 "This voice."' },
  { ...base, id: '3', output: 'GD_V4_E3-7', type: 'A', scenario: 'Pay Off E3 + Time + E3', timelineLen: '6:58.00', week: '2026-W44', date: '2026-10-29T09:00:00Z', batch: 'Batch02' },
  { ...base, id: '4', seriesId: 'jem', title: "Jared's Estranged Mate", output: 'JEM_V1_E1-3', type: 'B', scenario: 'Pay Off E9 + Time + E1', timelineLen: '4:01.00', week: '2026-W45', date: '2026-11-03T09:00:00Z', delivered: false },
  { ...base, id: '5', seriesId: 'jem', title: "Jared's Estranged Mate", output: 'JEM_HookA1', type: 'A', scenario: 'Pay Off E9', timelineLen: '0:20.00', week: '2026-W45', date: '2026-11-03T09:00:00Z', hooksOnly: true },
];
const none = () => ({ q: '', films: new Set(), weeks: new Set(), types: new Set(), states: new Set() });

describe('tab Creative', () => {
  it('lọc chữ không dấu, phim, tuần, loại, trạng thái; số đếm mỗi bộ lọc bỏ qua chính nó', () => {
    expect(filterRows(ROWS, { ...none(), q: 'this VOICE' }).map((r) => r.id)).toEqual(['2']);
    expect(filterRows(ROWS, { ...none(), q: 'jared' }).map((r) => r.id)).toEqual(['4', '5']);
    const f = { ...none(), films: new Set(['gd']), types: new Set(['A']) };
    expect(filterRows(ROWS, f).map((r) => r.id)).toEqual(['1', '3']);
    const c = facetCounts(ROWS, f);
    expect(c.types).toEqual({ A: 2, C: 1 });
    expect(c.films).toEqual({ gd: 2, jem: 1 });
    expect(c.weeks).toEqual({ '2026-W45': 1, '2026-W44': 1 });
    expect(ROWS.map(rowState)).toEqual(['delivered', 'delivered', 'delivered', 'pending', 'hooks']);
  });
  it('tùy chọn phim theo tên, tuần mới trước kèm thứ Hai', () => {
    expect(filmOptions(ROWS).map((o) => o.value)).toEqual(['jem', 'gd']);
    const w = weekOptions(ROWS);
    expect(w.map((x) => [x.value, x.week])).toEqual([['2026-W45', 45], ['2026-W44', 44]]);
    expect([w[0].start.getDate(), w[0].start.getMonth() + 1]).toEqual([2, 11]);
  });
  it('sắp xếp theo độ dài timeline (giây) và output (số tự nhiên)', () => {
    expect(lenSec('6:58.00')).toBe(418);
    expect(sortRows(ROWS, { id: 'timelineLen', dir: 'desc' }).map((r) => r.id)).toEqual(['3', '2', '4', '1', '5']);
    expect(sortRows(ROWS.slice(0, 3), { id: 'output', dir: 'asc' }).map((r) => r.output)).toEqual(['GD_V4_E3-7', 'GD_V7_E9-11', 'GD_V11_E8-11']);
  });
  it('cột Scenario: mỗi dòng một ô theo thứ tự đang xem; CSV có BOM, CRLF, ô có nháy/phẩy', () => {
    expect(scenarioColumn(ROWS.slice(0, 2))).toBe('Pay Off E8 + Time + E9\nHook AI + Time + E8');
    const csv = toCsv([ROWS[1]], CSV_COLUMNS);
    expect(csv.startsWith('﻿film,output,type,scenario')).toBe(true);
    expect(csv).toContain('"E11@76.2 ""This voice."""');
    expect(csv).toContain(',04/11/2026\r\n');
  });
});

describe('chỉ tiêu + batch', () => {
  it('chỉ đếm đã giao, không chỉ hook; ghép theo seriesId hoặc tên bỏ dấu', () => {
    expect(quotaDone(ROWS, { seriesId: 'gd', title: 'x', target: 4 })).toBe(3);
    expect(quotaDone(ROWS, { title: "jared's estranged mate", target: 6 })).toBe(0);
    expect(quotaDone(null, { title: 'x' })).toBeNull();
  });
  it('batch đã giao gần nhất của phim', () => {
    const batches = [
      { seriesId: 'gd', batch: 'Batch02', date: '2026-10-29', delivered: true, hooksOnly: false },
      { seriesId: 'gd', batch: 'Batch03', date: '2026-11-04', delivered: true, hooksOnly: false },
      { seriesId: 'gd', batch: 'Hooks01', date: '2026-11-05', delivered: true, hooksOnly: true },
    ];
    expect(seriesBatches(batches, 'gd')).toMatchObject({ count: 2, latest: { batch: 'Batch03' } });
    expect(seriesBatches([], 'gd')).toEqual({ count: 0, latest: null });
  });
});

describe('đặt tên + quét ngược', () => {
  it('tóm tắt xem trước, khoảng ID, đoán phim theo folder', () => {
    const s = summarize([{ status: 'ok', id: 90041 }, { status: 'ok', id: 90042 }, { status: 'named' }, { status: 'conflict' }]);
    expect(s).toEqual({ counts: { ok: 2, conflict: 1, error: 0, named: 1 }, first: 90041, last: 90042 });
    expect(idRange(1, 1)).toBe('1');
    expect(idRange(90041, 90046)).toBe('90041–90046');
    const list = [{ id: 'mgd', videoDir: '/Users/t/Downloads/4. GD/Video(영상)' }, { id: 'jem', videoDir: '/Users/t/Downloads/6. JEM/video' }];
    expect(guessSeries(list, '/Users/t/Downloads/4. GD/Output_v2')).toBe('mgd');
    expect(guessSeries(list, '/Users/t/Desktop/x')).toBeNull();
  });
  it('dải scenario: phần trăm theo thời lượng, cùng thang giữa các video, màu tập theo số tập', () => {
    const v = { dur: 200, segments: [{ role: 'ai-hook', label: null, t0: 0, t1: 10 }, { role: 'body', label: 'E3', t0: 10, t1: 195 }, { role: 'end-card', label: null, t0: 195, t1: 200 }] };
    const parts = stripParts(v);
    expect(parts.map((p) => [p.left, p.width, p.tone])).toEqual([[0, 5, null], [5, 92.5, 2], [97.5, 2.5, null]]);
    expect(trackWidth(v, 400)).toBe(50);
    expect(rolesFor({ label: null })).toEqual(['ai-hook', 'end-card', 'unknown']);
    expect(shownScenario({ scenario: 'Hook AI + Time + E3', scenarioManual: 'Hook AI + E3' })).toBe('Hook AI + E3');
  });
  it('router: #/reports/<tab>', () => {
    expect(parseHash('#/reports/rename')).toEqual({ name: 'reports', params: { id: 'rename' } });
    expect(parseHash('#/reports')).toEqual({ name: 'reports', params: {} });
    expect(toHash('reports', { id: 'stats' })).toBe('#/reports/stats');
  });
});
