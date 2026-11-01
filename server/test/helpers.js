import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';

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
