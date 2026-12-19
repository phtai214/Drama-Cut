import { describe, it, expect } from 'vitest';
import { createAutoExport } from '../src/services/auto-export.js';

function deps({ fail = null } = {}) {
  const calls = { run: [], set: [], sse: [] };
  const exporter = {
    run: async (jobId, body) => {
      calls.run.push([jobId, body]);
      if (fail) throw Object.assign(new Error('x'), { code: fail });
      return { dir: '/out/GD_Batch01', at: '2026-12-14T00:00:00.000Z', files: ['B1/B1.xml', 'B1/B1.srt', 'report.md'] };
    },
  };
  const queue = { setExported: async (id, v) => calls.set.push([id, v]) };
  const hub = { broadcast: (type, p) => calls.sse.push([type, p]) };
  return { calls, auto: createAutoExport({ exporter, queue, hub }) };
}

describe('autoExport (job xong tự xuất ra folder output)', () => {
  it('job done: xuất folder mới (không ghi đè), ghi state.exported, báo SSE', async () => {
    const { calls, auto } = deps();
    await auto({ jobId: 'j1', status: 'done' });
    expect(calls.run).toEqual([['j1', { newFolder: true }]]);
    expect(calls.set).toEqual([['j1', { dir: '/out/GD_Batch01', at: '2026-12-14T00:00:00.000Z', auto: true }]]);
    expect(calls.sse).toEqual([['job-exported', { jobId: 'j1', dir: '/out/GD_Batch01', formats: 'XML + SRT' }]]);
  });

  it('bỏ qua job review/lỗi và job đã xuất', async () => {
    const { calls, auto } = deps();
    await auto({ jobId: 'j1', status: 'review' });
    await auto({ jobId: 'j2', status: 'error' });
    await auto({ jobId: 'j3', status: 'done', exported: { dir: '/x' } });
    expect(calls.run).toEqual([]);
  });

  it('xuất lỗi: ghi lý do để Hàng đợi nhắc bấm Xuất tay, không ném lỗi', async () => {
    const { calls, auto } = deps({ fail: 'SUBS_MISSING' });
    await auto({ jobId: 'j1', status: 'done' });
    expect(calls.set[0][1]).toMatchObject({ dir: null, error: 'SUBS_MISSING', auto: true });
    expect(calls.sse[0]).toEqual(['job-exported', { jobId: 'j1', dir: null, error: 'SUBS_MISSING' }]);
  });
});
