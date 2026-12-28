import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

let root;
let series;
let app;

beforeEach(async () => {
  root = await tempDir();
  series = path.join(root, 'Phim');
  await fs.mkdir(path.join(series, '.dramacut', 'thumbs'), { recursive: true });
  await fs.writeFile(path.join(series, '3.mp4'), Buffer.from('0123456789abcdef'));
  await fs.writeFile(path.join(series, '.dramacut', 'thumbs', 'E3.jpg'), 'jpg');
  // Folder tên na ná và file bí mật bên ngoài
  await fs.mkdir(path.join(root, 'Phim2'));
  await fs.writeFile(path.join(root, 'Phim2', 'x.mp4'), 'x');
  await fs.writeFile(path.join(root, 'secret.txt'), 'secret');
  await fs.symlink(path.join(root, 'secret.txt'), path.join(series, 'link.mp4'));

  const settingsDir = path.join(root, 'home');
  app = createApp({ settingsDir, envCheck: fakeEnvCheck() });
  await request(app).put('/api/settings').send({ knownSeries: [series] }).expect(200);
});

const get = (p) => request(app).get('/api/media').query({ path: p });

describe('/api/media', () => {
  it('stream file trong folder đã đăng ký', async () => {
    const res = await get(path.join(series, '3.mp4'));
    expect(res.status).toBe(200);
    expect(res.headers['accept-ranges']).toBe('bytes');
    expect(res.headers['content-type']).toBe('video/mp4');
  });

  it('Range → 206 đúng byte', async () => {
    const res = await get(path.join(series, '3.mp4')).set('Range', 'bytes=4-7').buffer(true).parse((r, cb) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toBe('bytes 4-7/16');
    expect(res.body.toString()).toBe('4567');
  });

  it('cho đọc trong .dramacut/ (dotfolder)', async () => {
    expect((await get(path.join(series, '.dramacut', 'thumbs', 'E3.jpg'))).status).toBe(200);
  });

  it.each([
    ['ngoài folder', () => path.join(root, 'secret.txt')],
    ['..', () => `${series}/../secret.txt`],
    ['folder tên na ná', () => path.join(root, 'Phim2', 'x.mp4')],
    ['symlink trỏ ra ngoài', () => path.join(series, 'link.mp4')],
    ['chính folder gốc', () => series],
  ])('chặn %s → 403', async (_name, p) => {
    const res = await get(p());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN_PATH');
  });

  it('folder chữ Hàn: nhận cả đường dẫn NFC lẫn NFD, vẫn chặn file bên ngoài', async () => {
    const hangul = path.join(root, 'Video(영상)'.normalize('NFD'));
    await fs.mkdir(hangul);
    await fs.writeFile(path.join(hangul, '1.mp4'), 'x');
    for (const known of ['NFD', 'NFC']) {
      await request(app).put('/api/settings').send({ knownSeries: [hangul.normalize(known)] }).expect(200);
      for (const asked of ['NFD', 'NFC']) {
        expect((await get(path.join(hangul, '1.mp4').normalize(asked))).status).toBe(200);
        expect((await get(`${hangul.normalize(asked)}/../secret.txt`)).status).toBe(403);
      }
    }
  });

  it('đường dẫn mã hóa %2e%2e cũng bị chặn', async () => {
    const res = await request(app).get(`/api/media?path=${encodeURIComponent(series)}%2F%2e%2e%2Fsecret.txt`);
    expect(res.status).toBe(403);
  });

  it('đường dẫn tương đối hoặc thiếu → 400', async () => {
    expect((await get('Phim/3.mp4')).status).toBe(400);
    expect((await request(app).get('/api/media')).status).toBe(400);
  });

  it('file không tồn tại trong folder → 404', async () => {
    expect((await get(path.join(series, '9.mp4'))).status).toBe(404);
  });

  it('chưa đăng ký folder nào → chặn hết', async () => {
    await request(app).put('/api/settings').send({ knownSeries: [] });
    expect((await get(path.join(series, '3.mp4'))).status).toBe(403);
  });
});
