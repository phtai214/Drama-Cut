import { describe, expect, it } from 'vitest';
import { continueRows, latestDoneJob, overviewStats } from '../src/screens/library/overview-model.js';

const rows = [
  { key: 'gd', id: 'gd', state: 'ready', title: 'Mistaken for a Gold Digger', episodes: 35, analyzed: 6, warnings: 7, scannedAt: '2026-11-02T16:48:43Z' },
  { key: 'jem', id: 'jem', state: 'ready', title: "Jared's Estranged Mate", episodes: 40, analyzed: 0, warnings: 0, scannedAt: '2026-11-03T02:10:00Z' },
  { key: 'quota:BID', state: 'quota', title: 'Bound to the Italian Don', quota: 10 },
];
const now = new Date(2026, 10, 6, 15, 0);
const day = (d) => new Date(2026, 10, d, 10, 0).toISOString();

describe('dải tổng quan Thư viện', () => {
  it('đếm creative đã giao 7 ngày theo ngày, bỏ chỉ-xuất-hook và chưa giao', () => {
    const reportRows = [
      { delivered: true, date: day(6), title: 'Mistaken for a Gold Digger', seriesId: 'gd' },
      { delivered: true, date: day(4), title: 'Mistaken for a Gold Digger', seriesId: 'gd' },
      { delivered: true, hooksOnly: true, date: day(6), seriesId: 'gd' },
      { delivered: false, date: day(6), seriesId: 'gd' },
      { delivered: true, date: day(1), seriesId: 'jem' },
      { delivered: true, date: new Date(2026, 9, 30, 10).toISOString(), seriesId: 'x' },
    ];
    const s = overviewStats({ rows, reportRows, quotas: [{ title: 'Mistaken for a Gold Digger', target: 4, seriesId: 'gd' }], now });
    // Cửa sổ 31/10 → 06/11: 01/11 ở ô thứ 2, 30/10 nằm ngoài
    expect(s.delivered.days).toEqual([0, 1, 0, 0, 1, 0, 1]);
    expect(s.delivered.week).toBe(3);
    expect(s.delivered.quota).toMatchObject({ done: 2, target: 4, pct: 50 });
  });

  it('job đang chạy / cần xem, cảnh báo, tập đã phân tích', () => {
    const jobs = [{ status: 'running' }, { status: 'queued' }, { status: 'review' }, { status: 'done' }, { status: 'error' }];
    const s = overviewStats({ rows, jobs, now });
    expect(s.jobs).toEqual({ active: 2, review: 2 });
    expect(s.warnings).toEqual({ total: 7, films: 1 });
    expect(s.analyzed).toEqual({ done: 6, total: 75 });
  });
});

describe('Tiếp tục làm', () => {
  it('phim mở gần đây trước, rồi phim mới quét; bỏ hàng chỉ tiêu', () => {
    expect(continueRows(rows, [{ id: 'gd', at: day(5) }]).map((r) => r.key)).toEqual(['gd', 'jem']);
    expect(continueRows(rows, []).map((r) => r.key)).toEqual(['jem', 'gd']);
  });

  it('job dựng xong gần nhất của phim', () => {
    const jobs = [
      { jobId: 'a', seriesId: 'gd', status: 'done', createdAt: '2026-11-03' },
      { jobId: 'b', seriesId: 'gd', status: 'review', createdAt: '2026-11-04' },
      { jobId: 'c', seriesId: 'gd', status: 'running', createdAt: '2026-11-05' },
    ];
    expect(latestDoneJob(jobs, 'gd').jobId).toBe('b');
    expect(latestDoneJob(jobs, 'jem')).toBeNull();
  });
});

describe('dashboard Thư viện', async () => {
  const { activityItems } = await import('../src/screens/library/activity-model.js');
  const { quotaBars } = await import('../src/screens/library/dashboard-quota.js');
  const { formatAgo } = await import('../src/lib/format.js');

  it('feed: mới nhất trước, gộp job và batch giao của cùng batch, job xong mở Studio, lỗi mở Hàng đợi', () => {
    const items = activityItems({
      jobs: [
        { jobId: 'j2', show: 'JEM', batch: 'Batch02', title: "Jared's", status: 'done', createdAt: '2026-11-03T10:00Z', finishedAt: '2026-11-03T13:00Z' },
        { jobId: 'j3', show: 'GD', batch: 'Batch04', status: 'error', createdAt: '2026-11-05T10:00Z' },
      ],
      batches: [{ show: 'JEM', batch: 'Batch02', delivered: true, date: '2026-11-04T09:00Z' }, { show: 'GD', batch: 'Batch03', delivered: false, date: '2026-11-04T09:00Z' }],
      series: [{ id: 'gd', title: 'Gold Digger', scannedAt: '2026-11-02T16:00Z' }],
    });
    expect(items.map((i) => i.kind)).toEqual(['job-error', 'delivered', 'scanned']);
    expect(items[0].target).toEqual({ screen: 'queue', id: 'j3' });
    expect(items[2].target).toEqual({ screen: 'library', key: 'gd' });
  });

  it('thanh chỉ tiêu: thiếu nhiều nhất lên đầu, % chặn 100', () => {
    const bars = quotaBars([{ key: 'a', title: 'A', quota: 6, made: 8 }, { key: 'b', title: 'B', quota: 10, made: 0 }, { key: 'c', title: 'C', quota: null }]);
    expect(bars.map((b) => [b.key, b.pct])).toEqual([['b', 0], ['a', 100]]);
  });

  it('KPI so tuần trước', () => {
    const s = overviewStats({ rows: [], reportRows: [{ delivered: true, date: new Date(2026, 10, 2, 10).toISOString() }, { delivered: true, date: new Date(2026, 9, 28, 10).toISOString() }], now });
    expect(s.delivered.week).toBe(1);
    expect(s.delivered.prev).toBe(1);
  });

  it('thời gian tương đối theo ngôn ngữ, mốc tương lai coi như vừa xong', () => {
    const t0 = Date.parse('2026-11-06T12:00:00Z');
    expect(formatAgo('2026-11-06T10:00:00Z', 'en', t0)).toBe('2 hours ago');
    expect(formatAgo('2026-11-06T13:00:00Z', 'en', t0)).toBe('this minute');
    expect(formatAgo(null, 'vi', t0)).toBe('–');
  });
});
