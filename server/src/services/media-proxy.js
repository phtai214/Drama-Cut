// Bản xem H.264 (proxy) của tập gốc trình duyệt không giải mã được (HEVC 10-bit, ProRes…). Studio / Hook Lab gặp lỗi
// codec thì xin proxy, phát bằng proxy thay vì bắt editor tự dựng Bản kiểm. Proxy giữ nguyên fps và mốc thời gian
// (fps_mode passthrough) nên giây nguồn của plan vẫn trỏ đúng frame; chỉ thu nhỏ còn 720p và keyframe dày để tua nhanh.
// Cache cạnh video trong .dramacut/proxy/, tên kèm size+mtime: video đổi thì dựng lại. Mỗi lần dựng một file.
import fs from 'node:fs/promises';
import path from 'node:path';
import { runTool } from './tool-run.js';

const PROXY_VERSION = 1;
// Keyframe mỗi 12 frame: tua (seek) gần như tức thì, file vẫn nhẹ ở 720p
const GOP = 12;

export async function proxyPath(file) {
  const st = await fs.stat(file);
  const stamp = `${st.size}-${Math.round(st.mtimeMs)}-v${PROXY_VERSION}`;
  return path.join(path.dirname(file), '.dramacut', 'proxy', `${path.basename(file)}.${stamp}.mp4`);
}

export const proxyArgs = (src, out) => [
  '-hide_banner', '-nostats', '-y', '-i', src,
  '-map', '0:v:0', '-map', '0:a:0?',
  '-vf', "scale=-2:'min(720,ih)'", '-fps_mode', 'passthrough',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-g', String(GOP), '-keyint_min', String(GOP),
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
  '-progress', 'pipe:1', out,
];

const exists = (f) => fs.access(f).then(() => true, () => false);

// probe: lấy thời lượng để tính phần trăm (không có thì vẫn dựng, chỉ không có %)
export function createMediaProxy({ run = runTool, ffmpeg = 'ffmpeg', probe = null } = {}) {
  const working = new Map(); // src → { pct, error }
  let tail = Promise.resolve();

  async function render(src, out, entry) {
    const part = out.replace(/\.mp4$/, '.part.mp4');
    await fs.mkdir(path.dirname(out), { recursive: true });
    try {
      const dur = probe ? (await probe(src).catch(() => null))?.dur : null;
      await run(ffmpeg, proxyArgs(src, part), { dur, onPct: (pct) => { entry.pct = pct; } });
      await fs.rename(part, out);
      // Proxy cũ của cùng tập (video đã đổi) bỏ đi cho khỏi đầy ổ
      const dir = path.dirname(out);
      for (const f of await fs.readdir(dir)) {
        if (f.startsWith(`${path.basename(src)}.`) && path.join(dir, f) !== out) await fs.rm(path.join(dir, f), { force: true });
      }
    } finally {
      await fs.rm(part, { force: true });
    }
  }

  // src: đường dẫn đã qua media-guard. → { status: ready, file } | { status: rendering, pct } | { status: error, error }
  async function request(src) {
    const out = await proxyPath(src);
    if (await exists(out)) {
      working.delete(src);
      return { status: 'ready', file: out };
    }
    const cur = working.get(src);
    if (cur?.error) {
      // Báo lỗi một lần rồi cho thử lại ở lần xin sau
      working.delete(src);
      return { status: 'error', error: cur.error };
    }
    if (!cur) {
      const entry = { pct: 0, error: null };
      working.set(src, entry);
      tail = tail.then(() => render(src, out, entry).then(
        () => working.delete(src),
        (err) => { entry.error = err.message; },
      ));
    }
    return { status: 'rendering', pct: working.get(src).pct };
  }

  return { request, whenIdle: () => tail };
}
