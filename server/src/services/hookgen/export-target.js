// Nơi xuất hook AI (F16): mặc định thư mục batch của creative (<batch>/<V>/AI_Hook), hoặc thư mục user chọn bằng hộp
// chọn folder của macOS (kèm tuỳ chọn tạo thư mục con theo creative). Nhớ vài thư mục đã dùng gần đây.
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { hasNonAscii } from '../path-ascii.js';

export const MAX_RECENT = 4;
export const DEFAULT_TARGET = { mode: 'batch', dir: null, sub: true };

// Giá trị lạ → mặc định; thư mục khác phải là đường dẫn tuyệt đối
export function normalizeTarget(raw) {
  if (!raw || raw.mode !== 'custom') return { ...DEFAULT_TARGET };
  if (typeof raw.dir !== 'string' || !path.isAbsolute(raw.dir)) throw new HttpError(400, 'VALIDATION', 'Export folder must be an absolute path');
  return { mode: 'custom', dir: path.normalize(raw.dir), sub: raw.sub !== false };
}

// Thư mục ghi thật: batch → defaultDir; khác → dir (hoặc dir/<V> khi bật thư mục con)
export function targetDir(target, defaultDir, hook) {
  if (target?.mode !== 'custom' || !target.dir) return defaultDir;
  return target.sub ? path.join(target.dir, hook.output) : target.dir;
}

export const pushRecent = (list = [], dir) => [dir, ...list.filter((d) => d !== dir)].slice(0, MAX_RECENT);

// Tạo nếu chưa có + kiểm ghi được (ổ rời đã rút, thư mục chỉ đọc → báo rõ, không ghi dở)
export async function ensureWritable(dir) {
  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.access(dir, fs.constants.W_OK);
  } catch {
    throw new HttpError(400, 'NOT_WRITABLE', 'Export folder is not writable');
  }
}

export const targetInfo = (target, defaultDir, hook) => {
  const dir = targetDir(target, defaultDir, hook);
  return { dir, nonAscii: hasNonAscii(dir) };
};
