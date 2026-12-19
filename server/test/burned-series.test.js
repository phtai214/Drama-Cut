// F20: phim sub cứng ở cấp phim: đoán lúc quét, editor chọn tay, cảnh báo không còn "thiếu SRT".
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { applyWarnings } from '../src/services/scan/warnings.js';
import { detectBurnedSubs, MIN_HITS } from '../src/services/analyze/burned-detect.js';
import { createSeriesService } from '../src/services/series-service.js';
import { createSettingsService } from '../src/services/settings.js';
import { createPipeline } from '../src/services/pipeline/index.js';
import { planTasks } from '../src/services/pipeline/job-state.js';
import { createRates } from '../src/services/pipeline/eta.js';
import { readEpisode } from '../src/services/analyze/episode-file.js';
import { createJobService } from '../src/services/jobs/index.js';
import { digestText } from '../src/services/jobs/digest.js';
import { defaultBodies, defaultRatio } from '../src/services/body-plan.js';
import { pickFrame as pickThumb, subAt } from '../src/services/analyze/frame-score.js';
import { pickFrame as pickCastFrame } from '../src/services/hookgen/cast-crop.js';
import { tempDir } from './helpers.js';

const ep = (label, extra = {}) => ({ label, file: `${label}.mp4`, srt: null, dur: 80, fps: [30, 1], branch: false, warn: [], status: {}, ...extra });
const sub = (t) => [{ t, b: [0.3, 0.4, 0.4, 0.1], c: 1 }];
// ffmpeg giả: ghi ảnh đủ lớn để không bị coi là frame hỏng
const fakeFfmpeg = (calls = []) => async (args) => {
  calls.push(args);
  await fs.writeFile(args.at(-1), Buffer.alloc(2048));
};

describe('cảnh báo theo nguồn phụ đề', () => {
  it('phim sub cứng không báo thiếu SRT, giữ trạng thái OCR; phim thường như cũ', () => {
    const burned = applyWarnings({ subSource: 'burned', srtFiles: [], episodes: [ep('E1', { status: { transcript: 'ocr' } }), ep('E2')] });
    expect(burned.episodes.map((e) => e.warn)).toEqual([[], []]);
    expect(burned.episodes.map((e) => e.status.transcript)).toEqual(['ocr', null]);
    const plain = applyWarnings({ srtFiles: [], episodes: [ep('E1')] });
    expect(plain.episodes[0].warn).toEqual(['no-srt']);
  });
});

describe('đoán sub cứng từ vài frame', () => {
  it('2 tập × 8 điểm; đủ frame có chữ trên trục sub → burned', async () => {
    const calls = [];
    const series = { videoDir: '/v', episodes: [ep('E1'), ep('E2'), ep('E3')] };
    const lines = ['Ten years.', 'No.', 'I know.', 'Then stay.', '', '', '', '', '', '', '', '', '', '', '', ''];
    const ocr = async (files) => files.map((_, i) => (lines[i] ? sub(lines[i]) : []));
    const g = await detectBurnedSubs(series, { run: fakeFfmpeg(calls), ocr });
    expect(calls).toHaveLength(16);
    expect(calls[0].join(' ')).toContain('crop=iw:ih*0.4:0:ih*0.5');
    expect(g).toMatchObject({ burned: true, hits: MIN_HITS, samples: 16 });
  });

  it('logo kênh ở mọi frame không tính là sub; ảnh hỏng không gửi cho Vision', async () => {
    const series = { videoDir: '/v', episodes: [ep('E1')] };
    const ocr = async (files) => files.map(() => sub('HypeReels'));
    expect(await detectBurnedSubs(series, { run: fakeFfmpeg(), ocr })).toMatchObject({ burned: false, hits: 0, samples: 8 });
    let called = false;
    const empty = async (args) => fs.writeFile(args.at(-1), 'x');
    const g = await detectBurnedSubs(series, { run: empty, ocr: async () => { called = true; return []; } });
    expect(called).toBe(false);
    expect(g).toMatchObject({ burned: false, samples: 0 });
  });
});

describe('series-service: nguồn phụ đề', () => {
  let svc;
  afterEach(() => svc?.whenIdle());

  async function setup({ ocr, srt = false }) {
    const root = await tempDir();
    const video = path.join(root, 'Bound', 'video');
    await fs.mkdir(video, { recursive: true });
    for (const f of ['EP1.mp4', 'EP2.mp4']) await fs.writeFile(path.join(video, f), f);
    if (srt) await fs.writeFile(path.join(video, 'EP1.srt'), '1\n00:00:01,000 --> 00:00:02,000\nHi.\n');
    const hub = { broadcast: () => {} };
    const probe = async () => ({ dur: 80, fps: [30, 1], w: 1440, h: 2560 });
    svc = createSeriesService({ settings: createSettingsService(path.join(root, 'home')), hub, probe, runFfmpeg: fakeFfmpeg(), ocr });
    return video;
  }

  it('quét folder không SRT có sub in sẵn → tự đặt burned, không còn cảnh báo thiếu SRT', async () => {
    const video = await setup({ ocr: async (files) => files.map((_, i) => sub(`Line ${i}`)) });
    const s = await svc.scan({ videoDir: video });
    expect(s.episodes[0].warn).toContain('no-srt');
    await svc.whenIdle();
    const after = await svc.get(s.id);
    expect(after).toMatchObject({ subSource: 'burned', subGuess: { burned: true } });
    expect(after.episodes.every((e) => !e.warn.includes('no-srt'))).toBe(true);
    expect((await svc.list())[0].subSource).toBe('burned');
  });

  it('editor chọn tay thì đoán tự động không ghi đè; giá trị sai → 400', async () => {
    const video = await setup({ ocr: async (files) => files.map((_, i) => sub(`Line ${i}`)) });
    const s = await svc.scan({ videoDir: video });
    await svc.whenIdle();
    const manual = await svc.updateMeta(s.id, { subSource: 'srt' });
    expect(manual).toMatchObject({ subSource: 'srt', subSourceManual: true });
    expect(manual.episodes[0].warn).toContain('no-srt');
    await svc.scan({ videoDir: video });
    await svc.whenIdle();
    expect((await svc.get(s.id)).subSource).toBe('srt');
    await expect(svc.updateMeta(s.id, { subSource: 'ocr' })).rejects.toMatchObject({ status: 400 });
  });

  it('folder có SRT thì không đoán (không gọi Vision)', async () => {
    let called = false;
    const video = await setup({ srt: true, ocr: async () => { called = true; return []; } });
    const s = await svc.scan({ videoDir: video });
    await svc.whenIdle();
    expect(called).toBe(false);
    expect((await svc.get(s.id)).subSource).toBeUndefined();
  });
});

describe('pipeline: bước speech của phim sub cứng', () => {
  it('đọc OCR (không Whisper), ghi cues + transcripts/<nhãn>.ocr.srt, đánh dấu ocr; lần 2 lấy cache', async () => {
    const root = await tempDir();
    const videoDir = path.join(root, 'video');
    await fs.mkdir(videoDir);
    await fs.writeFile(path.join(videoDir, 'EP1.mp4'), 'v');
    const series = { id: 'bbp', subSource: 'burned', videoDir, srtDir: null, episodes: [ep('E1', { file: 'EP1.mp4', dur: 1, status: {} })] };
    const seriesSvc = { get: async () => series, update: async (_id, fn) => fn(series) };
    const ffmpeg = [];
    // ffmpeg giả: 6 frame dải sub
    const run = async (cmd, args) => {
      ffmpeg.push(cmd);
      const pattern = args.at(-1);
      for (let i = 1; i <= 6; i++) await fs.writeFile(pattern.replace('%05d', String(i).padStart(5, '0')), 'j');
      return { stderr: '' };
    };
    const ocr = async (files) => files.map((_, i) => (i < 3 ? sub('Ten years.') : []));
    const settings = { get: async () => { throw new Error('không được đọc model Whisper'); } };
    const pipeline = createPipeline({ series: seriesSvc, settings, run, ocr, faces: null });
    const job = { seriesId: 'bbp', cacheDir: path.join(videoDir, '.dramacut') };
    const r = await pipeline.runTask(job, { ep: 'E1', step: 'speech' });
    expect(r).toMatchObject({ cached: false, note: '1 cues · ocr' });
    const saved = await readEpisode(job.cacheDir, 'E1');
    expect(saved).toMatchObject({ transcript: 'ocr', srtFile: path.join(job.cacheDir, 'transcripts/E1.ocr.srt'), cues: [{ s: 0, e: 0.417, t: 'Ten years.' }] });
    expect(await fs.readFile(saved.srtFile, 'utf8')).toContain('Ten years.');
    expect(series.episodes[0].status.transcript).toBe('ocr');
    expect(await pipeline.runTask(job, { ep: 'E1', step: 'speech' })).toEqual({ cached: true });
    expect(ffmpeg).toEqual(['ffmpeg']);
  });

  it('OCR không chạy được → bước lỗi OCR_UNAVAILABLE (không âm thầm dùng Whisper)', async () => {
    const root = await tempDir();
    const series = { id: 'bbp', subSource: 'burned', videoDir: root, episodes: [ep('E1', { dur: 1, status: {} })] };
    await fs.writeFile(path.join(root, 'E1.mp4'), 'v');
    const run = async (_cmd, args) => fs.writeFile(args.at(-1).replace('%05d', '00001'), 'j');
    const ocr = async () => { throw Object.assign(new Error('x'), { code: 'OCR_UNAVAILABLE' }); };
    const pipeline = createPipeline({ series: { get: async () => series, update: async (_i, fn) => fn(series) }, settings: {}, run, ocr, faces: null });
    await expect(pipeline.runTask({ seriesId: 'bbp', cacheDir: path.join(root, '.dramacut') }, { ep: 'E1', step: 'speech' })).rejects.toMatchObject({ code: 'OCR_UNAVAILABLE' });
  });

  it('thứ tự: OCR chạy trước bước đo (để đo đầu/đuôi có câu thoại); ETA dùng tốc độ OCR', () => {
    const eps = [{ label: 'E1', srt: false, ocr: true, view: true }, { label: 'E2', srt: false, ocr: true, view: false }];
    expect(planTasks(eps).map((t) => `${t.ep}:${t.step}`)).toEqual(['E1:speech', 'E2:speech', 'E1:measure', 'E1:frame', 'null:claude']);
    const rates = createRates({ measure: 0, frame: 0, whisper: 99, srt: 0, ocr: 25 });
    expect(rates.get('speech', { ocr: true })).toBe(25);
  });
});

describe('job + digest của phim sub cứng', () => {
  const series = {
    id: 'bbp', code: 'BBP', videoDir: '/v/Bound', subSource: 'burned', seqFps: [30, 1], srtFiles: [],
    episodes: Array.from({ length: 6 }, (_, i) => ep(`E${i + 1}`)),
  };
  const req = () => ({
    seriesId: 'bbp', mode: 'full', count: 4, ratio: defaultRatio(4), bodies: defaultBodies(4),
    bodyRange: ['E1', 'E3'], hookRange: ['E5', 'E6'], aiHookLen: 10, timer: true,
    sub: { maxChars: 32, singleLine: false }, intensityMax: 'hot', formats: ['xml', 'srt'], notes: '', subLangs: ['ja'],
  });

  it('job bỏ SRT + sub dịch, ghi subSource; ước tính tính OCR', async () => {
    const svc = createJobService({ settings: { get: async () => ({ outputRoot: '/tmp/out' }) }, series: { get: async () => series } });
    const { job, estimate } = await svc.preview(req());
    expect(job.request.formats).toEqual(['xml']);
    expect(job.request.subLangs).toEqual([]);
    expect(job.subSource).toBe('burned');
    expect(estimate.whisperCount).toBe(0);
    expect(estimate.ocrCount).toBe(job.episodesToRead.length);
  });

  it('digest báo sub cứng và dòng srt của tập OCR', () => {
    const job = { show: 'BBP', batch: 'Batch01', jobId: 'x', subSource: 'burned', nextV: 1, seqFps: [30, 1], outDir: '/o', hookScan: [], request: { ...req(), ratio: { A: 2, B: 1, C: 1 }, bodies: [] } };
    const text = digestText(job, [{ label: 'E1', file: 'EP1.mp4', dur: 80, fps: [30, 1], frames: 2400, transcript: 'ocr', srtFile: '/v/.dramacut/transcripts/E1.ocr.srt', cues: [{ s: 1, e: 2, t: 'Ten years.' }] }]);
    expect(text).toContain('subs: SUB CỨNG in sẵn trong video');
    expect(text).toContain('srt=/v/.dramacut/transcripts/E1.ocr.srt · sub cứng (OCR), không xuất SRT');
    expect(text).toContain('1.00–2.00 Ten years.');
  });
});

describe('chọn ảnh tránh sub cứng', () => {
  it('thumbnail: bỏ giây có chữ, cả đoạn đều có chữ thì chọn như cũ', () => {
    const scores = Array.from({ length: 10 }, (_, t) => (t === 4 ? 0.9 : 0.5));
    expect(pickThumb(scores, 10, [], [])).toBe(4);
    expect(pickThumb(scores, 10, [], [{ s: 3.5, e: 4.6, t: 'x' }])).toBe(2);
    expect(pickThumb(scores, 10, [], [{ s: 0, e: 10, t: 'x' }])).toBe(4);
  });
  it('ảnh ref: bỏ frame dính sub nếu còn frame có mặt', () => {
    const det = (face) => ({ w: 100, h: 100, faces: [[40, 20, face, face, 0.9]], people: [] });
    const dets = [det(20), det(10), null];
    expect(pickCastFrame(dets)).toBe(0);
    expect(pickCastFrame(dets, [true, false, false])).toBe(1);
    expect(pickCastFrame(dets, [true, true, false])).toBe(0);
    expect(subAt([{ s: 1, e: 2 }], 2.2)).toBe(true);
    expect(subAt([{ s: 1, e: 2 }], 2.3)).toBe(false);
  });
});
