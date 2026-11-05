#!/usr/bin/env node
// Kiểm tra máy trước khi chạy DramaCut Studio (F12). Chỉ đọc, không cài gì: mỗi dòng ✓ / ✗ kèm lệnh sửa.
// Dùng lại env-check của server (cùng kết quả với màn Cài đặt › Công cụ). Chạy: npm run doctor
//   --json   in JSON (cho test / script khác)
// Mã thoát: 0 = đủ để chạy app (có thể còn mục tùy chọn thiếu), 1 = thiếu thứ bắt buộc.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createEnvCheck, INSTALL_HINTS } from '../server/src/services/env-check.js';
import { createSettingsService } from '../server/src/services/settings.js';
import { appSupportDir } from '../server/src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE_MIN = 22;

// → [{ id, ok, required, label, detail, fix }]
export async function diagnose({ envCheck = createEnvCheck(), settings = createSettingsService(appSupportDir()), nodeVersion = process.versions.node, root = ROOT } = {}) {
  const items = [];
  const add = (id, ok, { required = true, label, detail = '', fix = '' }) => items.push({ id, ok, required, label, detail, fix: ok ? '' : fix });

  const major = Number(nodeVersion.split('.')[0]);
  add('node', major >= NODE_MIN, { label: 'Node.js', detail: `v${nodeVersion}`, fix: 'brew install node' });
  const hasModules = await fs.access(path.join(root, 'node_modules', 'express')).then(() => true, () => false);
  add('deps', hasModules, { label: 'Thư viện (npm install)', fix: 'npm install' });

  const s = await settings.get();
  const { tools } = await envCheck.check({ whisperModel: s.whisperModel, refresh: true });
  const tool = (id, label, required = true) => {
    const t = tools[id] ?? {};
    add(id, Boolean(t.ok), { required, label, detail: t.version ?? t.path ?? '', fix: t.hint ?? INSTALL_HINTS[id] ?? '' });
  };
  tool('ffmpeg', 'ffmpeg');
  tool('ffprobe', 'ffprobe');
  // Whisper chỉ cần khi phim thiếu SRT: thiếu vẫn chạy được app
  tool('whisper', 'whisper-cli (khi thiếu SRT)', false);
  tool('whisperModel', 'Model Whisper large-v3-turbo', false);
  const c = tools.claude ?? {};
  add('claude', Boolean(c.ok), { label: 'Claude Code', detail: c.version ?? '', fix: c.hint ?? INSTALL_HINTS.claude });
  if (c.ok) add('claudeLogin', c.loggedIn === true, { label: 'Claude Code đã đăng nhập', detail: c.plan ?? '', fix: INSTALL_HINTS.claudeLogin });

  // Thư mục xuất mặc định phải ghi được (Premiere đọc XML từ đây)
  const out = s.outputRoot;
  // Chưa có thư mục thì xét thư mục cha gần nhất (app tự tạo khi Xuất); không tạo gì ở đây
  let probe = out;
  while (!(await fs.access(probe).then(() => true, () => false)) && path.dirname(probe) !== probe) probe = path.dirname(probe);
  const writable = await fs.access(probe, fs.constants.W_OK).then(() => true, () => false);
  add('output', writable, { label: 'Thư mục xuất ghi được', detail: out, fix: `Kiểm tra quyền ghi: ${out}` });
  return items;
}

function print(items) {
  const green = (s) => `\x1b[32m${s}\x1b[0m`;
  const red = (s) => `\x1b[31m${s}\x1b[0m`;
  const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
  console.log('DramaCut Studio · kiểm tra máy\n');
  for (const it of items) {
    const mark = it.ok ? green('✓') : it.required ? red('✗') : yellow('!');
    console.log(`  ${mark} ${it.label}${it.detail ? `  ${it.detail}` : ''}`);
    if (!it.ok && it.fix) console.log(`      → ${it.fix}`);
  }
  const missing = items.filter((i) => !i.ok && i.required);
  console.log(missing.length ? `\n${red(`Thiếu ${missing.length} mục bắt buộc.`)} Chạy lệnh → ở trên rồi mở lại.` : `\n${green('Đủ để chạy.')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const items = await diagnose();
  if (process.argv.includes('--json')) console.log(JSON.stringify(items, null, 2));
  else print(items);
  process.exit(items.some((i) => !i.ok && i.required) ? 1 : 0);
}
