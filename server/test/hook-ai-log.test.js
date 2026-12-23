import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import log from '../src/services/hook-ai/usage-log.cjs';
import { mediaLog } from '../src/services/hook-ai/media-log.cjs';
import hf from '../src/services/hook-ai/higgs.cjs';
import catalog from '../src/services/hook-ai/catalog.json' with { type: 'json' };

const id = '11111111-2222-4333-8444-555555555555';
let dir;
beforeEach(async () => (dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hook-log-'))));
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

it('reads the token counts that both text tools report and never guesses', () => {
  const codex = [
    '{"type":"turn.started"}',
    '{"type":"turn.completed","usage":{"input_tokens":100,"cached_input_tokens":40,"output_tokens":5}}',
  ].join('\n');
  expect(log.tokens(codex, true)).toEqual({ input: 100, output: 5, cached: 40, total: 105 });
  expect(log.tokens('{"usage":{"input_tokens":7,"output_tokens":3}}', false).total).toBe(10);
  expect(log.tokens('{"usage":{"input_tokens":7,"output_tokens":3,"total_tokens":25}}', false).total).toBe(25);
  expect(log.tokens('plain text', true)).toBeNull();
  expect(log.tokens('{}', false)).toBeNull();
});
it('keeps one line per run, skips broken lines and reports each new one', async () => {
  const seen = vi.fn();
  log.configure(dir, seen);
  log.record({ kind: 'text', task: 'analysis' });
  await fs.appendFile(path.join(dir, 'usage.jsonl'), '{broken\n');
  log.record({ kind: 'text', task: 'ideas' });
  expect(log.read().map((x) => x.task)).toEqual(['analysis', 'ideas']);
  expect(seen).toHaveBeenCalledTimes(2);
  expect(log.labels(encodeURIComponent('{"film":"Phim\\nthử","name":"Hook 01"}'))).toEqual({
    film: 'Phim thử',
    name: 'Hook 01',
  });
  expect(log.labels('%')).toEqual({ film: '', name: '' });
});
it('gives each refund to one failed job', () => {
  const at = Date.parse('2026-12-23T16:00:00Z');
  const job = (n) => ({ id: n, type: 'video', price: 30, at: at + n });
  const refund = { action: 'refund', credits: 30, created_at: '2026-12-23T16:05:00Z', display_name: 'Kling' };
  const remote = [1, 2].map((n) => ({ id: n, status: 'nsfw', display_name: 'Kling' }));
  const rows = mediaLog([job(1), job(2)], remote, [refund]);
  expect(rows.map((x) => [x.state, x.reason, x.refunded])).toEqual([
    ['failed', 'nsfw', 30],
    ['failed', 'nsfw', 0],
  ]);
});
it('sends each model its own reference tags and explains a blocked video', async () => {
  const sent = [];
  let prompt = '';
  const call = async (args) => {
    const name = args.slice(0, 2).join(' ');
    if (name === 'generate cost') return { cost: { credits_exact: 30 } };
    if (name === 'account status') return { credits: 100 };
    if (name === 'upload create') return { upload_id: id };
    if (name === 'generate create') {
      sent.push(args);
      prompt = args[args.indexOf('--prompt') + 1];
      return [{ id }];
    }
    if (name === 'generate get') return { status: 'nsfw', created_at: new Date().toISOString() };
    if (name === 'account transactions')
      return { items: [{ action: 'refund', credits: 30, created_at: new Date().toISOString(), display_name: 'K' }] };
    throw Error(name);
  };
  const bridge = hf.createBridge({ catalog, dir, call, download: vi.fn() });
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const m = catalog.video.find((x) => x.id === 'kling_4_5_preview');
  const pick = (name) => m.parameters.find((p) => p.name === name);
  const { token } = await bridge.prepare({
    type: 'video',
    id: m.id,
    mode: 'refs',
    ratio: '9:16',
    duration: 12,
    res: pick('resolution')?.default ?? pick('mode')?.default ?? '1080p',
    images: [png],
    prompt: 'An is @image 1.',
    name: 'Hook 01',
  });
  await bridge.submit({ token, approved: 30 });
  expect(sent).toHaveLength(1);
  expect(prompt).toBe('An is <<<image_1>>>.');
  expect(await bridge.status(id)).toEqual({ state: 'failed', reason: 'nsfw', detail: '', refunded: 30 });
  const saved = JSON.parse(await fs.readFile(path.join(dir, 'jobs', id + '.json'), 'utf8'));
  expect(saved).toMatchObject({ model: m.id, name: 'Hook 01', state: 'failed', reason: 'nsfw' });
});
