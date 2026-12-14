import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { createMediaProxy, proxyPath, proxyArgs } from '../src/services/media-proxy.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

// ffmpeg giả: ghi file đích (tham số cuối), báo tiến độ
const fakeRun = (calls = []) => async (cmd, args, { onPct }) => {
  calls.push(args);
  onPct?.(0.5);
  await fs.writeFile(args.at(-1), 'h264');
};

async function clip() {
  const dir = await tempDir();
  const file = path.join(dir, '1.mp4');
  await fs.writeFile(file, 'hevc');
  return { dir, file };
}

describe('media proxy (bản xem H.264 cho tập HEVC)', () => {
  it('giữ fps + mốc thời gian, 720p, keyframe dày', () => {
    const args = proxyArgs('/a.mp4', '/b.mp4');
    expect(args).toEqual(expect.arrayContaining(['-fps_mode', 'passthrough', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '12']));
    expect(args.at(-1)).toBe('/b.mp4');
  });

  it('dựng nền một lần rồi trả ready; proxy nằm trong .dramacut/proxy cạnh video', async () => {
    const { dir, file } = await clip();
    const calls = [];
    const p = createMediaProxy({ run: fakeRun(calls) });
    expect(await p.request(file)).toMatchObject({ status: 'rendering' });
    expect(await p.request(file)).toMatchObject({ status: 'rendering' });
    await p.whenIdle();
    const r = await p.request(file);
    expect(r).toEqual({ status: 'ready', file: await proxyPath(file) });
    expect(path.dirname(r.file)).toBe(path.join(dir, '.dramacut', 'proxy'));
    expect(calls).toHaveLength(1);
    // Không để lại file .part
    expect((await fs.readdir(path.dirname(r.file))).filter((f) => f.includes('.part'))).toEqual([]);
  });

  it('video gốc đổi → dựng lại, bỏ proxy cũ', async () => {
    const { file } = await clip();
    const p = createMediaProxy({ run: fakeRun() });
    await p.request(file);
    await p.whenIdle();
    const old = (await p.request(file)).file;
    await fs.writeFile(file, 'hevc changed');
    await p.request(file);
    await p.whenIdle();
    const next = (await p.request(file)).file;
    expect(next).not.toBe(old);
    expect(await fs.readdir(path.dirname(next))).toEqual([path.basename(next)]);
  });

  it('ffmpeg lỗi → báo error một lần, lần sau thử lại', async () => {
    const { file } = await clip();
    let n = 0;
    const p = createMediaProxy({ run: async () => { n++; throw new Error('boom'); } });
    await p.request(file);
    await p.whenIdle();
    expect(await p.request(file)).toEqual({ status: 'error', error: 'boom' });
    expect(await p.request(file)).toMatchObject({ status: 'rendering' });
    await p.whenIdle();
    expect(n).toBe(2);
  });

  it('POST /api/media/proxy chỉ nhận file trong folder phim đã đăng ký', async () => {
    const { dir, file } = await clip();
    const app = createApp({ settingsDir: path.join(dir, '..', `${path.basename(dir)}-home`), envCheck: fakeEnvCheck(), mediaProxy: createMediaProxy({ run: fakeRun() }) });
    await request(app).put('/api/settings').send({ knownSeries: [dir] }).expect(200);
    expect((await request(app).post('/api/media/proxy').send({ path: file }).expect(200)).body.status).toBe('rendering');
    await request(app).post('/api/media/proxy').send({ path: '/etc/hosts' }).expect(403);
  });
});
