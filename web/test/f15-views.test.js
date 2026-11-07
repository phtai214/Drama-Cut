// F15: hàm thuần của Hàng đợi trực quan + tóm tắt Báo cáo
import { describe, it, expect } from 'vitest';
import { stageStats, tileStatus, filterLogKind, currentActivity, formatSeconds, elapsedMs } from '../src/screens/queue/queue-model.js';
import { summarize, typeOf, clockLen } from '../src/screens/reports/creative-model.js';

const st = (status, pct = 0) => ({ status, pct });
const ep = (label, m, f, s, c, view = true) => ({ label, view, steps: { measure: st(...m), frame: st(...f), speech: st(...s), claude: st(...c) } });

describe('Hàng đợi', () => {
  const state = {
    status: 'running', claude: st('pending'),
    episodes: [ep('E1', ['done'], ['done'], ['done'], ['pending']), ep('E2', ['done'], ['running', 0.5], ['done'], ['pending']), ep('E3', ['na'], ['na'], ['done'], ['pending'], false)],
  };
  it('chặng: đếm theo tập có bước (bỏ na), % gồm phần đang chạy', () => {
    const [measure, frame, speech, claude] = stageStats(state);
    expect(measure).toMatchObject({ total: 2, done: 2, status: 'done' });
    expect(frame).toMatchObject({ total: 2, done: 1, running: 1, status: 'running', pct: 0.75 });
    expect(speech).toMatchObject({ total: 3, done: 3, status: 'done' });
    expect(claude).toMatchObject({ status: 'pending', total: 1 });
  });
  it('ô tập + việc đang làm', () => {
    expect(state.episodes.map(tileStatus)).toEqual(['partial', 'running', 'partial']);
    expect(currentActivity(state)).toEqual({ ep: 'E2', step: 'frame', pct: 0.5 });
    expect(currentActivity({ ...state, claude: st('running'), episodes: [ep('E1', ['done'], ['done'], ['done'], ['running'])] })).toEqual({ claude: true, ep: 'E1' });
  });
  it('lọc log nhanh, giờ phút giây, thời gian chạy', () => {
    const logs = [{ code: 'error' }, { code: 'claude-read', step: 'claude' }, { code: 'finished', note: 'review' }, { code: 'start' }];
    expect(filterLogKind(logs, 'error')).toHaveLength(2);
    expect(filterLogKind(logs, 'claude')).toHaveLength(1);
    expect(filterLogKind(logs, 'all')).toHaveLength(4);
    expect(formatSeconds(3725)).toBe('1h02m');
    expect(elapsedMs({ status: 'done', startedAt: '2026-11-07T10:00:00Z', finishedAt: '2026-11-07T10:02:00Z' })).toBe(120000);
  });
});

describe('Báo cáo', () => {
  it('loại của dòng chỉ hook lấy từ tên; tóm tắt', () => {
    expect(typeOf({ output: 'JEM_HookB1_E36_Suoi_nong' })).toBe('B');
    expect(typeOf({ type: 'C', output: 'x' })).toBe('C');
    const rows = [
      { type: 'A', output: 'a', delivered: true, timelineLen: '3:00.00', batch: 'Batch01', seriesId: 's' },
      { output: 'JEM_HookA2_E3_x', hooksOnly: true, timelineLen: '0:30.00', batch: 'Hooks01', seriesId: 's' },
    ];
    expect(summarize(rows)).toMatchObject({ total: 2, types: { A: 2, B: 0, C: 0 }, states: { delivered: 1, pending: 0, hooks: 1 }, seconds: 210, films: 1, batches: 2 });
    expect(clockLen(4312.5)).toBe('1:11:53');
  });
});
