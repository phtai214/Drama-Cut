// Thoại của tập: có SRT thì đọc (rẻ); thiếu SRT thì whisper-cli nghe và tạo transcripts/Ex.srt (docs/01).
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseSrt } from '../builder/srt.js';
import { runTool, THREADS } from '../tool-run.js';

const r3 = (x) => Math.round(x * 1000) / 1000;

// File SRT → cues dạng docs/02 { s, e, t }; bỏ cue rỗng
export async function readCues(file) {
  const cues = parseSrt(await fs.readFile(file, 'utf8'));
  return cues.filter(([, , t]) => t).map(([s, e, t]) => ({ s: r3(s), e: r3(e), t }));
}

// whisper.cpp cần WAV 16 kHz mono
export const wavArgs = (input, out) => ['-hide_banner', '-nostats', '-v', 'error', ...THREADS, '-i', input, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', ...THREADS, '-progress', 'pipe:1', '-y', out];
// threads: Cài đặt › Công cụ (mặc định 4; giảm khi máy nóng)
// F18: -l auto: phim gốc tiếng Hàn/Nhật/Trung nghe đúng ngôn ngữ (trước khóa 'en' nên nghe sai)
export const whisperArgs = (model, wav, outBase, threads = 4) => ['-m', model, '-l', 'auto', '-t', String(threads), '-pp', '-osrt', '-of', outBase, '-f', wav];

// → 'transcripts/<label>.srt' (đường dẫn tương đối trong .dramacut)
export async function transcribe(input, dur, { cacheDir, label, model, threads, run = runTool, signal, onPct = () => {} }) {
  if (!model) throw Object.assign(new Error('Chưa có model Whisper (Cài đặt › Công cụ)'), { code: 'WHISPER_MODEL_MISSING' });
  const dir = path.join(cacheDir, 'transcripts');
  const tmp = path.join(dir, `.tmp-${label}-${process.pid}`);
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp, { recursive: true });
  try {
    const wav = path.join(tmp, 'audio.wav');
    await run('ffmpeg', wavArgs(input, wav), { signal, dur, onPct: (p) => onPct(p * 0.1) });
    await run('whisper-cli', whisperArgs(model, wav, path.join(tmp, 'out'), threads), { signal, onPct: (p) => onPct(0.1 + p * 0.9) });
    const rel = `transcripts/${label}.srt`;
    await fs.rename(path.join(tmp, 'out.srt'), path.join(cacheDir, rel));
    return rel;
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
