import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';
import { toolEnv } from '../src/config.js';

const dirs = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

// Thư mục tạm tự dọn sau mỗi test
export async function tempDir(prefix = 'dramacut-') {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

// env-check giả: test route không chạy công cụ thật
export const fakeEnvCheck = (result = { tools: {}, checkedAt: 'x' }) => ({ check: async (opts) => ({ ...result, opts }) });

// Test cần ffmpeg thật thì bỏ qua trên máy chưa cài
export const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { env: toolEnv(), stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

// Clip mẫu 4.2s 144×256 24 fps: 0.2s đen đầu, 3s hình động, 1s đứng hình cuối, có tiếng suốt
export function makeClip(dir) {
  const out = path.join(dir, 'clip.mp4');
  execFileSync('ffmpeg', [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=144x256:r=24:d=0.2', '-f', 'lavfi', '-i', 'testsrc2=s=144x256:r=24:d=3',
    '-f', 'lavfi', '-i', 'sine=f=440:d=4.2',
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0,tpad=stop_mode=clone:stop_duration=1[v]',
    '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', out,
  ], { env: toolEnv() });
  return out;
}
