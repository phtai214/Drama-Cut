// Khung hình để quét ngược (port engine-reference/match_outputs.py): 4 fps, cắt 10–70% chiều cao (bỏ sub burn,
// overlay đồng hồ, end card chữ), thu về 18×32 xám. Tập gốc cache ở .dramacut/match/ (file không đổi thì dùng lại).
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { toolEnv } from '../../config.js';
import { THREADS } from '../tool-run.js';

export const W = 18;
export const H = 32;
export const D = W * H;
export const FPS = 4;
const VF = `fps=${FPS},crop=iw:ih*0.6:0:ih*0.1,scale=${W}:${H},format=gray`;
const HWACCEL = process.platform === 'darwin' ? ['-hwaccel', 'videotoolbox'] : [];

const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' });

// Byte xám thô (n × 576) của cả video
export function extractGray(file, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const args = ['-hide_banner', '-nostats', '-v', 'error', ...THREADS, ...HWACCEL, '-i', file, '-an', '-vf', VF, '-f', 'rawvideo', '-'];
    const child = spawn('ffmpeg', args, { env: toolEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    let stderr = '';
    const onAbort = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.stdout.on('data', (b) => chunks.push(b));
    child.stderr.on('data', (b) => { stderr = (stderr + b).slice(-4096); });
    child.on('error', reject);
    child.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) return reject(abortError());
      if (code !== 0) return reject(Object.assign(new Error(`ffmpeg ${code}: ${stderr.trim().split('\n').at(-1) ?? ''}`), { code: 'TOOL_FAILED' }));
      const buf = Buffer.concat(chunks);
      resolve(new Uint8Array(buf.buffer, buf.byteOffset, buf.length - (buf.length % D)));
    });
  });
}

// Trừ trung bình, chia độ dài (như numpy: chuẩn < 1e-3 thì lấy 1e-3) → tích vô hướng = tương quan chuẩn hóa
export function normalize(gray) {
  const n = gray.length / D;
  const out = new Float32Array(n * D);
  for (let f = 0; f < n; f++) {
    const o = f * D;
    let mean = 0;
    for (let k = 0; k < D; k++) mean += gray[o + k];
    mean /= D;
    let ss = 0;
    for (let k = 0; k < D; k++) {
      const v = gray[o + k] - mean;
      out[o + k] = v;
      ss += v * v;
    }
    const inv = 1 / Math.max(Math.sqrt(ss), 1e-3);
    for (let k = 0; k < D; k++) out[o + k] *= inv;
  }
  return out;
}

// Khung tập gốc có cache theo size + mtime của file video
export async function episodeGray(cacheDir, ep, file, opts) {
  const dir = path.join(cacheDir, 'match');
  const base = path.join(dir, ep.label);
  const st = await fs.stat(file);
  const key = `${st.size}-${Math.round(st.mtimeMs)}`;
  const meta = await fs.readFile(`${base}.json`, 'utf8').then(JSON.parse, () => null);
  if (meta?.key === key) {
    const buf = await fs.readFile(`${base}.u8`).catch(() => null);
    if (buf && buf.length === meta.frames * D) return new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
  }
  const gray = await extractGray(file, opts);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(`${base}.u8`, gray);
  await fs.writeFile(`${base}.json`, JSON.stringify({ key, frames: gray.length / D, file: path.basename(file) }));
  return gray;
}
