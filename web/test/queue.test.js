// F06: hàm thuần của màn Hàng đợi + chấm trạng thái top bar, trên state thật của Gold Digger Batch01 (E1–E4 + E20–E21).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { jobProgress, jobActions, etaLabel, episodeSeconds, formatSeconds, errorCount, filterLogs, runningEpisode } from '../src/screens/queue/queue-model.js';
import { jobDot } from '../src/state/jobs.js';

const STATE = JSON.parse(fs.readFileSync('fixtures/gd/queue/state.json', 'utf8'));
const LOGS = JSON.parse(fs.readFileSync('fixtures/gd/queue/logs.json', 'utf8'));
const clone = () => structuredClone(STATE);

describe('tiến độ', () => {
  it('job xong: đủ bước, 8 tập xem ảnh × 2 + 35 tập đọc chữ', () => {
    expect(jobProgress(STATE)).toEqual({ done: 51, total: 51, ratio: 1 });
    expect(errorCount(STATE)).toBe(0);
  });

  it('bước đang chạy tính phần %; lỗi tính là đã qua', () => {
    const s = clone();
    const e3 = s.episodes.find((e) => e.label === 'E3');
    Object.assign(e3.steps.measure, { status: 'running', pct: 0.5 });
    Object.assign(e3.steps.frame, { status: 'pending' });
    Object.assign(s.episodes.find((e) => e.label === 'E4').steps.frame, { status: 'error', error: 'ffmpeg thoát mã 1' });
    const p = jobProgress(s);
    expect(p.done).toBe(49);
    expect(p.ratio).toBeCloseTo(49.5 / 51, 5);
    expect(errorCount(s)).toBe(1);
    expect(runningEpisode(s)).toBe('E3');
  });
});

describe('nút + ETA', () => {
  it.each([
    ['running', ['pause', 'cancel']], ['queued', ['pause', 'cancel']], ['paused', ['resume', 'cancel']],
    ['error', ['retry']], ['canceled', ['retry']], ['analyzed', []],
  ])('%s → %j', (status, actions) => {
    expect(jobActions({ status })).toEqual(actions);
  });

  it('ETA chỉ khi đang chạy, làm tròn phút', () => {
    expect(etaLabel({ status: 'running', eta: 250 })).toEqual({ key: 'queue.eta', vars: { n: 4 } });
    expect(etaLabel({ status: 'running', eta: 30 })).toEqual({ key: 'queue.etaSoon' });
    expect(etaLabel({ status: 'analyzed', eta: 0 })).toBeNull();
  });

  it('thời gian máy chạy của tập (không tính bước lấy từ cache)', () => {
    expect(episodeSeconds({ steps: { a: { status: 'done', ms: 12_400 }, b: { status: 'cached', ms: 3 }, c: { status: 'error', ms: 600 } } })).toBe(13);
    expect([formatSeconds(0.2), formatSeconds(13), formatSeconds(125)]).toEqual(['–', '13s', '2m05s']);
  });
});

describe('log', () => {
  it('lọc theo tập, dòng chung của job (ep null) chỉ hiện khi không lọc', () => {
    const e3 = filterLogs(LOGS, 'E3');
    expect(e3.length).toBeGreaterThan(0);
    expect(e3.every((l) => l.ep === 'E3')).toBe(true);
    expect(filterLogs(LOGS, null)).toBe(LOGS);
    expect(LOGS.at(-1)).toMatchObject({ code: 'finished', ep: null });
  });
});

describe('chấm top bar', () => {
  const job = (status, batch) => ({ status, show: 'GD', batch });
  it('đang chạy > lỗi > tạm dừng > rảnh', () => {
    expect(jobDot(null)).toMatchObject({ state: 'idle', key: 'shell.jobIdle' });
    expect(jobDot([job('analyzed', 'Batch01')]).state).toBe('idle');
    expect(jobDot([job('paused', 'Batch02'), job('error', 'Batch01')])).toMatchObject({ state: 'error', vars: { name: 'GD Batch01' } });
    expect(jobDot([job('error', 'Batch01'), job('queued', 'Batch03')])).toMatchObject({ state: 'running', key: 'shell.jobRunning', vars: { name: 'GD Batch03' } });
  });
});
