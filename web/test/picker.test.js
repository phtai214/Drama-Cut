import { describe, expect, it } from 'vitest';
import { draftFromRequest, filterPicker, flagCounts, pickerRows, suggestBatch } from '../src/screens/wizard/picker-model.js';

const list = [
  { id: 'gd', title: 'Mistaken for a Gold Digger', code: 'GD', episodes: 35, warnings: 7, nextBatch: 4, scannedAt: '2026-11-02' },
  { id: 'jem', title: "Jared's Estranged Mate", code: 'JEM', episodes: 40, warnings: 0, nextBatch: 3, scannedAt: '2026-11-03' },
  { videoDir: '/x', missing: true },
];
const quotas = [{ title: 'Mistaken for a Gold Digger', target: 10, seriesId: 'gd' }, { title: "Jared's Estranged Mate", target: 6, seriesId: 'jem' }];
const reportRows = [...Array(8)].map(() => ({ delivered: true, seriesId: 'jem', title: "Jared's Estranged Mate" }));

describe('trang chọn phim', () => {
  const rows = pickerRows(list, { recent: [{ id: 'gd', at: '2026-11-05' }], quotas, reportRows, jobs: [{ jobId: 'j1', seriesId: 'jem', batch: 'Batch02', status: 'done', createdAt: '2026-11-03', mode: 'full' }] });

  it('bỏ folder mất, mở gần nhất trước, chỉ tiêu còn thiếu, batch kế tiếp, job gần nhất', () => {
    expect(rows.map((r) => r.id)).toEqual(['gd', 'jem']);
    expect(rows[0]).toMatchObject({ quota: 10, made: 0, left: 10, nextBatchName: 'Batch04', lastJob: null });
    expect(rows[1]).toMatchObject({ made: 8, left: 0, nextBatchName: 'Batch03', lastJob: { jobId: 'j1', batch: 'Batch02' } });
  });

  it('lọc nhanh có số đếm', () => {
    expect(flagCounts(rows)).toEqual({ short: 1, warn: 1, recent: 1 });
    expect(filterPicker(rows, { flag: 'short' }).map((r) => r.id)).toEqual(['gd']);
    expect(filterPicker(rows, { query: 'jared' }).map((r) => r.id)).toEqual(['jem']);
  });

  it('gợi ý batch: số video = chỉ tiêu còn thiếu (đã đủ thì theo chỉ tiêu), luật body', () => {
    expect(suggestBatch(rows[0])).toMatchObject({ count: 10, ratio: { A: 4, B: 3, C: 3 } });
    expect(suggestBatch(rows[0]).bodies.map((b) => `${b.name}:${b.type}${b.outputs}`)).toEqual(['B1:A4', 'B2:B3', 'B3:C3']);
    expect(suggestBatch(rows[1]).count).toBe(6);
    expect(suggestBatch({ quota: null, left: null }).bodies).toHaveLength(3);
  });

  it('dùng lại cài đặt job trước: giữ khoảng tập / tỉ lệ / sub, mở bước Chọn tập, không đụng đường xuất', () => {
    const base = { step: 'source', count: 4, outRoot: null, notes: '' };
    const d = draftFromRequest(base, { count: 6, bodyRange: ['E1', 'E9'], hookRange: ['E15', 'E26'], sub: { maxChars: 28 }, outRoot: '/x', seriesId: 'jem' });
    expect(d).toMatchObject({ step: 'episodes', count: 6, bodyRange: ['E1', 'E9'], hookRange: ['E15', 'E26'], sub: { maxChars: 28 }, outRoot: null });
    expect(d.seriesId).toBeUndefined();
  });
});
