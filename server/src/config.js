// Cổng, đường dẫn và môi trường chạy công cụ ngoài. Biến môi trường chỉ để test/e2e tách khỏi dữ liệu thật.
import os from 'node:os';
import path from 'node:path';

export const HOST = '127.0.0.1';
export const PORT = Number(process.env.DRAMACUT_PORT) || 4317;

export const appSupportDir = () =>
  process.env.DRAMACUT_HOME ? path.resolve(process.env.DRAMACUT_HOME) : path.join(os.homedir(), 'Library', 'Application Support', 'DramaCut');

export const defaultWhisperModel = (home = appSupportDir()) => path.join(home, 'models', 'ggml-large-v3-turbo.bin');

// Thư mục xuất mặc định: tên ASCII vì Premiere lỗi khi import XML từ đường dẫn có emoji/chữ Hàn (F03b)
export const defaultOutputRoot = () =>
  process.env.DRAMACUT_OUTPUT_ROOT ? path.resolve(process.env.DRAMACUT_OUTPUT_ROOT) : path.join(os.homedir(), 'Downloads', 'claude_output');

// Nơi tìm folder phim cho gợi ý "Thêm series" (user chốt 03/11/2026: chỉ ~/Downloads)
export const seriesSearchRoot = () =>
  process.env.DRAMACUT_SEARCH_ROOT ? path.resolve(process.env.DRAMACUT_SEARCH_ROOT) : path.join(os.homedir(), 'Downloads');

// App mở từ Finder/launchd không có PATH của shell: thêm chỗ Homebrew, npm global, ~/.local/bin
const EXTRA_PATH = ['/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local', 'bin')];

export function toolEnv(base = process.env) {
  const parts = (base.PATH || '').split(':').filter(Boolean);
  for (const p of EXTRA_PATH) if (!parts.includes(p)) parts.push(p);
  return { ...base, PATH: parts.join(':') };
}
