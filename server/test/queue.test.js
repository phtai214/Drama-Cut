// F06: hàng đợi bền (thứ tự, 1 việc một lúc, tạm dừng/hủy/chạy lại, chạy tiếp sau khi khởi động lại) + pipeline
// thật trên clip mẫu (lần 2 lấy từ cache).
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createJobQueue } from '../src/queue.js';
import { createPipeline } from '../src/services/pipeline/index.js';
import { initialState, planTasks, recoverState } from '../src/services/pipeline/job-state.js';
import { createRates, estimateRemaining } from '../src/services/pipeline/eta.js';
import { readEpisode } from '../src/services/analyze/episode-file.js';
import { tempDir, makeClip, hasFfmpeg } from './helpers.js';

const EPS = [
  { label: 'E1', file: '1.mp4', srt: '1.srt', dur: 60, fps: [24, 1], status: {} },
  { label: 'E2', file: '2.mp4', srt: null, dur: 120, fps: [24, 1], status: {} },
  { label: 'E3', file: '3.mp4', srt: '3.srt', dur: 90, fps: [24, 1], status: {} },
];

async function setup({ eps = EPS, pipeline } = {}) {
  const videoDir = await tempDir();
  const series = { id: 'gd', title: 'Gold Digger', code: 'GD', videoDir, srtDir: videoDir, seqFps: [24, 1], episodes: structuredClone(eps) };
  const seriesSvc = {
    get: async () => series,
    update: async (_id, fn) => fn(series),
  };
  const events = [];
  const hub = { broadcast: (type, data) => events.push({ type, data: structuredClone(data) }) };
  const settings = { get: async () => ({ knownSeries: [videoDir], whisperModel: '/m.bin', lang: 'vi' }) };
  const notified = [];
  const make = (p = pipeline) => createJobQueue({ settings, series: seriesSvc, pipeline: p, hub, notify: async (s) => notified.push(s.status), progressMs: 0 });
  const job = (n, extra = {}) => ({
    jobId: `2026-11-03_GD_b0${n}`, createdAt: `2026-11-03T0${n}:00:00.000Z`, seriesId: 'gd', show: 'GD', batch: `Batch0${n}`,
    cacheDir: path.join(videoDir, '.dramacut'), request: { mode: 'full' },
    episodesToRead: ['E1', 'E2', 'E3'], episodesToView: ['E1', 'E2'], hookScan: { episodes: ['E1'], sheet: { fps: 0.5, w: 108, h: 192, tile: [10, 8] } },
    ...extra,
  });
  const writeJob = async (j) => {
    await fs.mkdir(path.join(j.cacheDir, 'jobs', j.jobId), { recursive: true });
    await fs.writeFile(path.join(j.cacheDir, 'jobs', j.jobId, 'job.json'), JSON.stringify(j));
  };
  return { series, events, notified, make, job, writeJob, videoDir };
}

// Pipeline giả: ghi lại thứ tự, đếm số việc chạy cùng lúc; gate để test dừng giữa bước
function fakePipeline({ fail = () => false } = {}) {
  const ran = [];
  let running = 0;
  let maxRunning = 0;
  let gate = null;
  return {
    ran,
    get maxRunning() { return maxRunning; },
    hold() {
      let release;
      gate = new Promise((r) => { release = r; });
      return () => { gate = null; release(); };
    },
    async runTask(job, task, { signal, onPct }) {
      running++;
      maxRunning = Math.max(maxRunning, running);
      ran.push(`${job.batch}:${task.ep}:${task.step}`);
      try {
        onPct(0.5);
        if (gate) {
          await Promise.race([gate, new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))]);
        }
        if (fail(task)) throw new Error('ffmpeg thoát mã 1');
        return { cached: false };
      } finally {
        running--;
      }
    },
  };
}

describe('thứ tự bước', () => {
  it('đọc SRT trước, rồi đo + frame tập được xem, Whisper, Claude cuối (cả job)', () => {
    const eps = [{ label: 'E1', srt: true, view: true }, { label: 'E2', srt: false, view: true }, { label: 'E3', srt: true, view: false }];
    expect(planTasks(eps).map((t) => `${t.ep}:${t.step}`)).toEqual(['E1:speech', 'E3:speech', 'E1:measure', 'E1:frame', 'E2:measure', 'E2:frame', 'E2:speech', 'null:claude']);
  });
  it('tập chỉ đọc chữ: không đo, không frame; Claude chờ', async () => {
    const { series, job } = await setup();
    const st = initialState(job(1), series);
    expect(st.episodes[2].steps).toMatchObject({ measure: { status: 'na' }, frame: { status: 'na' }, speech: { status: 'pending' }, claude: { status: 'pending' } });
    expect(st.claude.status).toBe('pending');
  });
  it('state.json trước F07 (Claude waiting): thêm bước Claude, job analyzed giữ nguyên', async () => {
    const { series, job } = await setup();
    const old = initialState(job(1), series, { status: 'analyzed' });
    delete old.claude;
    old.tasks.pop();
    old.episodes.forEach((e) => { e.steps.claude.status = 'waiting'; });
    recoverState(old);
    expect(old).toMatchObject({ status: 'analyzed', claude: { status: 'pending' } });
    expect(old.tasks.at(-1)).toEqual({ ep: null, step: 'claude' });
    expect(old.episodes.every((e) => e.steps.claude.status === 'pending')).toBe(true);
  });
  it('server tắt giữa lúc Claude chạy: Claude và chấm từng tập về chờ', async () => {
    const { series, job } = await setup();
    const st = initialState(job(1), series, { status: 'running' });
    st.claude.status = 'running';
    st.episodes[0].steps.claude.status = 'done';
    st.episodes[1].steps.claude.status = 'running';
    recoverState(st);
    expect(st).toMatchObject({ status: 'queued', claude: { status: 'pending' } });
    expect(st.episodes.map((e) => e.steps.claude.status)).toEqual(['pending', 'pending', 'pending']);
  });
  it('ETA không tính Claude khi có bước máy lỗi', async () => {
    const { series, job } = await setup();
    const st = initialState(job(1), series);
    const rates = createRates({ measure: 0, frame: 0, whisper: 0, srt: 0 });
    expect(estimateRemaining(st, rates)).toBe(170);
    st.episodes[0].steps.measure.status = 'error';
    expect(estimateRemaining(st, rates)).toBe(0);
  });
  it('ETA học theo bước vừa chạy', () => {
    const rates = createRates({ measure: 1, frame: 1, whisper: 10, srt: 0 });
    const st = { tasks: [{ ep: 'E1', step: 'measure' }, { ep: 'E1', step: 'speech' }], episodes: [{ label: 'E1', dur: 120, srt: false, steps: { measure: { status: 'running', pct: 0.5 }, speech: { status: 'pending' } } }] };
    expect(estimateRemaining(st, rates)).toBe(21);
    rates.learn('measure', { dur: 120 }, 8000);
    expect(rates.get('measure', {})).toBe(4);
  });
});

describe('hàng đợi', () => {
  it('chạy hết từng bước một, job cũ trước, xong thì báo', async () => {
    const p = fakePipeline();
    const { make, job, events, notified } = await setup({ pipeline: p });
    const q = make();
    await q.add(job(2));
    await q.add(job(1));
    await q.whenIdle();
    expect(p.maxRunning).toBe(1);
    // Bước đầu của Batch02 đã chạy trước khi Batch01 vào hàng; sau đó job cũ hơn được ưu tiên
    expect(p.ran[0].startsWith('Batch02')).toBe(true);
    expect(p.ran.slice(1, 8).every((r) => r.startsWith('Batch01'))).toBe(true);
    expect(p.ran).toHaveLength(16);
    expect(p.ran.filter((r) => r.endsWith(':claude'))).toEqual(['Batch01:null:claude', 'Batch02:null:claude']);
    expect(q.list().map((s) => [s.batch, s.status])).toEqual([['Batch02', 'done'], ['Batch01', 'done']]);
    expect(notified).toEqual(['done', 'done']);
    expect(events.some((e) => e.type === 'job-progress' && e.data.pct === 0.5 && e.data.ep)).toBe(true);
    expect(events.filter((e) => e.type === 'job-done')).toHaveLength(2);
  });

  it('job kết thúc gọi việc sau job (tự xuất); setExported lưu vào state.json', async () => {
    const p = fakePipeline();
    const { make, job } = await setup({ pipeline: p });
    const q = make();
    const seen = [];
    q.onFinished(async (s) => {
      seen.push(s.status);
      await q.setExported(s.jobId, { dir: '/out/GD_Batch01', at: 'x' });
    });
    q.onFinished(() => { throw new Error('không làm hỏng hàng đợi'); });
    const j = job(1);
    await q.add(j);
    await q.whenIdle();
    await vi.waitFor(() => expect(q.get(j.jobId).state.exported).toEqual({ dir: '/out/GD_Batch01', at: 'x' }));
    expect(seen).toEqual(['done']);
    const saved = JSON.parse(await fs.readFile(path.join(j.cacheDir, 'jobs', j.jobId, 'state.json'), 'utf8'));
    expect(saved.exported.dir).toBe('/out/GD_Batch01');
  });

  it('bước lỗi không chặn tập khác; chạy lại chỉ bước lỗi', async () => {
    let broken = true;
    const p = fakePipeline({ fail: (t) => broken && t.ep === 'E2' && t.step === 'measure' });
    const { make, job } = await setup({ pipeline: p });
    const q = make();
    await q.add(job(1));
    await q.whenIdle();
    const { state, logs } = q.get(job(1).jobId);
    expect(state.status).toBe('error');
    expect(state.episodes[1].steps.measure).toMatchObject({ status: 'error', error: 'ffmpeg thoát mã 1' });
    expect(state.episodes[1].steps.frame.status).toBe('done');
    expect(logs.find((l) => l.code === 'error')).toMatchObject({ ep: 'E2', step: 'measure' });
    // Thiếu số đo thì không gọi Claude
    expect(state.claude.status).toBe('pending');
    expect(p.ran.some((r) => r.endsWith(':claude'))).toBe(false);
    broken = false;
    p.ran.length = 0;
    await q.retry(job(1).jobId);
    await q.whenIdle();
    expect(p.ran).toEqual(['Batch01:E2:measure', 'Batch01:null:claude']);
    expect(q.get(job(1).jobId).state.status).toBe('done');
  });

  it('tạm dừng dừng bước đang chạy, tiếp tục chạy lại bước đó; hủy giữ nguyên phần đã xong', async () => {
    const p = fakePipeline();
    const { make, job } = await setup({ pipeline: p });
    const q = make();
    const release = p.hold();
    await q.add(job(1));
    await new Promise((r) => setTimeout(r, 10));
    await q.pause(job(1).jobId);
    await q.whenIdle();
    expect(q.get(job(1).jobId).state.status).toBe('paused');
    expect(q.get(job(1).jobId).state.episodes[0].steps.speech.status).toBe('pending');
    await expect(q.resume('nope')).rejects.toMatchObject({ code: 'JOB_NOT_FOUND' });
    await expect(q.retry(job(1).jobId)).rejects.toMatchObject({ code: 'JOB_STATE' });
    release();
    await q.resume(job(1).jobId);
    await q.whenIdle();
    expect(q.get(job(1).jobId).state.status).toBe('done');
    expect(p.ran.filter((r) => r === 'Batch01:E1:speech')).toHaveLength(2);

    const release2 = p.hold();
    await q.add(job(2));
    await new Promise((r) => setTimeout(r, 10));
    await q.cancel(job(2).jobId);
    release2();
    await q.whenIdle();
    expect(q.get(job(2).jobId).state.status).toBe('canceled');
    expect(q.busy('gd')).toBe(false);

    // F12: ẩn job đã xong / hủy khỏi danh sách (giữ dữ liệu, chỉ gắn cờ); job đang chạy thì không
    expect((await q.hide(job(2).jobId)).hidden).toBe(true);
    expect(q.list().find((x) => x.jobId === job(2).jobId).hidden).toBe(true);
    const release3 = p.hold();
    await q.add(job(3));
    await expect(q.hide(job(3).jobId)).rejects.toMatchObject({ code: 'JOB_STATE' });
    release3();
    await q.cancel(job(3).jobId);
    await q.whenIdle();
  });

  it('khởi động lại server: đọc state.json, bước dở chạy tiếp; job cũ chưa có state thì chờ user', async () => {
    const p = fakePipeline();
    const { make, job, writeJob } = await setup({ pipeline: p });
    const q1 = make();
    p.hold();
    await writeJob(job(1));
    await q1.add(job(1));
    await new Promise((r) => setTimeout(r, 10));
    // "Tắt server" giữa bước: q1 bỏ đi, q2 đọc lại từ đĩa
    const p2 = fakePipeline();
    const q2 = make(p2);
    await writeJob(job(2));
    await q2.load();
    await q2.whenIdle();
    expect(q2.get(job(1).jobId).state.status).toBe('done');
    expect(p2.ran[0]).toBe('Batch01:E1:speech');
    expect(q2.get(job(2).jobId).state.status).toBe('paused');
  });
});

describe('bước Claude trong hàng đợi', () => {
  // Pipeline giả: bước máy xong ngay; bước Claude đẩy sự kiện stream rồi trả outcome / ném lỗi
  const claudePipeline = (claude) => ({
    async runTask(_job, task, { onEvent, onPct }) {
      if (task.step !== 'claude') return { cached: true };
      return claude({ onEvent, onPct });
    },
  });

  it('chấm từng tập theo tập Claude đọc/xem, log gọn, xong → done', async () => {
    const seen = [];
    const { make, job, events } = await setup({ pipeline: claudePipeline(async ({ onEvent }) => {
      onEvent({ kind: 'read', ep: 'E1', file: '/c/.dramacut/episodes/E1.json' });
      onEvent({ kind: 'view', ep: 'E2', file: '/c/.dramacut/sheets/E2_1.jpg' });
      seen.push(structuredClone(events.filter((e) => e.type === 'job').at(-1).data.episodes.map((e) => e.steps.claude.status)));
      onEvent({ kind: 'say', text: 'Lên body B1' });
      onEvent({ kind: 'built', files: 9, clipped: 1 });
      return { cached: false, outcome: 'done', note: '4 creative' };
    }) });
    const q = make();
    await q.add(job(1));
    await q.whenIdle();
    expect(seen[0]).toEqual(['done', 'running', 'pending']);
    const { state, logs } = q.get(job(1).jobId);
    expect(state).toMatchObject({ status: 'done', claude: { status: 'done', outcome: 'done' } });
    expect(state.episodes.map((e) => e.steps.claude.status)).toEqual(['done', 'done', 'done']);
    expect(logs.filter((l) => l.step === 'claude').map((l) => [l.ep, l.code, l.note])).toEqual([
      [null, 'start', null], ['E1', 'claude-read', 'E1.json'], ['E2', 'claude-view', 'E2_1.jpg'],
      [null, 'claude-say', 'Lên body B1'], [null, 'built', '9 file · 1 CLIPPED'], [null, 'done', '4 creative'],
    ]);
  });

  it('chưa đăng nhập: bước lỗi kèm mã; Chạy lại chạy lại Claude; cần xem chạy lại được', async () => {
    let mode = 'login';
    const { make, job } = await setup({ pipeline: claudePipeline(async () => {
      if (mode === 'login') throw Object.assign(new Error('Claude Code chưa đăng nhập'), { code: 'CLAUDE_LOGIN' });
      return { cached: false, outcome: mode };
    }) });
    const q = make();
    await q.add(job(1));
    await q.whenIdle();
    let st = q.get(job(1).jobId).state;
    expect(st).toMatchObject({ status: 'error', claude: { status: 'error', code: 'CLAUDE_LOGIN' } });
    expect(st.episodes.every((e) => e.steps.claude.status === 'error')).toBe(true);
    mode = 'review';
    await q.retry(job(1).jobId);
    await q.whenIdle();
    st = q.get(job(1).jobId).state;
    expect(st).toMatchObject({ status: 'review', claude: { status: 'done', outcome: 'review', code: null } });
    mode = 'done';
    await q.retry(job(1).jobId);
    await q.whenIdle();
    expect(q.get(job(1).jobId).state.status).toBe('done');
    await expect(q.retry(job(1).jobId)).rejects.toMatchObject({ code: 'JOB_STATE' });
  });
});

describe.runIf(hasFfmpeg)('pipeline thật trên clip mẫu', () => {
  it('đo, frame, sheet hook, đọc SRT; lần 2 lấy từ cache', async () => {
    const eps = [{ label: 'E1', file: '1.mp4', srt: '1.srt', dur: 4.2, fps: [24, 1], status: {} }];
    const { make, job, videoDir, series } = await setup({ eps });
    const clipDir = await tempDir();
    await fs.copyFile(await makeClip(clipDir), path.join(videoDir, '1.mp4'));
    await fs.writeFile(path.join(videoDir, '1.srt'), '1\n00:00:00,500 --> 00:00:03,100\nHello there.\n');
    const seriesSvc = { get: async () => series, update: async (_id, fn) => fn(series) };
    const planStep = { run: async () => ({ cached: false, outcome: 'review', note: '1 lỗi' }) };
    const pipeline = createPipeline({ series: seriesSvc, settings: { get: async () => ({ whisperModel: '' }) }, planStep });
    const q = make(pipeline);
    const j = job(1, { episodesToRead: ['E1'], episodesToView: ['E1'] });
    await q.add(j);
    await q.whenIdle();
    const st = q.get(j.jobId).state;
    expect(st.status).toBe('review');
    expect(st.claude).toMatchObject({ status: 'done', outcome: 'review' });
    expect(Object.values(st.episodes[0].steps).map((s) => s.status)).toEqual(['done', 'done', 'done', 'done']);

    const ep = await readEpisode(j.cacheDir, 'E1');
    expect(ep).toMatchObject({ frames: 100, sheets: ['sheets/E1_1.jpg'], thumb: 'thumbs/1.jpg', transcript: 'srt', hookSheets: { files: ['sheets/E1_h_1.jpg'] } });
    expect(ep.cues).toEqual([{ s: 0.5, e: 3.1, t: 'Hello there.' }]);
    // Có thoại tới 3.1s nên tailOut không cắt vào câu; màn đen đầu dài hơn câu đầu thì kẹp về 0.5
    expect(ep.edges.headIn).toBeCloseTo(0.208, 2);
    expect(ep.edges.tailOut).toBeGreaterThanOrEqual(3.1);
    expect(series.episodes[0].status).toMatchObject({ scenes: true, edges: true, sheets: true });

    await q.retry(j.jobId);
    const st2 = await new Promise((resolve) => { q.whenIdle().then(() => resolve(q.get(j.jobId).state)); });
    expect(st2.status).toBe('review');

    // Job mới trên cùng tập: mọi bước lấy từ cache
    const j2 = job(2, { episodesToRead: ['E1'], episodesToView: ['E1'] });
    const t0 = Date.now();
    await q.add(j2);
    await q.whenIdle();
    expect(Object.values(q.get(j2.jobId).state.episodes[0].steps).map((s) => s.status)).toEqual(['cached', 'cached', 'cached', 'done']);
    expect(Date.now() - t0).toBeLessThan(1000);

    // Video đổi (mtime khác) → đo lại
    const later = new Date(Date.now() + 5000);
    await fs.utimes(path.join(videoDir, '1.mp4'), later, later);
    const j3 = job(3, { episodesToRead: ['E1'], episodesToView: ['E1'] });
    await q.add(j3);
    await q.whenIdle();
    expect(q.get(j3.jobId).state.episodes[0].steps.measure.status).toBe('done');
  }, 30_000);

  it('F12: job A chờ Claude thì bước máy của job B vẫn chạy; một Claude một lúc', async () => {
    const ran = [];
    let releaseClaude;
    const claudeGate = new Promise((r) => { releaseClaude = r; });
    let claudeRunning = 0;
    let maxClaude = 0;
    let machineRunning = 0;
    let maxMachine = 0;
    const pipeline = {
      async runTask(job, task) {
        ran.push(`${job.batch}:${task.ep}:${task.step}`);
        if (task.step === 'claude') {
          claudeRunning++;
          maxClaude = Math.max(maxClaude, claudeRunning);
          await claudeGate;
          claudeRunning--;
          return { cached: false, outcome: 'done' };
        }
        machineRunning++;
        maxMachine = Math.max(maxMachine, machineRunning);
        await new Promise((r) => setTimeout(r, 1));
        machineRunning--;
        return { cached: false };
      },
    };
    const { make, job } = await setup({ pipeline });
    const q = make();
    await q.add(job(1));
    await q.add(job(2));
    // Đợi tới khi job 1 vào Claude và job 2 chạy hết bước máy
    const machine = (b) => ran.filter((r) => r.startsWith(b) && !r.endsWith('claude')).length;
    await vi.waitFor(() => {
      expect(ran).toContain('Batch01:null:claude');
      expect(machine('Batch02')).toBeGreaterThan(0);
      expect(machine('Batch02')).toBe(machine('Batch01'));
    }, { timeout: 3000 });
    expect(ran).not.toContain('Batch02:null:claude'); // Claude của job 2 chờ làn
    expect(q.get(job(1).jobId).state.status).toBe('running');
    releaseClaude();
    await q.whenIdle();
    expect(q.get(job(1).jobId).state.status).toBe('done');
    expect(q.get(job(2).jobId).state.status).toBe('done');
    expect(maxClaude).toBe(1);
    expect(maxMachine).toBe(1);
  });
});

