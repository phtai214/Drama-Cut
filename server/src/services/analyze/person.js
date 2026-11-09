// Tìm người + mặt cho ảnh ref nhân vật Hook Lab (F16): CLI Swift dùng Vision (server/tools/person.swift), tự biên
// dịch một lần vào server/tools/.bin/ như dc-faces (thử lần lượt SDK khi bộ công cụ lệch phiên bản).
// Không có swiftc / không phải macOS / lỗi → null, nơi gọi cắt theo khung dự phòng.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolEnv } from '../../config.js';
import { sdkCandidates } from './faces.js';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tools');
const COMPILE_MS = 180_000;
const RUN_MS = 60_000;

const exec = (cmd, args, timeout) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout, env: toolEnv(), maxBuffer: 16 << 20 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
});

export function createPersonDetector({ src = path.join(TOOLS, 'person.swift'), bin = path.join(TOOLS, '.bin', 'dc-person'), platform = process.platform, run = exec, sdks = sdkCandidates } = {}) {
  let ready = null;

  async function build() {
    if (platform !== 'darwin') return false;
    const [s, b] = await Promise.all([fs.stat(src).catch(() => null), fs.stat(bin).catch(() => null)]);
    if (!s) return false;
    if (b && b.mtimeMs >= s.mtimeMs) return true;
    await fs.mkdir(path.dirname(bin), { recursive: true });
    for (const sdk of [null, ...(await sdks())]) {
      try {
        await run('swiftc', ['-O', ...(sdk ? ['-sdk', sdk] : []), src, '-o', bin], COMPILE_MS);
        return true;
      } catch {
        // thử SDK kế tiếp
      }
    }
    return false;
  }

  // files → [{ w, h, people: [[x,y,w,h,conf]], faces: [[x,y,w,h,conf]] }] hoặc null
  return async function detect(files) {
    ready ??= build().catch(() => false);
    if (!(await ready) || !files.length) return null;
    try {
      return JSON.parse(await run(bin, files, RUN_MS));
    } catch {
      return null;
    }
  };
}
