// F05: tỉ lệ A:B:C, chọn tập, kiểm yêu cầu Wizard, ước tính, POST /api/jobs ghi job.json đúng schema.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { defaultBodies, defaultRatio } from '../src/services/body-plan.js';
import { defaultRanges, episodesIn, jobEpisodes, padded, rangesOverlap, usableEpisodes } from '../src/services/jobs/episodes.js';
import { requestErrors } from '../src/services/jobs/request.js';
import { estimateJob } from '../src/services/jobs/estimate.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const GD = JSON.parse(await fs.readFile(path.join(ROOT, 'fixtures/gd/series.json'), 'utf8'));
const validateJob = new Ajv().compile(createRequire(import.meta.url)('../src/schemas/job.schema.json'));

// Yêu cầu hợp lệ cho Gold Digger thật: 4 video, 1 body, hook trả phí E20–E25
const REQ = () => ({
  seriesId: 'gd', mode: 'full', count: 4, ratio: defaultRatio(4), bodies: defaultBodies(4),
  bodyRange: ['E1', 'E10'], hookRange: ['E20', 'E25'], aiHookLen: 10, timer: true,
  sub: { maxChars: 32, singleLine: false }, intensityMax: 'hot', formats: ['xml', 'srt'], notes: '',
});
const codes = (req) => requestErrors(req, GD).map((e) => e.code);

describe('defaultRatio 4:3:3', () => {
  it.each([
    [10, [4, 3, 3]], [6, [2, 2, 2]], [4, [2, 1, 1]], [7, [3, 2, 2]], [3, [1, 1, 1]], [1, [1, 0, 0]], [5, [2, 2, 1]], [2, [1, 1, 0]],
  ])('%i video → A/B/C %j', (n, [A, B, C]) => {
    expect(defaultRatio(n)).toEqual({ A, B, C });
  });
});

describe('chọn tập', () => {
  const eps = usableEpisodes(GD);
  it('bỏ nhánh phụ, khoảng tính cả tập con', () => {
    expect(eps.map((e) => e.label)).not.toContain('E2.2');
    expect(episodesIn(eps, ['E1', 'E3']).map((e) => e.label)).toEqual(['E1', 'E2', 'E2.1', 'E3']);
    expect(episodesIn(eps, null)).toEqual([]);
  });
  it('mặc định body là nửa đầu, hook trống', () => {
    const { bodyRange, hookRange } = defaultRanges(GD);
    expect(bodyRange[0]).toBe('E1');
    expect(episodesIn(eps, bodyRange).length).toBe(Math.ceil(eps.length / 2));
    expect(hookRange).toBeNull();
  });
  it('chồng khoảng', () => {
    expect(rangesOverlap(eps, ['E1', 'E10'], ['E10', 'E12'])).toBe(true);
    expect(rangesOverlap(eps, ['E1', 'E10'], ['E11', 'E12'])).toBe(false);
  });
  it('xem ảnh body + hook; quét hook A trong body, B trong trả phí', () => {
    const r = jobEpisodes(GD, REQ());
    // F14: chỉ đọc khoảng body + hook ±1 tập, không đọc cả bộ
    expect(r.episodesToRead.length).toBeLessThan(eps.length);
    expect(r.episodesToRead).toEqual(padded(eps.map((e) => e.label), [...r.episodesToView, ...episodesIn(eps, REQ().bodyRange).map((e) => e.label)]));
    expect(r.episodesToRead).toContain('E26');
    expect(r.episodesToView).toEqual(r.hookScan);
    expect(r.episodesToView.at(-1)).toBe('E25');
    const onlyC = jobEpisodes(GD, { ...REQ(), ratio: { A: 0, B: 0, C: 4 } });
    expect(onlyC.hookScan).toEqual([]);
    const hooks = jobEpisodes(GD, { ...REQ(), mode: 'hooks', ratio: { A: 0, B: 3, C: 0 } });
    expect(hooks.episodesToView).toEqual(['E20', 'E21', 'E22', 'E23', 'E24', 'E25']);
  });

  it('body đã kéo khoảng riêng: chỉ phân tích đúng các tập đó (Trace 22/11/2026)', () => {
    const req = REQ();
    req.bodies = req.bodies.map((b, i) => ({ ...b, range: i === 0 ? ['E1', 'E3'] : ['E6', 'E7'] }));
    const r = jobEpisodes(GD, req);
    const body = ['E1', 'E2', 'E2.1', 'E3', 'E6', 'E7'];
    expect(r.episodesToView).toEqual([...body, 'E20', 'E21', 'E22', 'E23', 'E24', 'E25']);
    expect(r.hookScan).toEqual(r.episodesToView);
    // ±1 tập đệm quanh tập thật dùng, không đọc E9–E10 nữa
    expect(r.episodesToRead).toContain('E4');
    expect(r.episodesToRead).not.toContain('E10');
    // Còn một body "Tự động" thì vẫn cần cả khoảng body
    req.bodies[1].range = null;
    expect(jobEpisodes(GD, req).episodesToView).toContain('E10');
  });
});

describe('requestErrors', () => {
  it('yêu cầu hợp lệ không có lỗi', () => expect(codes(REQ())).toEqual([]));
  it.each([
    ['bodyRangeRequired', (r) => (r.bodyRange = null)],
    ['rangeUnknown', (r) => (r.bodyRange = ['E1', 'E99'])],
    ['rangeUnknown', (r) => (r.bodyRange = ['E1', 'E2.2'])],
    ['rangeOrder', (r) => (r.bodyRange = ['E10', 'E1'])],
    ['hookRangeRequired', (r) => (r.hookRange = null)],
    ['count', (r) => (r.count = 0)],
    ['ratioSum', (r) => (r.ratio = { A: 3, B: 1, C: 1 })],
    ['bodyMinMax', (r) => (r.bodies[0].min = 300)],
    ['bodyOutputsSum', (r) => (r.bodies[0].outputs = 3)],
    ['bodyTypeSum', (r) => (r.bodies[1].type = 'A')],
    ['bodyType', (r) => { r.bodies.forEach((b) => delete b.type); }],
    ['aiHookLen', (r) => (r.aiHookLen = 0)],
    ['sub', (r) => (r.sub.maxChars = 8)],
    ['intensity', (r) => (r.intensityMax = 'nsfw')],
    ['formats', (r) => (r.formats = ['srt'])],
    ['hooksNoC', (r) => (r.mode = 'hooks')],
    ['mode', (r) => (r.mode = 'x')],
  ])('%s', (code, mutate) => {
    const r = REQ();
    mutate(r);
    expect(codes(r)).toContain(code);
  });
  it('chế độ hook không cần body', () => {
    expect(codes({ ...REQ(), mode: 'hooks', ratio: { A: 2, B: 2, C: 0 }, bodies: [] })).toEqual([]);
  });
});

describe('estimateJob', () => {
  it('tính theo phút xem ảnh, tập thiếu SRT và số tập xem', () => {
    const e = (dur, srt = 'x.srt') => ({ dur, srt });
    const est = estimateJob({ read: [e(60), e(120, null)], view: [e(60), e(120, null)] });
    expect(est.parts).toEqual({ analyze: 45, whisper: 60, ocr: 0, claude: 170 });
    expect(est).toMatchObject({ totalSec: 275, quota: 'low', viewCount: 2, whisperCount: 1, ocrCount: 0 });
    expect(estimateJob({ read: [], view: Array(26).fill(e(60)) }).quota).toBe('high');
  });

  it('F20: phim sub cứng đọc OCR mọi tập cần đọc, không Whisper', () => {
    const e = (dur) => ({ dur, srt: null });
    const est = estimateJob({ read: [e(60), e(120)], view: [e(60)], burned: true });
    expect(est.parts).toEqual({ analyze: 15, whisper: 0, ocr: 75, claude: 145 });
    expect(est).toMatchObject({ totalSec: 235, whisperCount: 0, ocrCount: 2 });
  });
});

describe('/api/jobs', () => {
  let root;
  let video;
  let out;
  let app;
  let gate;
  beforeEach(async () => {
    gate = Promise.resolve();
    root = await tempDir();
    video = path.join(root, 'Video');
    out = path.join(root, 'claude_output');
    await fs.mkdir(path.join(video, '.dramacut'), { recursive: true });
    await fs.mkdir(path.join(out, 'GD_Batch03'), { recursive: true });
    await fs.writeFile(path.join(video, '.dramacut', 'series.json'), JSON.stringify({ ...GD, videoDir: video, nextV: 7 }));
    // Pipeline giả: test route không chạy ffmpeg thật trên fixture
    app = createApp({ settingsDir: path.join(root, 'home'), envCheck: fakeEnvCheck(), pipeline: { runTask: async (_job, task) => { await gate; return { cached: false, outcome: task.step === 'claude' ? 'review' : undefined }; } } });
    await request(app).put('/api/settings').send({ knownSeries: [video], outputRoot: out }).expect(200);
  });
  // Hàng đợi chạy xong trước khi xóa thư mục tạm
  afterEach(() => app.locals.queue.whenIdle());

  it('preview không ghi gì; batch lớn hơn folder đã có', async () => {
    const res = await request(app).post('/api/jobs/preview').send(REQ()).expect(200);
    expect(res.body.job).toMatchObject({ batch: 'Batch04', nextV: 7, outDir: path.join(out, 'GD_Batch04'), show: 'GD' });
    expect(res.body.estimate.quota).toBe('mid');
    await expect(fs.access(path.join(video, '.dramacut', 'jobs'))).rejects.toThrow();
  });

  it('tạo job: job.json đúng schema, giữ số Batch và V cho job sau', async () => {
    const first = await request(app).post('/api/jobs').send(REQ()).expect(201);
    const { job } = first.body;
    expect(job.jobId).toMatch(/^\d{4}-\d{2}-\d{2}_GD_b04$/);
    const onDisk = JSON.parse(await fs.readFile(path.join(video, '.dramacut', 'jobs', job.jobId, 'job.json'), 'utf8'));
    expect(validateJob(onDisk), JSON.stringify(validateJob.errors)).toBe(true);
    expect(onDisk.request).toMatchObject({ mode: 'full', count: 4, ratio: { A: 2, B: 1, C: 1 } });
    expect(onDisk.request.bodies).toEqual([
      { name: 'B1', type: 'A', min: 225, max: 255, outputs: 2, range: null },
      { name: 'B2', type: 'B', min: 225, max: 255, outputs: 1, range: null },
      { name: 'B3', type: 'C', min: 225, max: 255, outputs: 1, range: null },
    ]);
    expect(onDisk.hookScan.sheet).toEqual({ fps: 0.5, w: 108, h: 192, tile: [10, 8] });

    const second = await request(app).post('/api/jobs').send(REQ()).expect(201);
    expect(second.body.job).toMatchObject({ batch: 'Batch05', nextV: 11 });
    const series = JSON.parse(await fs.readFile(path.join(video, '.dramacut', 'series.json'), 'utf8'));
    expect(series).toMatchObject({ nextBatch: 6, nextV: 15 });
  });

  it('chỉ xuất hook: thư mục HooksNN, không giữ số V', async () => {
    const res = await request(app).post('/api/jobs').send({ ...REQ(), mode: 'hooks', count: 4, ratio: { A: 2, B: 2, C: 0 } }).expect(201);
    expect(res.body.job).toMatchObject({ batch: 'Hooks01', outDir: path.join(out, 'GD_Hooks01'), request: { bodies: [], aiHookLen: 0 } });
    expect(res.body.job.jobId).toMatch(/_GD_h01$/);
    const series = JSON.parse(await fs.readFile(path.join(video, '.dramacut', 'series.json'), 'utf8'));
    expect(series).toMatchObject({ nextHooks: 2, nextV: 7 });
  });

  it('yêu cầu sai → 400 kèm bước và mã lỗi; phim lạ → 404', async () => {
    const res = await request(app).post('/api/jobs').send({ ...REQ(), bodyRange: ['E10', 'E1'] }).expect(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION', fields: [{ step: 'episodes', field: 'bodyRange', code: 'rangeOrder' }] });
    await request(app).post('/api/jobs').send({ ...REQ(), seriesId: 'nope' }).expect(404);
  });

  it('F06: tạo job thì vào hàng đợi; danh sách, chi tiết, thao tác sai trạng thái → 409; xóa cache', async () => {
    let release;
    gate = new Promise((r) => { release = r; });
    const created = await request(app).post('/api/jobs').send(REQ()).expect(201);
    const id = created.body.job.jobId;
    expect(created.body.state).toMatchObject({ jobId: id, title: GD.title, batch: 'Batch04' });
    await request(app).post('/api/series/gd/clear-cache').expect(409);
    release();
    await app.locals.queue.whenIdle();
    const list = await request(app).get('/api/jobs').expect(200);
    expect(list.body.jobs.map((j) => [j.jobId, j.status])).toEqual([[id, 'review']]);
    const detail = await request(app).get(`/api/jobs/${id}`).expect(200);
    expect(detail.body.logs.at(-1)).toMatchObject({ code: 'finished', note: 'review' });
    expect(detail.body.result).toBeNull();
    expect(detail.body.job.batch).toBe('Batch04');
    await expect(fs.access(path.join(video, '.dramacut', 'jobs', id, 'state.json'))).resolves.toBeUndefined();
    await request(app).post(`/api/jobs/${id}/pause`).expect(409);
    await request(app).post('/api/jobs/nope/cancel').expect(404);
    await request(app).post(`/api/jobs/${id}/retry`).expect(200);
    await app.locals.queue.whenIdle();

    await fs.mkdir(path.join(video, '.dramacut', 'sheets'), { recursive: true });
    await fs.writeFile(path.join(video, '.dramacut', 'sheets', 'E1_1.jpg'), 'x');
    await fs.mkdir(path.join(video, '.dramacut', 'transcripts'), { recursive: true });
    const cleared = await request(app).post('/api/series/gd/clear-cache').expect(200);
    expect(cleared.body.episodes[0].status.sheets).toBe(false);
    await expect(fs.access(path.join(video, '.dramacut', 'sheets'))).rejects.toThrow();
    await expect(fs.access(path.join(video, '.dramacut', 'transcripts'))).resolves.toBeUndefined();
    await expect(fs.access(path.join(video, '.dramacut', 'series.json'))).resolves.toBeUndefined();
  });
});

describe('tập cần đọc (F14)', () => {
  it('thêm 1 tập đệm mỗi đầu, giữ thứ tự, bỏ nhãn lạ', () => {
    const order = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'];
    expect(padded(order, ['E2', 'E3'])).toEqual(['E1', 'E2', 'E3', 'E4']);
    expect(padded(order, ['E1', 'E7'])).toEqual(['E1', 'E2', 'E6', 'E7']);
    expect(padded(order, ['X9'])).toEqual([]);
  });
});
