import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createEnvCheck, INSTALL_HINTS } from '../src/services/env-check.js';
import { createApp } from '../src/index.js';
import { tempDir } from './helpers.js';

const OUTPUT = {
  ffmpeg: 'ffmpeg version 9.0.2 Copyright (c) 2000-2026',
  ffprobe: 'ffprobe version 9.0.2 Copyright (c) 2007-2026',
  'whisper-cli': 'whisper.cpp version: 1.9.5',
  claude: '2.1.316 (Claude Code)',
};

// Máy giả: `installed` là các lệnh có trên PATH; `auth` là output của claude auth status
function fakeMachine({ installed = Object.keys(OUTPUT), auth = { loggedIn: true, subscriptionType: 'team' }, hang = [], model = true } = {}) {
  const calls = [];
  return {
    calls,
    which: async (cmd) => (installed.includes(cmd) ? `/opt/homebrew/bin/${cmd}` : null),
    fileSize: async () => (model ? 1_624_555_275 : null),
    run: async (bin, args) => {
      const cmd = bin.split('/').pop();
      calls.push(cmd);
      if (hang.includes(cmd)) throw Object.assign(new Error('timeout'), { killed: true });
      if (cmd === 'claude' && args[0] === 'auth') {
        if (auth instanceof Error) throw auth;
        return { stdout: JSON.stringify(auth), stderr: '' };
      }
      return { stdout: OUTPUT[cmd], stderr: '' };
    },
  };
}

describe('env-check', () => {
  it('đủ công cụ: phiên bản, model, Claude đã đăng nhập', async () => {
    const { tools } = await createEnvCheck(fakeMachine()).check({ whisperModel: '/m/ggml.bin' });
    expect(tools.ffmpeg).toMatchObject({ ok: true, version: '9.0.2' });
    expect(tools.ffprobe).toMatchObject({ ok: true, version: '9.0.2' });
    expect(tools.whisper).toMatchObject({ ok: true, version: '1.9.5' });
    expect(tools.whisperModel).toMatchObject({ ok: true, path: '/m/ggml.bin' });
    expect(tools.claude).toMatchObject({ ok: true, version: '2.1.316', loggedIn: true, plan: 'team' });
  });

  it('thiếu hết công cụ: ok=false kèm lệnh cài, không ném lỗi', async () => {
    const { tools } = await createEnvCheck(fakeMachine({ installed: [], model: false })).check({ whisperModel: '/m/x.bin' });
    expect(tools.ffmpeg).toEqual({ ok: false, reason: 'missing', hint: INSTALL_HINTS.ffmpeg });
    expect(tools.whisper.hint).toBe('brew install whisper-cpp');
    expect(tools.whisperModel).toMatchObject({ ok: false, reason: 'missing', hint: INSTALL_HINTS.whisperModel });
    expect(tools.claude).toMatchObject({ ok: false, hint: 'npm i -g @anthropic-ai/claude-code' });
  });

  it('Claude chưa đăng nhập → hướng dẫn claude auth login', async () => {
    const { tools } = await createEnvCheck(fakeMachine({ auth: { loggedIn: false } })).check({});
    expect(tools.claude).toMatchObject({ ok: true, loggedIn: false, hint: 'claude auth login' });
  });

  it('công cụ treo → reason timeout', async () => {
    const { tools } = await createEnvCheck(fakeMachine({ hang: ['ffmpeg'] })).check({});
    expect(tools.ffmpeg).toMatchObject({ ok: false, reason: 'timeout' });
    expect(tools.ffprobe.ok).toBe(true);
  });

  it('cache 60s, refresh bỏ qua cache', async () => {
    const machine = fakeMachine();
    let t = 0;
    const env = createEnvCheck({ ...machine, now: () => t });
    await env.check({});
    const n = machine.calls.length;
    t = 30_000;
    await env.check({});
    expect(machine.calls.length).toBe(n);
    await env.check({ refresh: true });
    expect(machine.calls.length).toBe(n * 2);
  });

  it('route /api/system/env truyền model đang chọn và cờ refresh', async () => {
    const seen = [];
    const app = createApp({ settingsDir: await tempDir(), envCheck: { check: async (o) => (seen.push(o), { tools: {} }) } });
    await request(app).get('/api/system/env?refresh=1').expect(200);
    expect(seen[0].refresh).toBe(true);
    expect(seen[0].whisperModel).toMatch(/models\/ggml-large-v3-turbo\.bin$/);
  });
});
