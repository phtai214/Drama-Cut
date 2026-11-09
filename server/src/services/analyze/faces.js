// Nhận diện mặt cho thumbnail/poster (nợ F06): gọi CLI Swift nhỏ dùng Vision của macOS (server/tools/faces.swift),
// tự biên dịch một lần vào server/tools/.bin/. Không có swiftc / không phải macOS / biên dịch lỗi → trả null và
// chấm điểm như cũ (nét, tương phản, sáng vừa). Bộ công cụ Swift có thể lệch phiên bản với SDK mặc định
// (Command Line Tools cập nhật lệch nhau), nên thử lần lượt các SDK có trên máy.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolEnv } from '../../config.js';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tools');
const SDK_DIRS = ['/Library/Developer/CommandLineTools/SDKs', '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs'];
const COMPILE_MS = 120_000;
const RUN_MS = 60_000;

const exec = (cmd, args, timeout) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout, env: toolEnv(), maxBuffer: 16 << 20 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
});

// SDK có số phiên bản, mới trước: "MacOSX26.5.sdk" > "MacOSX26.sdk"
export async function sdkCandidates() {
  const out = [];
  for (const dir of SDK_DIRS) {
    const names = (await fs.readdir(dir).catch(() => [])).filter((n) => /^MacOSX\d[\d.]*\.sdk$/.test(n));
    const ver = (n) => n.match(/\d+/g).map(Number);
    names.sort((a, b) => {
      const [x, y] = [ver(a), ver(b)];
      for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0);
      return 0;
    });
    out.push(...names.map((n) => path.join(dir, n)));
  }
  return out;
}

export function createFaceDetector({ src = path.join(TOOLS, 'faces.swift'), bin = path.join(TOOLS, '.bin', 'dc-faces'), platform = process.platform, run = exec } = {}) {
  let ready = null;

  async function build() {
    if (platform !== 'darwin') return false;
    const [s, b] = await Promise.all([fs.stat(src).catch(() => null), fs.stat(bin).catch(() => null)]);
    if (!s) return false;
    if (b && b.mtimeMs >= s.mtimeMs) return true;
    await fs.mkdir(path.dirname(bin), { recursive: true });
    for (const sdk of [null, ...(await sdkCandidates())]) {
      try {
        await run('swiftc', ['-O', ...(sdk ? ['-sdk', sdk] : []), src, '-o', bin], COMPILE_MS);
        return true;
      } catch {
        // thử SDK kế tiếp
      }
    }
    return false;
  }

  // files: ảnh contact sheet; → mỗi ảnh một mảng (cols×rows) tỉ lệ diện tích mặt lớn nhất trên ô (0..1), hoặc null
  return async function detect(files, { cols, rows }) {
    ready ??= build().catch(() => false);
    if (!(await ready) || !files.length) return null;
    try {
      const raw = JSON.parse(await run(bin, [String(cols), String(rows), ...files], RUN_MS));
      return raw.map((cells) => cells.map((a) => Math.min(1, a * cols * rows)));
    } catch {
      return null;
    }
  };
}
