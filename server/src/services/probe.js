// ffprobe: thời lượng, fps, kích thước của từng tập. Chạy song song tối đa 3 để máy không nóng.
import { execFile } from 'node:child_process';
import { toolEnv } from '../config.js';

const TIMEOUT_MS = 30_000;
export const PROBE_CONCURRENCY = 3;

const ARGS = ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,avg_frame_rate,width,height,duration:format=duration', '-of', 'json'];

function defaultRun(file) {
  return new Promise((resolve, reject) => {
    execFile('ffprobe', [...ARGS, file], { timeout: TIMEOUT_MS, env: toolEnv(), maxBuffer: 1 << 20 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
  });
}

const round3 = (x) => Math.round(x * 1000) / 1000;

function rate(s) {
  const m = /^(\d+)\/(\d+)$/.exec(s ?? '');
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? [Number(m[1]), Number(m[2])] : null;
}

// Output JSON của ffprobe → {dur, fps:[num,den], w, h}; thiếu luồng hình thì ném lỗi
export function parseProbe(text) {
  const { streams = [], format = {} } = JSON.parse(text);
  const v = streams[0];
  if (!v) throw new Error('no video stream');
  const dur = Number(format.duration ?? v.duration);
  return {
    dur: Number.isFinite(dur) ? round3(dur) : null,
    // r_frame_rate là fps danh nghĩa (24000/1001); avg chỉ dùng khi r không có
    fps: rate(v.r_frame_rate) ?? rate(v.avg_frame_rate),
    w: v.width ?? null,
    h: v.height ?? null,
  };
}

export function createProbe({ run = defaultRun } = {}) {
  return async (file) => parseProbe(await run(file));
}

// Số frame thật (clips[*].frames của plan): đếm packet, không giải mã nên nhanh. Lỗi → null (builder tự tính từ dur × fps)
export function countFrames(file, { signal } = {}) {
  const args = ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file];
  return new Promise((resolve) => {
    execFile('ffprobe', args, { timeout: TIMEOUT_MS, env: toolEnv(), signal }, (err, stdout) => {
      const n = Number.parseInt(String(stdout), 10);
      resolve(!err && n > 0 ? n : null);
    });
  });
}

// Chạy fn trên từng phần tử, tối đa `limit` cùng lúc, giữ đúng thứ tự kết quả
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
