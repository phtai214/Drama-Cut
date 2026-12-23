import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import hf from '../src/services/hook-ai/higgs.cjs';
import catalog from '../src/services/hook-ai/catalog.json' with { type: 'json' };
import { hookAiRoutes } from '../src/routes/hook-ai.js';
let dir, cost, balance, call, bridge, download;
const image = {
  type: 'image',
  id: 'nano_banana_3',
  ratio: '3:2',
  res: '2k',
  mode: 'refs',
  images: [],
  prompt: 'A blue key.',
};
const video = {
  type: 'video',
  id: 'seedance_2_5',
  mode: 'refs',
  ratio: '16:9',
  duration: 12,
  res: '1080p',
  images: [],
  prompt: 'Use @image 1.',
};
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dramacut-api-'));
  cost = 2;
  balance = 3;
  call = vi.fn(async (args) => {
    switch (args.slice(0, 2).join(' ')) {
      case 'generate cost':
        return { cost: { credits_exact: cost } };
      case 'account status':
        return { credits: balance };
      case 'upload create':
        return { upload_id: randomUUID() };
      case 'generate create':
        return [{ id: randomUUID() }];
      case 'generate get':
        return { status: 'completed', result_url: 'https://example.org/still.png', credits_used: 1 };
      default:
        throw Error('Unexpected command');
    }
  });
  download = vi.fn(async (_url, dir, id) => {
    const file = id + '.png';
    await fs.writeFile(path.join(dir, file), 'test');
    return { file };
  });
  bridge = hf.createBridge({ catalog, dir, download, call });
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));
const creates = () => call.mock.calls.filter(([args]) => args[1] === 'create' && args[0] === 'generate');
it('requires exact, unexpired, one-use approval and a second price check', async () => {
  const { token } = await bridge.prepare(image);
  expect(creates()).toHaveLength(0);
  await expect(bridge.submit({ token, approved: 3 })).rejects.toThrow('expired');
  cost = 4;
  expect(await bridge.submit({ token, approved: 2 })).toEqual({ error: 'changed', cost: 4 });
  await expect(bridge.submit({ token, approved: 2 })).rejects.toThrow('expired');
  const p = await bridge.prepare(image);
  expect(await bridge.submit({ token: p.token, approved: p.cost })).toEqual({ error: 'balance' });
  expect(creates()).toHaveLength(0);
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const expired = await bridge.prepare(image);
    vi.setSystemTime(Date.now() + 61000);
    await expect(bridge.submit({ token: expired.token, approved: 4 })).rejects.toThrow('expired');
  } finally {
    vi.useRealTimers();
  }
});
it('recovers after restart, caches output and wires generated images and motion clips', async () => {
  const { token } = await bridge.prepare(image);
  const { id } = await bridge.submit({ token, approved: 2 });
  await expect(bridge.submit({ token, approved: 2 })).rejects.toThrow('expired');
  expect(creates()).toHaveLength(1);
  const resumed = hf.createBridge({ catalog, dir, download, call });
  const status = await resumed.status(id);
  expect(status).toEqual({ state: 'done', cost: 1, url: '/api/hook-ai/assets/' + id + '.png' });
  expect(await resumed.status(id)).toEqual(status);
  expect(download).toHaveBeenCalledTimes(1);
  const clip = new Blob(['0000ftypmp420000']);
  await resumed.prepare({ ...video, images: [{ job: id }], prompt: 'Use @image 1 with @video 1.' }, [clip]);
  const args = call.mock.calls.at(-1)[0];
  expect(args).toContain('--video-references');
  expect(args[args.indexOf('--image-references') + 1]).toBe(id);
  expect(creates()).toHaveLength(1);
  await resumed.prepare({
    ...video,
    mode: 'frames',
    images: [{ job: id }, { job: id }],
    prompt: 'From @image 1 to @image 2.',
  });
  expect(call.mock.calls.at(-1)[0]).toEqual(expect.arrayContaining(['--start-image', '--end-image', 'omni_reference']));
});
it('rejects dangling tokens and incorrect media types before upload', async () => {
  await expect(bridge.prepare({ ...image, sheet: true })).rejects.toThrow('mapping');
  await expect(bridge.prepare(video)).rejects.toThrow('mapping');
  await expect(bridge.prepare({ ...video, prompt: '@video 1' }, [new Blob(['wrong'])])).rejects.toThrow('format');
  expect(call).not.toHaveBeenCalled();
});
it('requires the local Studio origin and app header for chargeable actions', async () => {
  const app = express();
  app.use(hookAiRoutes({ settingsDir: dir }));
  await request(app).get('/usage').expect(403);
  await request(app).post('/hf/run').set('X-Hook-Lab', 'studio').send({}).expect(403);
  await request(app)
    .post('/hf/run')
    .set('X-Hook-Lab', 'studio')
    .set('Origin', 'https://example.org')
    .send({})
    .expect(403);
});

it('quotes internally and deduplicates direct generation even with simultaneous clicks', async () => {
  const input = { ...image, requestId: randomUUID() };
  const [a, b] = await Promise.all([bridge.generate(input), bridge.generate(input)]);
  expect(a.id).toBeTruthy();
  expect(a.cost).toBe(2);
  expect(a).toEqual(b);
  expect(creates()).toHaveLength(1);
  cost = 4;
  expect(await bridge.generate({ ...input, requestId: randomUUID() })).toMatchObject({ error: 'balance' });
  expect(creates()).toHaveLength(1);
});
it('selects the five-hour session before the weekly limit for both providers', async () => {
  const { gemini, sessionFirst } = await import('../src/services/hook-ai/usage.cjs').then((m) => m.default);
  expect(
    gemini({
      command: {
        data: {
          groups: [
            {
              name: 'Gemini',
              buckets: [
                { window: 'weekly', remaining_fraction: 0.55 },
                { window: '5h', remaining_fraction: 0.71 },
              ],
            },
          ],
        },
      },
    }).percent,
  ).toBe(71);
  expect(
    sessionFirst([
      { minutes: 10080, left: 33 },
      { minutes: 300, left: 91 },
    ])[0].left,
  ).toBe(91);
});

it('runs a multipart video with image and motion refs directly after the server checks the cost', async () => {
  const { id } = await bridge.generate({ ...image, requestId: randomUUID() });
  await bridge.status(id);
  const app = express();
  const connectors = {
    hf: { createBridge: () => bridge },
    film: { analyze() {}, status() {} },
    editor: { writeHook() {} },
    download,
  };
  app.use(hookAiRoutes({ settingsDir: dir, connectors }));
  const data = { ...video, requestId: randomUUID(), images: [{ job: id }], prompt: 'Follow @image 1 and @video 1.' };
  const result = await request(app)
    .post('/hf/generate')
    .set('Host', '127.0.0.1')
    .set('Origin', 'http://127.0.0.1')
    .set('X-Hook-Lab', 'studio')
    .field('settings', JSON.stringify(data))
    .attach('clip', Buffer.from('0000ftypmp420000'), 'ref.mp4')
    .expect(200);
  expect(result.body.id).toBeTruthy();
  expect(creates()).toHaveLength(2);
  expect(creates().at(-1)[0]).toEqual(expect.arrayContaining(['--video-references', '--image-references', id]));
});
