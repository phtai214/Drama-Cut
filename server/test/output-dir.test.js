// Thư mục xuất: mặc định, tạo khi đổi, từ chối khi không ghi được, chọn định dạng, mở Finder đúng thư mục.
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index.js';
import { createSettingsService } from '../src/services/settings.js';
import { fakeEnvCheck, tempDir } from './helpers.js';

async function setup({ reveal = async () => {} } = {}) {
  const dir = await tempDir();
  const outputRoot = path.join(dir, 'claude_output');
  const settings = createSettingsService(dir, { outputRoot });
  return { dir, outputRoot, app: createApp({ settings, envCheck: fakeEnvCheck(), reveal }) };
}

describe('outputRoot', () => {
  it('defaults to the ASCII claude_output folder and XML + SRT, without touching the disk', async () => {
    const { app, outputRoot } = await setup();
    const res = await request(app).get('/api/settings');
    expect(res.body).toMatchObject({ outputRoot, exportFormats: ['xml', 'srt'] });
    await expect(fs.access(outputRoot)).rejects.toThrow();
  });

  it('PUT a new folder creates it (trailing slash trimmed)', async () => {
    const { app, dir } = await setup();
    const next = path.join(dir, 'Exports', 'GD');
    const res = await request(app).put('/api/settings').send({ outputRoot: `${next}/` });
    expect(res.status).toBe(200);
    expect(res.body.outputRoot).toBe(next);
    expect((await fs.stat(next)).isDirectory()).toBe(true);
  });

  it('unwritable folder → 400 notWritable, old value kept', async () => {
    const { app, dir, outputRoot } = await setup();
    const locked = path.join(dir, 'locked');
    await fs.mkdir(locked, { mode: 0o500 });
    const res = await request(app).put('/api/settings').send({ outputRoot: path.join(locked, 'out') });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION', fields: ['outputRoot'], reason: 'notWritable' });
    expect((await request(app).get('/api/settings')).body.outputRoot).toBe(outputRoot);
  });

  it('relative path → 400', async () => {
    const { app } = await setup();
    const res = await request(app).put('/api/settings').send({ outputRoot: 'Downloads/out' });
    expect(res.body.fields).toEqual(['outputRoot']);
  });
});

describe('exportFormats', () => {
  it('keeps a canonical order and needs XML or EDL', async () => {
    const { app } = await setup();
    expect((await request(app).put('/api/settings').send({ exportFormats: ['srt', 'edl', 'xml', 'edl'] })).body.exportFormats).toEqual(['xml', 'edl', 'srt']);
    for (const bad of [['srt'], [], ['mov'], 'xml']) {
      expect((await request(app).put('/api/settings').send({ exportFormats: bad })).status, JSON.stringify(bad)).toBe(400);
    }
  });
});

describe('POST /api/system/reveal', () => {
  it('opens only the configured output folder, creating it first', async () => {
    const opened = [];
    const { app, outputRoot } = await setup({ reveal: async (d) => opened.push(d) });
    const res = await request(app).post('/api/system/reveal').send({ path: '/etc' });
    expect(res.body).toEqual({ path: outputRoot });
    expect(opened).toEqual([outputRoot]);
    expect((await fs.stat(outputRoot)).isDirectory()).toBe(true);
  });

  it('Finder failure → 500 REVEAL_FAILED', async () => {
    const { app } = await setup({ reveal: async () => { throw new Error('x'); } });
    expect((await request(app).post('/api/system/reveal')).body.code).toBe('REVEAL_FAILED');
  });
});
