// F06/F07: hàm thuần của màn Hàng đợi + chấm trạng thái top bar, trên state thật của Gold Digger Batch01 (E1–E4 + E20–E21).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { jobProgress, jobActions, etaLabel, episodeSeconds, formatSeconds, errorCount, filterLogs, runningEpisode, claudeEpisode, claudeNotice } from '../src/screens/queue/queue-model.js';
import { jobDot } from '../src/state/jobs.js';

const STATE = JSON.parse(fs.readFileSync('fixtures/gd/queue/state.json', 'utf8'));
const LOGS = JSON.parse(fs.readFileSync('fixtures/gd/queue/logs.json', 'utf8'));
const clone = () => structuredClone(STATE);

describe('tiến độ', () => {
  it('máy xong (job trước F07): 8 tập xem ảnh × 2 + 35 tập đọc chữ, còn bước Claude', () => {
    expect(jobProgress(STATE)).toEqual({ done: 51, total: 52, ratio: 51 / 52 });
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
    expect(p.ratio).toBeCloseTo(49.5 / 52, 5);
    expect(errorCount(s)).toBe(1);
    expect(runningEpisode(s)).toBe('E3');
  });
});

describe('nút + ETA', () => {
  it.each([
    ['running', ['pause', 'cancel']], ['queued', ['pause', 'cancel']], ['paused', ['resume', 'cancel']],
    ['error', ['retry', 'hide']], ['canceled', ['retry', 'hide']], ['analyzed', ['plan', 'hide']], ['review', ['studio', 'replan', 'hide']], ['done', ['studio', 'hide']],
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

describe('bước Claude', () => {
  it('bước Claude cả job tính 1 bước; lỗi Claude đếm 1 lần dù chấm từng tập đều đỏ', () => {
    const s = clone();
    Object.assign(s.claude, { status: 'running', pct: 0.5 });
    s.episodes.find((e) => e.label === 'E3').steps.claude.status = 'running';
    expect(jobProgress(s).ratio).toBeCloseTo(51.5 / 52, 5);
    expect(claudeEpisode(s)).toBe('E3');
    Object.assign(s.claude, { status: 'error', code: 'CLAUDE_LOGIN', error: 'chưa đăng nhập' });
    s.episodes.forEach((e) => { e.steps.claude.status = 'error'; });
    expect(errorCount(s)).toBe(1);
  });

  it('thông báo: chưa đăng nhập → Cài đặt; lỗi khác; cần xem (≤5 lỗi chặn); CLIPPED', () => {
    const s = clone();
    expect(claudeNotice(s, null)).toBeNull();
    Object.assign(s.claude, { status: 'error', code: 'CLAUDE_LOGIN', error: 'x' });
    expect(claudeNotice(s)).toEqual({ tone: 'err', key: 'queue.claude.CLAUDE_LOGIN', settings: true });
    Object.assign(s.claude, { code: 'CLAUDE_TIMEOUT', error: 'Claude chạy quá 15 phút' });
    expect(claudeNotice(s)).toMatchObject({ key: 'queue.claude.failed', lines: ['Claude chạy quá 15 phút'] });
    Object.assign(s.claude, { status: 'done', outcome: 'review', code: null });
    s.status = 'review';
    const errors = [...Array.from({ length: 7 }, (_, i) => ({ message: `lỗi ${i}` })), { message: 'nhắc', level: 'warning' }];
    expect(claudeNotice(s, { errors })).toEqual({ tone: 'warn', key: 'queue.claude.review', vars: { n: 7 }, lines: ['lỗi 0', 'lỗi 1', 'lỗi 2', 'lỗi 3', 'lỗi 4'], more: 2 });
    expect(claudeNotice(s, { reason: 'không có quyền ghi', errors: [] })).toEqual({ tone: 'warn', key: 'queue.claude.stopped', lines: ['không có quyền ghi'] });
    expect(claudeNotice(s, { buildError: 'thiếu clip', errors: [] })).toEqual({ tone: 'warn', key: 'queue.claude.buildFailed', lines: ['thiếu clip'] });
    expect(claudeNotice(s, { errors: [], reason: 'khoảng body quá ngắn' }).lines).toEqual(['khoảng body quá ngắn']);
    s.status = 'done';
    expect(claudeNotice(s, { clipped: ['GD_B1: CLIPPED …'] })).toMatchObject({ key: 'queue.claude.clipped', vars: { n: 1 } });
    expect(claudeNotice(s, { clipped: [] })).toBeNull();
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
