// Hàng đợi giả cho e2e, dựng từ lần chạy thật Gold Digger Batch01 (fixtures/gd/queue: E1–E4 + E20–E21 xem ảnh,
// 35 tập đọc SRT): đang chạy giữa chừng, xong, có lỗi.
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(`fixtures/gd/queue/${f}`, 'utf8'));
export const DONE_STATE = read('state.json');
export const DONE_JOB = read('job.json');
export const DONE_LOGS = read('logs.json');

const stepOf = (s, t) => s.episodes.find((e) => e.label === t.ep).steps[t.step];

// Cắt job về lúc đang chạy bước thứ `at` (tính theo thứ tự tasks), bước đó được `pct`
export function runningAt(at, pct = 0.42, { jobId = DONE_STATE.jobId, batch = DONE_STATE.batch } = {}) {
  const s = structuredClone(DONE_STATE);
  Object.assign(s, { jobId, batch, status: 'running', finishedAt: null, eta: 96 });
  s.tasks.forEach((t, i) => {
    const step = stepOf(s, t);
    if (i === at) Object.assign(step, { status: 'running', pct, ms: null });
    else if (i > at) Object.assign(step, { status: 'pending', pct: 0, ms: null });
  });
  const cut = DONE_STATE.tasks[at];
  const idx = DONE_LOGS.findIndex((l) => l.ep === cut.ep && l.step === cut.step && l.code === 'start');
  const job = { ...structuredClone(DONE_JOB), jobId, batch, outDir: DONE_JOB.outDir.replace(DONE_JOB.batch, batch) };
  return { state: s, job, logs: DONE_LOGS.slice(0, idx + 1) };
}

// Job xong nhưng E4 frame lỗi (file hỏng) → nút "Chạy lại bước lỗi", Inspector liệt kê lỗi
export function withError() {
  const s = structuredClone(DONE_STATE);
  s.status = 'error';
  const err = 'ffmpeg thoát mã 183: [mov,mp4,m4a,3gp,3g2,mj2] moov atom not found | 4.mp4: Invalid data found when processing input';
  Object.assign(s.episodes.find((e) => e.label === 'E4').steps.frame, { status: 'error', pct: 0, error: err, ms: 412 });
  const logs = structuredClone(DONE_LOGS);
  const i = logs.findIndex((l) => l.ep === 'E4' && l.step === 'frame' && l.code === 'done');
  logs[i] = { ...logs[i], code: 'error', note: err };
  logs.at(-1).note = 'error';
  return { state: s, job: structuredClone(DONE_JOB), logs };
}

// Màn chụp mặc định: job mới đang chạy (E3 Frame) trên cùng, Batch03 đã xong bên dưới
export function queueScene() {
  const at = DONE_STATE.tasks.findIndex((t) => t.ep === 'E3' && t.step === 'frame');
  const running = runningAt(at, 0.42, { jobId: '2026-11-03_GD_b04', batch: 'Batch04' });
  running.state.createdAt = '2026-11-03T07:20:00.000Z';
  running.state.startedAt = '2026-11-03T07:20:01.000Z';
  const older = {
    state: { ...structuredClone(DONE_STATE), jobId: '2026-11-03_GD_b03', batch: 'Batch03' },
    job: { ...structuredClone(DONE_JOB), jobId: '2026-11-03_GD_b03', batch: 'Batch03', outDir: DONE_JOB.outDir.replace(DONE_JOB.batch, 'Batch03') },
    logs: DONE_LOGS,
  };
  return [running, older];
}
