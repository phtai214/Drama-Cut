import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

const appIn = (dir, extra = {}) => createApp({ settingsDir: dir, envCheck: fakeEnvCheck(), ...extra });

describe('/api/settings', () => {
  it('chưa có file → mặc định, stored=false, model Whisper trỏ vào thư mục app', async () => {
    const dir = await tempDir();
    const res = await request(appIn(dir)).get('/api/settings');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ lang: 'vi', theme: 'system', display: 'glass', density: 'comfy', stored: false, claudeTimeoutMin: 15 });
    expect(res.body.whisperModel).toBe(path.join(dir, 'models', 'ggml-large-v3-turbo.bin'));
  });

  it('PUT lưu xuống đĩa, app mới đọc lại được', async () => {
    const dir = await tempDir();
    const put = await request(appIn(dir)).put('/api/settings').send({ editor: ' trace ', theme: 'dark', quotas: [{ title: 'Gold Digger', target: 4 }] });
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject({ editor: 'trace', theme: 'dark', stored: true });

    const disk = JSON.parse(await fs.readFile(path.join(dir, 'settings.json'), 'utf8'));
    expect(disk.quotas).toEqual([{ title: 'Gold Digger', target: 4 }]);
    expect(disk.stored).toBeUndefined();

    const again = await request(appIn(dir)).get('/api/settings');
    expect(again.body).toMatchObject({ editor: 'trace', theme: 'dark', stored: true });
  });

  it('F12: số lượt Claude 30–300 (mặc định 120), bật/tắt thông báo', async () => {
    const dir = await tempDir();
    const app = appIn(dir);
    expect((await request(app).get('/api/settings')).body).toMatchObject({ claudeMaxTurns: 120, notifyDone: true, whisperThreads: 4 });
    expect((await request(app).put('/api/settings').send({ whisperThreads: 9 })).status).toBe(400);
    expect((await request(app).put('/api/settings').send({ claudeMaxTurns: 20 })).status).toBe(400);
    expect((await request(app).put('/api/settings').send({ claudeMaxTurns: 200, notifyDone: false })).body).toMatchObject({ claudeMaxTurns: 200, notifyDone: false });
  });

  it('PUT sai kiểu → 400 VALIDATION, liệt kê trường, không ghi gì', async () => {
    const dir = await tempDir();
    const res = await request(appIn(dir)).put('/api/settings').send({ theme: 'pink', transparency: 140, lang: 'ko', unknown: 1 });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION' });
    expect(res.body.fields.sort()).toEqual(['theme', 'transparency', 'unknown']);
    await expect(fs.access(path.join(dir, 'settings.json'))).rejects.toThrow();
  });

  it('JSON hỏng trong body → 400 BAD_JSON', async () => {
    const res = await request(appIn(await tempDir())).put('/api/settings').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_JSON');
  });

  it('file settings hỏng → dùng mặc định và giữ bản sao lưu, không xóa', async () => {
    const dir = await tempDir();
    await fs.writeFile(path.join(dir, 'settings.json'), '{not json');
    const res = await request(appIn(dir)).get('/api/settings');
    expect(res.body).toMatchObject({ lang: 'vi', stored: false });
    const files = await fs.readdir(dir);
    const backup = files.find((f) => f.startsWith('settings.json.bak-'));
    expect(await fs.readFile(path.join(dir, backup), 'utf8')).toBe('{not json');
  });

  it('giá trị lạ trong file (sửa tay) → bỏ trường đó, giữ phần đúng', async () => {
    const dir = await tempDir();
    await fs.writeFile(path.join(dir, 'settings.json'), JSON.stringify({ theme: 'neon', lang: 'en', claudeTimeoutMin: 999 }));
    const res = await request(appIn(dir)).get('/api/settings');
    expect(res.body).toMatchObject({ theme: 'system', lang: 'en', claudeTimeoutMin: 15 });
  });

  it('nhiều PUT cùng lúc không mất trường nào', async () => {
    const dir = await tempDir();
    const app = appIn(dir);
    await Promise.all([
      request(app).put('/api/settings').send({ editor: 'trace' }),
      request(app).put('/api/settings').send({ theme: 'dark' }),
      request(app).put('/api/settings').send({ density: 'compact' }),
    ]);
    const disk = JSON.parse(await fs.readFile(path.join(dir, 'settings.json'), 'utf8'));
    expect(disk).toMatchObject({ editor: 'trace', theme: 'dark', density: 'compact' });
  });

  it('PUT phát sự kiện SSE settings', async () => {
    const sent = [];
    const hub = { handler: () => {}, broadcast: (type, data) => sent.push([type, data.theme]) };
    await request(appIn(await tempDir(), { hub })).put('/api/settings').send({ theme: 'light' });
    expect(sent).toEqual([['settings', 'light']]);
  });

  it('route API lạ → 404 dạng {error, code}', async () => {
    const res = await request(appIn(await tempDir())).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
