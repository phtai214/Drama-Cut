import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { libraryRows, filterRows, sortRows, facetCounts } from '../src/screens/library/library-model.js';
import { attentionItems, attentionCounts } from '../src/screens/library/attention.js';
import { formatDuration, formatFps, cacheUrl } from '../src/lib/format.js';
import { fpsRuns, majorityFps } from '../src/components/ui/episode-ruler.js';

// Dữ liệu quét thật của Gold Digger (fixtures/gd/series.json), 2_B đánh dấu nhánh phụ
const GD = JSON.parse(fs.readFileSync('fixtures/gd/series.json', 'utf8'));
const GD_ROW = { id: 'gd', title: GD.title, code: 'GD', kind: 'original', videoDir: GD.videoDir, episodes: 35, analyzed: 0, totalDur: 2995.252, warnings: 7, scannedAt: '2026-11-02T16:48:43.881Z' };
const QUOTAS = [
  { title: 'Mistaken for a Gold Digger', target: 4 },
  { title: "Jared's Estranged Mate", target: 6 },
  { title: 'Bound to the Italian Don', target: 10 },
];

describe('libraryRows', () => {
  it('ghép chỉ tiêu theo tên (không phân biệt hoa thường, dấu câu), chỉ tiêu còn lại thành hàng chưa quét', () => {
    const rows = libraryRows([GD_ROW], [{ title: 'MISTAKEN for a gold-digger', target: 4 }, QUOTAS[1]]);
    expect(rows.map((r) => [r.key, r.state, r.quota])).toEqual([['gd', 'ready', 4], ["quota:Jared's Estranged Mate", 'quota', 6]]);
  });

  it('seriesId thắng tên; folder đang mất lấy tên từ đường dẫn', () => {
    const rows = libraryRows([{ ...GD_ROW, title: 'Tên khác' }, { videoDir: '/Volumes/Ổ rời/Jared/video', missing: true }], [{ title: 'GD batch', target: 4, seriesId: 'gd' }]);
    expect(rows[0].quota).toBe(4);
    expect(rows[1]).toMatchObject({ state: 'missing', title: 'Jared / video', key: '/Volumes/Ổ rời/Jared/video' });
  });
});

describe('lọc + sắp xếp + đếm', () => {
  const rows = libraryRows([GD_ROW], QUOTAS);

  it('đếm cho bộ lọc', () => {
    expect(facetCounts(rows)).toEqual({ kinds: { original: 1, supplied: 0 }, flags: { needsQuota: 3, warnings: 1, unscanned: 2 } });
  });

  it('tìm theo tên hoặc mã, lọc loại và trạng thái (AND)', () => {
    expect(filterRows(rows, { query: 'gd' }).map((r) => r.key)).toEqual(['gd']);
    expect(filterRows(rows, { query: 'italian' })).toHaveLength(1);
    expect(filterRows(rows, { kinds: new Set(['supplied']) })).toHaveLength(0);
    expect(filterRows(rows, { flags: new Set(['needsQuota', 'unscanned']) })).toHaveLength(2);
  });

  it('mặc định: phim đã quét trước, chỉ tiêu sau; theo cột tăng/giảm', () => {
    expect(sortRows(rows)[0].key).toBe('gd');
    expect(sortRows(rows, { id: 'title', dir: 'asc' })[0].title).toBe('Bound to the Italian Don');
    expect(sortRows(rows, { id: 'quota', dir: 'desc' })[0].quota).toBe(10);
  });
});

describe('attentionItems (Gold Digger thật)', () => {
  it('fps lệch E1–E5 gộp một dòng, tên SRT lệch từng tập, nhánh phụ ở cuối', () => {
    const items = attentionItems(GD);
    expect(items.map((i) => [i.key, i.vars.from ?? i.vars.label])).toEqual([
      ['series.attn.fpsRange', 'E1'],
      ['series.attn.name-mismatch', 'E2.1'],
      ['series.attn.name-mismatch', 'E2.2'],
      ['series.attn.branch', 'E2.2'],
    ]);
    expect(items[0].vars).toMatchObject({ from: 'E1', to: 'E5', fps: '23.976', seq: '24' });
    expect(attentionCounts(items)).toEqual({ fps: 1, 'name-mismatch': 2, branch: 1 });
  });

  it('clip realtime (50 fps) có dòng riêng: không Interpret', () => {
    const series = structuredClone(GD);
    const e9 = series.episodes.find((e) => e.label === 'E9');
    Object.assign(e9, { fps: [50, 1], realtime: true, warn: ['fps-realtime'] });
    const fps = attentionItems(series).filter((i) => i.kind === 'fps');
    expect(fps.map((i) => [i.key, i.vars.from])).toEqual([['series.attn.fpsRange', 'E1'], ['series.attn.fpsRealtimeOne', 'E9']]);
  });
});

describe('format', () => {
  it('thời lượng, fps, URL ảnh cache', () => {
    expect(formatDuration(87.379)).toBe('1:27.38');
    expect(formatDuration(2995.252)).toBe('49:55.25');
    expect(formatDuration(3723)).toBe('1:02:03');
    expect(formatDuration(null)).toBe('–');
    expect(formatFps([24000, 1001])).toBe('23.976');
    expect(formatFps([24, 1])).toBe('24');
    expect(formatFps([30000, 1001])).toBe('29.97');
    expect(cacheUrl('/a/Video(영상)', 'thumbs/2_A.jpg')).toBe(`/api/media?path=${encodeURIComponent('/a/Video(영상)/.dramacut/thumbs/2_A.jpg')}`);
    expect(cacheUrl('/a', null)).toBeNull();
  });

  it('thước: đoạn lệch fps so với số đông (E1–E5 23.976 khi số đông 24)', () => {
    const total = GD.episodes.reduce((s, e) => s + e.dur, 0);
    expect(majorityFps(GD.episodes)).toEqual([24, 1]);
    const runs = fpsRuns(GD.episodes, total);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ from: 'E1', to: 'E5', fps: [24000, 1001], at: 0, label: true });
    expect(runs[0].width).toBeCloseTo(GD.episodes.slice(0, 7).reduce((s, e) => s + e.dur, 0) / total, 6);
  });

  it('thước: hai đoạn lệch gần nhau chỉ giữ một nhãn (Jared: E9 50 fps)', () => {
    const ep = (label, fps, dur = 60) => ({ label, fps, dur });
    const eps = [ep('E1', [24, 1]), ep('E2', [24, 1]), ep('E3', [50, 1]), ep('E4', [24, 1]), ep('E5', [25, 1]), ...Array.from({ length: 15 }, (_, i) => ep(`E${i + 6}`, [24, 1]))];
    const runs = fpsRuns(eps, 20 * 60);
    expect(runs.map((r) => [r.from, r.label])).toEqual([['E3', true], ['E5', false]]);
  });
});

describe('relinkQuotas (F12)', async () => {
  const { relinkQuotas } = await import('../src/screens/library/quota-model.js');
  const LIST = [{ id: 'jem-2', title: "Jared's Estranged Mate" }, { id: 'mgd', title: 'Mistaken for a Gold Digger' }];

  it('id cũ không còn trong Thư viện → gắn id mới theo tên (không dấu, không hoa thường)', () => {
    const out = relinkQuotas([{ title: "jared's estranged mate", target: 6, seriesId: 'jem' }, { title: 'Mistaken for a Gold Digger', target: 4, seriesId: 'mgd' }], LIST);
    expect(out).toEqual([{ title: "jared's estranged mate", target: 6, seriesId: 'jem-2' }, { title: 'Mistaken for a Gold Digger', target: 4, seriesId: 'mgd' }]);
  });

  it('chưa gắn id thì gắn; không khớp tên hoặc đã đúng → null (không ghi settings)', () => {
    expect(relinkQuotas([{ title: 'Mistaken for a Gold Digger', target: 4 }], LIST)).toEqual([{ title: 'Mistaken for a Gold Digger', target: 4, seriesId: 'mgd' }]);
    expect(relinkQuotas([{ title: 'Bound to the Italian Don', target: 10 }], LIST)).toBeNull();
    expect(relinkQuotas([{ title: 'Mistaken for a Gold Digger', target: 4, seriesId: 'mgd' }], LIST)).toBeNull();
  });
});
