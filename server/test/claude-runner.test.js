// F07: chạy Claude Code (bản giả fixtures/claude/fake-claude.js): tham số, cờ theo --help, log thô, timeout, hủy.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClaudeRunner, claudeArgs, escapeGlob, REPO_ROOT } from '../src/services/claude-runner.js';
import { FAKE_CLAUDE, fakeJob } from './helpers.js';

const calls = async (dir) => JSON.parse(await fs.readFile(path.join(dir, 'fake-args.json'), 'utf8'));

describe('claudeArgs', () => {
  it('chỉ cho ghi trong .dramacut (escape ký tự glob), cờ tùy chọn theo --help', () => {
    const cacheDir = '/Users/t/4. 🟢[실사]GD/Video(영상)/.dramacut';
    const args = claudeArgs({ prompt: '/drama-ua-cut JOB /x/job.json', cacheDir, flags: new Set(['--disallowedTools', '--strict-mcp-config']) });
    expect(args.slice(0, 2)).toEqual(['-p', '/drama-ua-cut JOB /x/job.json']);
    expect(args).toContain('Write(//Users/t/4. 🟢\\[실사\\]GD/Video(영상)/.dramacut/**)');
    expect(args).toContain('Edit(//Users/t/4. 🟢\\[실사\\]GD/Video(영상)/.dramacut/**)');
    expect(args).not.toContain('acceptEdits');
    // F14: chặn thêm Agent, ScheduleWakeup, Glob, Grep… (job chỉ Read + ghi trong .dramacut)
    expect(args.join(' ')).toContain('--disallowedTools Bash WebFetch WebSearch Agent Task Glob Grep ScheduleWakeup TodoWrite NotebookEdit --strict-mcp-config --max-turns 120');
    const bare = claudeArgs({ prompt: 'p', cacheDir, flags: new Set() });
    expect(bare).not.toContain('--strict-mcp-config');
    expect(bare).not.toContain('--disallowedTools');
    expect(escapeGlob('a*b?{c}!')).toBe('a\\*b\\?\\{c\\}\\!');
  });

  it('F12: CLI có --settings thì luật ghi đi qua JSON (đường dẫn có ") " không bị tách)', () => {
    const cacheDir = '/Users/t/GD/Video(영상) Batch/.dramacut';
    const args = claudeArgs({ prompt: 'p', cacheDir, flags: new Set(['--settings']) });
    expect(args.some((a) => a.startsWith('Write('))).toBe(false);
    const settings = JSON.parse(args[args.indexOf('--settings') + 1]);
    expect(settings.permissions.allow).toEqual(expect.arrayContaining(['Write(//Users/t/GD/Video(영상) Batch/.dramacut/**)', 'Edit(//Users/t/GD/Video(영상) Batch/.dramacut/**)']));
    expect(args[args.indexOf('--allowedTools') + 1]).toBe('Read');
    expect(args[args.indexOf('--allowedTools') + 2]).toBe('--settings');
  });

  it('thư mục chữ Hàn: cấp luật cho cả NFC lẫn NFD, thư mục ASCII không lặp luật', () => {
    const allow = (cacheDir) => {
      const args = claudeArgs({ prompt: 'p', cacheDir, flags: new Set(['--settings']) });
      return JSON.parse(args[args.indexOf('--settings') + 1]).permissions.allow;
    };
    const rules = (dir) => [`Write(/${dir}/**)`, `Edit(/${dir}/**)`];
    const dir = '/Users/t/Video(영상)/.dramacut';
    const both = [...rules(dir.normalize('NFC')), ...rules(dir.normalize('NFD'))].sort();
    expect(new Set(both).size).toBe(4);
    expect(allow(dir.normalize('NFD')).sort()).toEqual(both);
    expect(allow(dir.normalize('NFC')).sort()).toEqual(both);
    expect(allow('/Users/t/GD/.dramacut')).toEqual(rules('/Users/t/GD/.dramacut'));
  });

  it('F14: model, effort, system prompt chỉ thêm khi CLI có cờ', () => {
    const cacheDir = '/Users/t/GD/.dramacut';
    const all = new Set(['--model', '--effort', '--append-system-prompt']);
    const args = claudeArgs({ prompt: 'p', cacheDir, flags: all, model: 'sonnet', effort: 'medium', systemPrompt: '# JOB' });
    expect(args[args.indexOf('--model') + 1]).toBe('sonnet');
    expect(args[args.indexOf('--effort') + 1]).toBe('medium');
    expect(args[args.indexOf('--append-system-prompt') + 1]).toBe('# JOB');
    const old = claudeArgs({ prompt: 'p', cacheDir, flags: new Set(), model: 'sonnet', effort: 'medium', systemPrompt: '# JOB' });
    expect(old).not.toContain('--model');
    expect(old).not.toContain('--append-system-prompt');
  });
});

describe('createClaudeRunner', () => {
  it('chạy đúng cwd = repo, đẩy sự kiện, lưu stream thô', async () => {
    const { cacheDir, dir, jobFile } = await fakeJob([{ read: ['E1', 'E2'], view: ['E2'], plan: { x: 1 } }]);
    const events = [];
    const logFile = path.join(dir, 'claude.log.ndjson');
    const { result } = await createClaudeRunner({ bin: FAKE_CLAUDE }).run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir, logFile, timeoutMs: 10_000, onEvent: (e) => events.push(e) });
    expect(result).toMatchObject({ ok: true, marker: { ok: true, path: path.join(dir, 'plan.json') }, turns: 12 });
    expect(events.map((e) => e.kind)).toEqual(['init', 'read', 'read', 'view', 'write', 'say', 'result']);
    const [call] = await calls(dir);
    expect(await fs.realpath(call.cwd)).toBe(await fs.realpath(REPO_ROOT));
    expect(call.args).toContain('--strict-mcp-config');
    const log = (await fs.readFile(logFile, 'utf8')).trim().split('\n');
    expect(JSON.parse(log[0])).toMatchObject({ type: 'dramacut', prompt: `/drama-ua-cut JOB ${jobFile}` });
    expect(log).toContain('dòng không phải JSON');
    expect(JSON.parse(log.at(-1)).type).toBe('result');
  });

  it('dòng dài vắt nhiều chunk: chữ Việt/emoji không vỡ', async () => {
    const { cacheDir, dir, jobFile } = await fakeJob([{ big: true, plan: { x: 1 } }]);
    const events = [];
    const logFile = path.join(dir, 'claude.log.ndjson');
    await createClaudeRunner({ bin: FAKE_CLAUDE }).run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir, logFile, onEvent: (e) => events.push(e) });
    const log = await fs.readFile(logFile, 'utf8');
    expect(log).not.toContain('\uFFFD');
    expect(events.find((e) => e.kind === 'say').text.startsWith('Đọc thoại 🟢 ầ')).toBe(true);
  });

  it('thiếu claude → CLAUDE_MISSING; thiếu cờ bắt buộc → CLAUDE_FLAGS', async () => {
    const { cacheDir, jobFile } = await fakeJob([{}]);
    await expect(createClaudeRunner({ bin: '/không/có/claude' }).run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir })).rejects.toMatchObject({ code: 'CLAUDE_MISSING' });
    const old = createClaudeRunner({ bin: FAKE_CLAUDE, help: async () => '--output-format --verbose' });
    await expect(old.run({ prompt: 'p', cacheDir })).rejects.toMatchObject({ code: 'CLAUDE_FLAGS', message: expect.stringContaining('--add-dir') });
  });

  it('thoát không có result: lỗi kèm stderr', async () => {
    const { cacheDir, jobFile } = await fakeJob([{ crash: true }]);
    await expect(createClaudeRunner({ bin: FAKE_CLAUDE }).run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir })).rejects.toMatchObject({ code: 'CLAUDE_FAILED', message: expect.stringContaining('boom') });
  });

  it('chưa đăng nhập: result.auth', async () => {
    const { cacheDir, jobFile } = await fakeJob([{ auth: true }]);
    const { result } = await createClaudeRunner({ bin: FAKE_CLAUDE }).run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir });
    expect(result).toMatchObject({ ok: false, auth: true });
  });

  it('quá timeout → CLAUDE_TIMEOUT; hủy → AbortError (tiến trình bị dừng)', async () => {
    const { cacheDir, jobFile } = await fakeJob([{ hang: true, read: ['E1'] }]);
    const runner = createClaudeRunner({ bin: FAKE_CLAUDE, killGraceMs: 200 });
    await expect(runner.run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir, timeoutMs: 300 })).rejects.toMatchObject({ code: 'CLAUDE_TIMEOUT' });
    const ctl = new AbortController();
    const p = runner.run({ prompt: `/drama-ua-cut JOB ${jobFile}`, cacheDir, signal: ctl.signal, onEvent: (e) => e.kind === 'read' && ctl.abort() });
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
});
