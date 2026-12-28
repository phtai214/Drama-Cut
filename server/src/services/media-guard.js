// Chỉ cho đọc file nằm trong folder phim đã đăng ký (settings.knownSeries).
// So bằng realpath để symlink trỏ ra ngoài, "..", và folder tên na ná (/Phim vs /Phim2) đều bị chặn.
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../http-error.js';

// So ở dạng NFC: tên chữ Hàn/có dấu trên ổ đĩa macOS là NFD, còn plan.json do Claude ghi là NFC (cùng một file)
const isInside = (child, parent) => {
  const rel = path.relative(parent.normalize('NFC'), child.normalize('NFC'));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

async function realOrNull(p) {
  try {
    return await fs.realpath(p);
  } catch {
    return null;
  }
}

export async function resolveAllowed(requested, knownSeries) {
  if (typeof requested !== 'string' || !requested || requested.includes('\0') || !path.isAbsolute(requested)) {
    throw new HttpError(400, 'BAD_PATH', 'Absolute path required');
  }
  const roots = (await Promise.all(knownSeries.map(realOrNull))).filter(Boolean);
  // Kiểm cả đường dẫn đã chuẩn hóa trước khi chạm ổ đĩa: không tiết lộ file ngoài folder có tồn tại hay không
  const normalized = path.resolve(requested);
  const lexicallyInside = knownSeries.some((root) => isInside(normalized, path.resolve(root)))
    || roots.some((root) => isInside(normalized, root));
  if (!lexicallyInside) throw new HttpError(403, 'FORBIDDEN_PATH', 'Path outside registered folders');

  const real = await realOrNull(normalized);
  if (!real) throw new HttpError(404, 'NOT_FOUND', 'File not found');
  if (!roots.some((root) => isInside(real, root))) throw new HttpError(403, 'FORBIDDEN_PATH', 'Path outside registered folders');
  const st = await fs.stat(real);
  if (!st.isFile()) throw new HttpError(404, 'NOT_FOUND', 'Not a file');
  return real;
}
