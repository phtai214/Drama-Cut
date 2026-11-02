// Thư mục xuất (settings.outputRoot): tạo khi cần, kiểm ghi được, mở trong Finder.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';

export async function ensureWritableDir(dir) {
  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.access(dir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export const revealInFinder = (dir) =>
  new Promise((resolve, reject) => execFile('open', [dir], { timeout: 10_000 }, (err) => (err ? reject(err) : resolve())));
