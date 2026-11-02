import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

const FPS = { '1.mp4': [24000, 1001], '2_A.mp4': [24000, 1001], '2_B.mp4': [24000, 1001], '3.mp4': [24, 1], '4.mp4': [24, 1] };
const DUR = { '1.mp4': 87.4, '2_A.mp4': 90.92, '2_B.mp4': 27.69, '3.mp4': 133.07, '4.mp4': 75.15 };
const srt = (end) => `1\n00:00:01,000 --> 00:00:${String(Math.floor(end)).padStart(2, '0')},000\nHi.\n`;

let root;
let video;
let srtDir;
let app;
let events;
let ffmpegCalls;
let revealed;

async function waitFor(fn) {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('timeout');
}

beforeEach(async () => {
  root = await tempDir();
  video = path.join(root, 'Gold Digger', 'Video');
  srtDir = path.join(root, 'Gold Digger', 'SRT');
  await fs.mkdir(video, { recursive: true });
  await fs.mkdir(srtDir);
  for (const f of Object.keys(FPS)) await fs.writeFile(path.join(video, f), f);
  // 2_2.srt dài 50s: chỉ vừa 2_A (90s), nên 2_A ↔ 2_2 dù tên ngược
  for (const [f, end] of Object.entries({ '1.srt': 50, '2_1.srt': 5, '2_2.srt': 50, '3.srt': 50 })) await fs.writeFile(path.join(srtDir, f), srt(end));

  events = [];
  ffmpegCalls = [];
  const hub = { broadcast: (type, data) => events.push({ type, data }), handler: () => {} };
  const probe = async (file) => ({ dur: DUR[path.basename(file)], fps: FPS[path.basename(file)], w: 1080, h: 1920 });
  // ffmpeg giả: ghi file ảnh ở đường dẫn cuối của lệnh
  const runFfmpeg = async (args) => {
    ffmpegCalls.push(args);
    await fs.writeFile(args.at(-1), 'jpg');
  };
  revealed = [];
  app = createApp({ settingsDir: path.join(root, 'home'), envCheck: fakeEnvCheck(), hub, probe, runFfmpeg, reveal: async (d) => revealed.push(d) });
});

// Thumbnail chạy nền: chờ xong trước khi helpers dọn thư mục tạm
afterEach(() => app.locals.series.whenIdle());

const scan = (body) => request(app).post('/api/series/scan').send(body);

describe('/api/series', () => {
  it('quét: ghi series.json, thêm knownSeries, ghép SRT, rồi làm thumbnail nền', async () => {
    const res = await scan({ videoDir: video }).expect(200);
    expect(res.body).toMatchObject({ id: 'gd', title: 'Gold Digger', code: 'GD', srtDir, seqFps: [24000, 1001] });
    const ep = Object.fromEntries(res.body.episodes.map((e) => [e.file, e]));
    expect(ep['2_A.mp4'].srt).toBe('2_2.srt');
    expect(ep['2_B.mp4'].srt).toBe('2_1.srt');
    expect(ep['4.mp4'].warn).toEqual(['no-srt', 'fps-differs']);

    const onDisk = JSON.parse(await fs.readFile(path.join(video, '.dramacut', 'series.json'), 'utf8'));
    expect(onDisk.id).toBe('gd');
    expect((await request(app).get('/api/settings')).body.knownSeries).toEqual([video]);
    expect(events.filter((e) => e.type === 'series-scan').at(-1).data).toMatchObject({ done: 5, total: 5 });

    await waitFor(async () => (await request(app).get('/api/series/gd')).body.poster === 'thumbs/poster.jpg');
    const full = (await request(app).get('/api/series/gd')).body;
    expect(full.episodes.find((e) => e.file === '3.mp4').thumb).toBe('thumbs/3.jpg');
    // Ảnh phục vụ qua /api/media vì folder đã đăng ký
    await request(app).get('/api/media').query({ path: path.join(video, '.dramacut', 'thumbs', '3.jpg') }).expect(200);
    expect(ffmpegCalls).toHaveLength(6);
  });

  it('danh sách tóm tắt + folder đang mất vẫn hiện', async () => {
    await scan({ videoDir: video }).expect(200);
    const ghost = path.join(root, 'Ổ rời', 'Video');
    const known = (await request(app).get('/api/settings')).body.knownSeries;
    await request(app).put('/api/settings').send({ knownSeries: [...known, ghost] }).expect(200);
    const { series } = (await request(app).get('/api/series').expect(200)).body;
    expect(series[0]).toMatchObject({ id: 'gd', episodes: 5, analyzed: 0, warnings: 4, missing: false });
    expect(series[0].totalDur).toBeCloseTo(414.23, 2);
    expect(series[1]).toEqual({ videoDir: ghost, missing: true, unscanned: false });
  });

  it('sửa map: SRT, nhãn, nhánh phụ; quét lại vẫn giữ', async () => {
    await scan({ videoDir: video }).expect(200);
    const res = await request(app).put('/api/series/gd/mapping').send({ episodes: [
      { file: '4.mp4', srt: '3.srt' }, { file: '3.mp4', srt: null }, { file: '2_B.mp4', branch: true }, { file: '1.mp4', label: 'E0' },
    ] }).expect(200);
    const ep = Object.fromEntries(res.body.episodes.map((e) => [e.file, e]));
    expect(ep['4.mp4']).toMatchObject({ srt: '3.srt', srtManual: true });
    expect(ep['4.mp4'].warn).toContain('name-mismatch');
    expect(ep['3.mp4'].warn).toContain('no-srt');
    expect(res.body.episodes[0].file).toBe('1.mp4');

    const again = (await scan({ videoDir: video }).expect(200)).body;
    const ep2 = Object.fromEntries(again.episodes.map((e) => [e.file, e]));
    expect(ep2['4.mp4'].srt).toBe('3.srt');
    expect(ep2['3.mp4'].srt).toBeNull();
    expect(ep2['2_B.mp4'].branch).toBe(true);
    expect(ep2['1.mp4'].label).toBe('E0');
  });

  it('sửa map sai → 400 kèm trường, không ghi', async () => {
    await scan({ videoDir: video }).expect(200);
    const res = await request(app).put('/api/series/gd/mapping').send({ episodes: [{ file: '4.mp4', srt: 'khong-co.srt' }, { file: 'x.mp4' }, { file: '1.mp4', label: 'tap 1' }] }).expect(400);
    expect(res.body.fields).toEqual(['episodes.0.srt', 'episodes.1.file', 'episodes.2.label']);
    expect((await request(app).get('/api/series/gd')).body.episodes.find((e) => e.file === '4.mp4').srt).toBeNull();
  });

  it('sửa tên, mã, loại; id không đổi', async () => {
    await scan({ videoDir: video }).expect(200);
    const res = await request(app).put('/api/series/gd').send({ title: ' Mistaken for a Gold Digger ', code: 'gdx', kind: 'supplied' }).expect(200);
    expect(res.body).toMatchObject({ id: 'gd', title: 'Mistaken for a Gold Digger', code: 'GDX', kind: 'supplied' });
    const bad = await request(app).put('/api/series/gd').send({ code: 'Gold Digger', kind: 'x' }).expect(400);
    expect(bad.body.fields).toEqual(['code', 'kind']);
  });

  it('bỏ khỏi thư viện: chỉ xóa khỏi knownSeries, .dramacut vẫn còn', async () => {
    await scan({ videoDir: video }).expect(200);
    await request(app).post('/api/series/remove').send({ videoDir: video }).expect(200);
    expect((await request(app).get('/api/series')).body.series).toEqual([]);
    await fs.access(path.join(video, '.dramacut', 'series.json'));
    await request(app).get('/api/series/gd').expect(404);
  });

  it('lỗi đầu vào', async () => {
    expect((await scan({ videoDir: 'relative/x' }).expect(400)).body.code).toBe('BAD_PATH');
    expect((await scan({ videoDir: path.join(root, 'nope') }).expect(404)).body.code).toBe('FOLDER_NOT_FOUND');
    expect((await scan({ videoDir: srtDir }).expect(422)).body.code).toBe('NO_VIDEOS');
    expect((await scan({ videoDir: video, srtDir: path.join(root, 'nope') }).expect(404)).body.code).toBe('SRT_FOLDER_NOT_FOUND');
    expect((await request(app).put('/api/series/zz/mapping').send({ episodes: [{ file: 'x' }] }).expect(404)).body.code).toBe('SERIES_NOT_FOUND');
  });

  it('series.json hỏng: sao lưu rồi quét như mới', async () => {
    await fs.mkdir(path.join(video, '.dramacut'));
    await fs.writeFile(path.join(video, '.dramacut', 'series.json'), '{hỏng');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await scan({ videoDir: video }).expect(200);
    warn.mockRestore();
    const files = await fs.readdir(path.join(video, '.dramacut'));
    expect(files.some((f) => f.startsWith('series.json.bak-'))).toBe(true);
  });

  it('mở Finder chỉ với folder trong Thư viện; chọn folder cha thì quét folder con có tập', async () => {
    await request(app).post('/api/series/reveal').send({ videoDir: video }).expect(404);
    const res = await scan({ videoDir: path.dirname(video) }).expect(200);
    expect(res.body.videoDir).toBe(video);
    await request(app).post('/api/series/reveal').send({ videoDir: video }).expect(200);
    expect(revealed).toEqual([video]);
  });

  it('hai phim cùng mã → id khác nhau', async () => {
    await scan({ videoDir: video }).expect(200);
    const other = path.join(root, 'Glass Doors');
    await fs.mkdir(other);
    await fs.writeFile(path.join(other, '1.mp4'), 'x');
    const res = await scan({ videoDir: other }).expect(200);
    expect(res.body.id).toBe('gd-2');
  });
});
