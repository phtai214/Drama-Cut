// Sóng âm cho track Studio: đỉnh |biên độ| mỗi 10ms của cả clip (mono 1 kHz), lưu 1 byte/điểm, cache theo size:mtime.
// Tính một lần mỗi video rồi web tự ghép theo đoạn (zoom bao nhiêu cũng dùng chung), không render ảnh sóng theo timeline.
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { toolEnv } from '../../config.js';
import { readJson, writeJsonAtomic } from '../../store.js';
import { ToolError } from '../tool-run.js';

export const PEAK_RATE = 100; // điểm mỗi giây
const SR = 1000;
const PEAKS_VERSION = 1;

// PCM s16le mono → mảng đỉnh 0–255 (căn bậc hai để tiếng nhỏ vẫn thấy, như sóng âm trong Premiere)
export function peaksFromPcm(buf, perPeak = SR / PEAK_RATE) {
  const n = Math.floor(buf.length / 2);
  const out = new Uint8Array(Math.ceil(n / perPeak));
  for (let i = 0; i < n; i++) {
    const v = Math.abs(buf.readInt16LE(i * 2)) / 32768;
    const j = Math.floor(i / perPeak);
    const p = Math.round(Math.sqrt(v) * 255);
    if (p > out[j]) out[j] = p;
  }
  return out;
}

function decode(file, bin) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['-hide_banner', '-v', 'error', '-threads', '2', '-i', file, '-vn', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { env: toolEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    let stderr = '';
    child.stdout.on('data', (b) => chunks.push(b));
    child.stderr.on('data', (b) => { stderr += b; });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new ToolError(bin, code, stderr))));
  });
}

export function createPeaks({ ffmpeg = 'ffmpeg' } = {}) {
  const pending = new Map();
  async function get(cacheDir, label, file) {
    const st = await fs.stat(file);
    const key = `${PEAKS_VERSION}|${st.size}:${st.mtimeMs}`;
    const cacheFile = path.join(cacheDir, 'peaks', `${label}.json`);
    const { data } = await readJson(cacheFile).catch(() => ({ data: null }));
    if (data?.key === key) return data;
    // Hai yêu cầu cùng lúc (B1 | B2 cùng tập) chỉ giải mã một lần
    if (!pending.has(cacheFile)) {
      pending.set(cacheFile, (async () => {
        const peaks = peaksFromPcm(await decode(file, ffmpeg));
        const out = { key, rate: PEAK_RATE, data: Buffer.from(peaks).toString('base64') };
        await writeJsonAtomic(cacheFile, out);
        return out;
      })().finally(() => pending.delete(cacheFile)));
    }
    return pending.get(cacheFile);
  }
  return { get };
}
