#!/usr/bin/env node
// Claude Code giả cho test F07: in stream-json giống bản thật (2.1.x) theo kịch bản trong
// <jobDir>/fake-scenario.json, ghi plan.json, ghi lại tham số vào <jobDir>/fake-args.json.
// Kịch bản: { attempts: [{ read, view, plan, marker: 'ok'|'fail'|'none', reason, auth, hang, crash, subtype, big }] };
// big: một câu nói ~300 KB chữ Việt + emoji (vắt qua nhiều chunk của pipe);
// lần 0 = JOB, lần 1 = JOB … FIX …; byCall: true thì lần thứ n của tiến trình = attempts[n] (F15: nhiều lượt TASKS=…);
// files: { 'hooks.pick.json': [...] } ghi thêm file vào jobDir
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log(`Usage: claude [options] [command] [prompt]
  -p, --print  --output-format <format>  --verbose  --add-dir <directories...>  --permission-mode <mode>
  --allowedTools, --allowed-tools <tools...>  --disallowedTools <tools...>  --strict-mcp-config
  --model <model>  --effort <level>  --append-system-prompt <prompt>`);
  process.exit(0);
}

const prompt = args[args.indexOf('-p') + 1];
// Hai dạng prompt: trước F14 "/drama-ua-cut JOB <job.json> [FIX <errors.json>]",
// từ F14 "JOB job=<job.json> digest=<digest.md> jobDir=<dir> [FIX <errors.json>]" (luật nằm trong --append-system-prompt)
const m = /^\/drama-ua-cut JOB (.+?)(?: FIX (.+))?$/.exec(prompt) ?? /^JOB job=(.+?) digest=.+? jobDir=.+?(?: TASKS=\S+)?(?: picks=.+?)?(?: FIX (.+))?$/.exec(prompt);
const jobDir = path.dirname(m[1]);
const cacheDir = path.dirname(path.dirname(jobDir));
const argsFile = path.join(jobDir, 'fake-args.json');
const calls = fs.existsSync(argsFile) ? JSON.parse(fs.readFileSync(argsFile, 'utf8')) : [];
calls.push({ args, cwd: process.cwd() });
fs.writeFileSync(argsFile, JSON.stringify(calls));

const scenario = JSON.parse(fs.readFileSync(path.join(jobDir, 'fake-scenario.json'), 'utf8'));
const a = scenario.attempts[scenario.byCall ? calls.length - 1 : m[2] ? 1 : 0] ?? {};
const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
const tool = (name, input) => out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `t${Math.random()}`, name, input }] }, session_id: 's' });

out({ type: 'system', subtype: 'init', cwd: process.cwd(), model: 'claude-fake', claude_code_version: '2.1.316', session_id: 's' });
if (a.crash) {
  process.stderr.write('boom: lỗi giả\n');
  process.exit(2);
}
if (a.auth) {
  out({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login', num_turns: 0, total_cost_usd: 0, duration_ms: 5, permission_denials: [] });
  process.exit(1);
}
process.stdout.write('dòng không phải JSON\n');
if (a.big) out({ type: 'assistant', message: { content: [{ type: 'text', text: 'Đọc thoại 🟢 ầ ' .repeat(20_000) }] } });
for (const ep of a.read ?? []) tool('Read', { file_path: path.join(cacheDir, 'episodes', `${ep}.json`) });
for (const ep of a.view ?? []) tool('Read', { file_path: path.join(cacheDir, 'sheets', `${ep}_1.jpg`) });
if (a.hang) setInterval(() => {}, 1000);
else {
  const planFile = path.join(jobDir, 'plan.json');
  if (a.plan !== undefined) {
    fs.writeFileSync(planFile, typeof a.plan === 'string' ? a.plan : JSON.stringify(a.plan, null, 2));
    tool('Write', { file_path: planFile, content: '…' });
  }
  for (const [name, data] of Object.entries(a.files ?? {})) fs.writeFileSync(path.join(jobDir, name), JSON.stringify(data));
  out({ type: 'assistant', message: { content: [{ type: 'text', text: 'Đã lên plan B1.\nChi tiết…' }] } });
  const marker = a.marker === 'fail' ? `PLAN_FAIL ${a.reason ?? ''}` : a.marker === 'none' ? '' : `PLAN_OK ${planFile}`;
  const isError = Boolean(a.subtype && a.subtype !== 'success');
  out({ type: 'result', subtype: a.subtype ?? 'success', is_error: isError, result: `Xong.\n${marker}`, num_turns: 12, total_cost_usd: 0.5, duration_ms: 1234, permission_denials: [] });
  // exitCode thay vì exit(): pipe ghi bất đồng bộ, exit() sớm làm mất phần cuối của dòng dài
  process.exitCode = isError ? 1 : 0;
}
