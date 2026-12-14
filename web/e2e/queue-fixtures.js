// Hàng đợi giả cho e2e, dựng từ lần chạy thật Gold Digger Batch01 (fixtures/gd/queue: E1–E4 + E20–E21 xem ảnh,
// 35 tập đọc SRT): đang chạy giữa chừng, xong, có lỗi; F07: Claude đang xem, plan đạt, cần xem, chưa đăng nhập.
import fs from 'node:fs';
import { validatePlan } from '../../server/src/services/plan-validate.js';

const read = (f) => JSON.parse(fs.readFileSync(`fixtures/gd/queue/${f}`, 'utf8'));
export const DONE_STATE = read('state.json');
export const DONE_JOB = read('job.json');
export const DONE_LOGS = read('logs.json');

const stepOf = (s, t) => (t.ep == null ? s[t.step] : s.episodes.find((e) => e.label === t.ep).steps[t.step]);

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

// F07: máy xong, Claude cả job đang chạy (đã đọc E1–E4, đang xem sheet E3 lần hai)
const T0 = Date.parse('2026-11-03T07:03:32.000Z');
const at = (sec) => new Date(T0 + sec * 1000).toISOString();
function claudeLogs(extra = []) {
  const logs = DONE_LOGS.slice(0, -1);
  logs.push({ t: at(0), ep: null, step: 'claude', code: 'start', note: null });
  ['E1', 'E2', 'E3', 'E4'].forEach((ep, i) => logs.push({ t: at(4 + i * 3), ep, step: 'claude', code: 'claude-read', note: `${ep}.json` }));
  logs.push({ t: at(20), ep: null, step: 'claude', code: 'claude-say', note: 'Đọc xong thoại E1–E35, xem sheet các tập body và hook.' });
  logs.push({ t: at(31), ep: 'E3', step: 'claude', code: 'claude-view', note: 'E3_1.jpg' });
  return [...logs, ...extra];
}

function claudeState(status, claude) {
  const s = structuredClone(DONE_STATE);
  Object.assign(s, { status, claude: { ...s.claude, ...claude } });
  return s;
}

export function claudeRunning() {
  const s = claudeState('running', { status: 'running', pct: 0.41 });
  Object.assign(s, { finishedAt: null, eta: 140 });
  for (const e of s.episodes) e.steps.claude.status = ['E1', 'E2', 'E4'].includes(e.label) ? 'done' : 'pending';
  s.episodes.find((e) => e.label === 'E3').steps.claude.status = 'running';
  return { state: s, job: structuredClone(DONE_JOB), logs: claudeLogs(), result: null };
}

export function claudeDone() {
  const s = claudeState('done', { status: 'done', pct: 1, ms: 412000, outcome: 'done' });
  for (const e of s.episodes) Object.assign(e.steps.claude, { status: 'done', pct: 1 });
  const logs = claudeLogs([
    { t: at(380), ep: null, step: 'claude', code: 'claude-write', note: `jobs/${s.jobId}/plan.json` },
    { t: at(411), ep: null, step: 'claude', code: 'built', note: '19 file' },
    { t: at(412), ep: null, step: 'claude', code: 'done', note: '4 creative · 19 file' },
    { t: at(412), ep: null, step: null, code: 'finished', note: 'done' },
  ]);
  return { state: s, job: structuredClone(DONE_JOB), logs, result: { version: 1, status: 'done', attempts: [{ kind: 'job', ok: true, turns: 41, ms: 409000 }], errors: [], clipped: [] } };
}

// Job xong đã tự xuất ra folder output / tự xuất không được (plan cần dịch sub chưa xong)
export function claudeExported({ error = null } = {}) {
  const d = claudeDone();
  d.state.exported = error
    ? { dir: null, at: d.state.finishedAt, auto: true, error }
    : { dir: d.job.outDir, at: d.state.finishedAt, auto: true };
  return d;
}

// Plan B1/B2 thật bị Claude để body B2 lùi tập + B1 quá dài: lỗi đúng chữ của validator
export function claudeReview() {
  const plan = JSON.parse(fs.readFileSync('fixtures/plans/abc_b1_b2_single.json', 'utf8'));
  plan.bodies.B2.push(['8.mp4', 108.0, 110.0]);
  const request = { count: 4, ratio: { A: 2, B: 1, C: 1 }, bodyRange: ['E5', 'E9'], hookRange: ['E10', 'E12'], bodies: [{ name: 'B1', min: 180, max: 210, outputs: 2 }, { name: 'B2', min: 300, max: 340, outputs: 2 }] };
  const errors = validatePlan(plan, { request });
  const s = claudeState('review', { status: 'done', pct: 1, ms: 655000, outcome: 'review' });
  for (const e of s.episodes) Object.assign(e.steps.claude, { status: 'done', pct: 1 });
  const logs = claudeLogs([
    { t: at(300), ep: null, step: 'claude', code: 'claude-fix', note: String(errors.filter((e) => e.level !== 'warning').length) },
    { t: at(655), ep: null, step: 'claude', code: 'done', note: `${errors.length} lỗi sau khi sửa` },
    { t: at(655), ep: null, step: null, code: 'finished', note: 'review' },
  ]);
  return { state: s, job: structuredClone(DONE_JOB), logs, result: { version: 1, status: 'review', attempts: [{ kind: 'job', ok: true, turns: 38 }, { kind: 'fix', ok: true, turns: 9 }], errors } };
}

export function claudeLogin() {
  const msg = 'Claude Code chưa đăng nhập (claude auth login)';
  const s = claudeState('error', { status: 'error', error: msg, code: 'CLAUDE_LOGIN', ms: 1200 });
  for (const e of s.episodes) e.steps.claude.status = 'error';
  const logs = [...DONE_LOGS.slice(0, -1), { t: at(0), ep: null, step: 'claude', code: 'start', note: null }, { t: at(1), ep: null, step: 'claude', code: 'error', note: msg }, { t: at(1), ep: null, step: null, code: 'finished', note: 'error' }];
  return { state: s, job: structuredClone(DONE_JOB), logs, result: null };
}

// F18: job có Dịch sub — Claude xong, bước Dịch sub đang chạy 63% (chặng thứ 5 ở bảng theo dõi)
export function subsRunning() {
  const { state, job, logs } = claudeDone();
  const s = structuredClone(state);
  Object.assign(s, { status: 'running', finishedAt: null, eta: 20, subs: { status: 'running', pct: 0.63, ms: null, error: null } });
  s.tasks = [...s.tasks, { ep: null, step: 'subs' }];
  return { state: s, job: { ...job, request: { ...job.request, subLangs: ['ja', 'ko', 'zh'] } }, logs: [...logs.filter((l) => l.code !== 'finished'), { t: at(413), ep: null, step: 'subs', code: 'start', note: null }], result: null };
}
