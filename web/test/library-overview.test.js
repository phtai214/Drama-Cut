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
