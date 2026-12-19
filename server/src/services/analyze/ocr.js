// Đọc chữ trên ảnh (sub in sẵn trong video, F20): CLI Swift dùng Vision (server/tools/ocr.swift), tự biên dịch một lần
// vào server/tools/.bin/ như dc-faces / dc-person. Khác hai CLI kia: không đọc được thì báo lỗi OCR_UNAVAILABLE chứ
// không trả null, vì phim sub cứng không có nguồn thoại nào khác (không dùng Whisper, Trace chốt 19/12/2026).
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolEnv } from '../../config.js';
import { sdkCandidates } from './faces.js';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tools');
const COMPILE_MS = 180_000;
const RUN_MS = 120_000;
// Mỗi lần gọi CLI tối đa chừng này ảnh: đủ ngắn để báo % đều và để hủy nhanh
export const OCR_BATCH = 60;

const exec = (cmd, args, timeout, signal) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout, signal, env: toolEnv(), maxBuffer: 64 << 20 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
});

export const ocrUnavailable = (why) => Object.assign(new Error(`Không đọc được chữ trên hình (Vision): ${why}`), { code: 'OCR_UNAVAILABLE' });

export function createOcr({ src = path.join(TOOLS, 'ocr.swift'), bin = path.join(TOOLS, '.bin', 'dc-ocr'), platform = process.platform, run = exec, sdks = sdkCandidates } = {}) {
  let ready = null;

  async function build() {
    if (platform !== 'darwin') return false;
    const [s, b] = await Promise.all([fs.stat(src).catch(() => null), fs.stat(bin).catch(() => null)]);
    if (!s) return false;
    if (b && b.mtimeMs >= s.mtimeMs) return true;
    await fs.mkdir(path.dirname(bin), { recursive: true });
    // Thử lần lượt SDK: Command Line Tools hay lệch phiên bản với swiftc (máy Trace 19/12/2026)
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

  // files → mỗi ảnh một mảng dòng { t, b: [x, y, w, h] 0..1 gốc trên-trái, c }; onPct(0..1) sau mỗi lô
  return async function read(files, { lang = 'en-US', signal, onPct = () => {} } = {}) {
    ready ??= build().catch(() => false);
    if (!(await ready)) {
      ready = null; // lần sau thử biên dịch lại (vd. vừa cài Xcode)
      throw ocrUnavailable(platform === 'darwin' ? 'không biên dịch được ocr.swift (swiftc / SDK)' : 'chỉ chạy trên macOS');
    }
    const out = [];
    for (let i = 0; i < files.length; i += OCR_BATCH) {
      const part = files.slice(i, i + OCR_BATCH);
      let raw;
      try {
        raw = JSON.parse(await run(bin, [`--lang=${lang}`, ...part], RUN_MS, signal));
      } catch (err) {
        if (signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
        throw ocrUnavailable(err.message);
      }
      if (!Array.isArray(raw) || raw.length !== part.length) throw ocrUnavailable('kết quả sai số ảnh');
      out.push(...raw);
      onPct(out.length / files.length);
    }
    return out;
  };
}
