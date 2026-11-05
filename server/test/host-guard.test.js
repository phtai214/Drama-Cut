import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { isLocalHost, isLocalOrigin } from '../src/host-guard.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

describe('host guard (chống DNS rebinding / CSRF)', () => {
  it('nhận Host / Origin của máy này, mọi cổng', () => {
    for (const h of ['127.0.0.1:4317', 'localhost:5173', '[::1]:4317', 'LOCALHOST']) expect(isLocalHost(h)).toBe(true);
    for (const h of ['evil.com', 'evil.com:4317', '127.0.0.1.evil.com', undefined]) expect(isLocalHost(h)).toBe(false);
    for (const o of ['http://127.0.0.1:5173', 'http://localhost:4317', 'http://[::1]:5173']) expect(isLocalOrigin(o)).toBe(true);
    for (const o of ['https://evil.com', 'null', 'not a url']) expect(isLocalOrigin(o)).toBe(false);
  });

  it('API trả 403 khi Host hoặc Origin lạ', async () => {
    const app = createApp({ settingsDir: await tempDir(), envCheck: fakeEnvCheck() });
    expect((await request(app).get('/api/health')).status).toBe(200);
    const host = await request(app).get('/api/health').set('Host', 'evil.com');
    expect(host.status).toBe(403);
    expect(host.body.code).toBe('BAD_HOST');
    const origin = await request(app).put('/api/settings').set('Origin', 'https://evil.com').send({ editor: 'x' });
    expect(origin.status).toBe(403);
    expect(origin.body.code).toBe('BAD_ORIGIN');
    expect((await request(app).get('/api/health').set('Origin', 'http://127.0.0.1:5173')).status).toBe(200);
  });

  it('phục vụ web đã build khi có dist', async () => {
    const dist = await tempDir();
    await fs.writeFile(path.join(dist, 'index.html'), '<!doctype html><title>DramaCut</title>');
    const app = createApp({ settingsDir: await tempDir(), envCheck: fakeEnvCheck(), webDist: dist });
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('DramaCut');
  });
});
