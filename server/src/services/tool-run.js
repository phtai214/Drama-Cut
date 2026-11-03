// Chạy ffmpeg / whisper-cli cho pipeline phân tích: spawn (không qua shell, đường dẫn có emoji/chữ Hàn vẫn đúng),
// hủy được bằng AbortSignal, đọc tiến độ từ `-progress pipe:1` (ffmpeg) hoặc "progress = N%" (whisper -pp).
import { spawn } from 'node:child_process';
import { toolEnv } from '../config.js';

const STDERR_KEEP = 256 * 1024;

export class ToolError extends Error {
  constructor(cmd, code, stderr) {
    super(`${cmd} thoát mã ${code}: ${lastLines(stderr, 3)}`);
    this.code = 'TOOL_FAILED';
    this.stderr = stderr;
  }
}

export const lastLines = (text, n) => String(text).trim().split('\n').slice(-n).join(' | ');

const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' });

// dur (giây): để đổi out_time_us thành phần trăm; onPct(0..1)
export function runTool(cmd, args, { signal, onPct, dur, cwd } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const child = spawn(cmd, args, { env: toolEnv(), cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    let out = '';
    const onAbort = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout.on('data', (buf) => {
      out += buf;
      const lines = out.split('\n');
      out = lines.pop();
      for (const line of lines) {
        const us = /^out_time_us=(\d+)/.exec(line);
        if (us && dur > 0 && onPct) onPct(Math.min(1, Number(us[1]) / 1e6 / dur));
      }
    });
    child.stderr.on('data', (buf) => {
      stderr = (stderr + buf).slice(-STDERR_KEEP);
      const pp = /progress = +(\d+)%/.exec(String(buf));
      if (pp && onPct) onPct(Number(pp[1]) / 100);
    });
    child.on('error', (err) => {
      signal?.removeEventListener('abort', onAbort);
      reject(err);
    });
    child.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) return reject(abortError());
      if (code !== 0) return reject(new ToolError(cmd, code, stderr));
      resolve({ stderr });
    });
  });
}

// Đầu mọi lệnh ffmpeg của pipeline: log đủ để đọc kết quả bộ lọc detect, không in thanh tiến độ
export const FFMPEG_HEAD = ['-hide_banner', '-nostats', '-v', 'info'];
// docs/01 Hiệu năng: mỗi lệnh 2 luồng để máy không nóng
export const THREADS = ['-threads', '2'];
