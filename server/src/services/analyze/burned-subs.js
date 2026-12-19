// Sub in sẵn trong video (F20): ffmpeg lấy frame dải sub → Vision đọc chữ (ocr.js) → câu có mốc (ocr-cues.js)
// → transcripts/<nhãn>.ocr.srt. Không dùng Whisper: mốc câu phải theo lúc chữ hiện/tắt trên hình, không theo tiếng nói.
import fs from 'node:fs/promises';
import path from 'node:path';
import { runTool, FFMPEG_HEAD, THREADS } from '../tool-run.js';
import { fmtSrt } from '../builder/timecode.js';
import { OCR_DEFAULTS, frameTexts, textsToCues } from './ocr-cues.js';

// Ảnh dải sub rộng 720px: đủ nét cho Vision, nhẹ hơn khung 1440 gốc 4 lần
const BAND_W = 720;
const FRAME_SHARE = 0.25; // phần % của bước dành cho ffmpeg, còn lại cho OCR

export const bandArgs = (input, pattern, { fps = OCR_DEFAULTS.fps, band = OCR_DEFAULTS.band } = {}) => [
  ...FFMPEG_HEAD, '-i', input, '-an',
  '-vf', `fps=${fps},crop=iw:ih*${band[1] - band[0]}:0:ih*${band[0]},scale=${BAND_W}:-2`,
  '-q:v', '3', ...THREADS, '-progress', 'pipe:1', '-y', pattern,
];

export const cuesSrt = (cues) => cues.map((c, i) => `${i + 1}\n${fmtSrt(c.s)} --> ${fmtSrt(c.e)}\n${c.t}\n\n`).join('');

// Server tắt giữa lúc đọc (vd. node --watch khởi động lại) để lại .tmp-ocr-<nhãn>-<pid>: xóa thư mục của process đã chết.
// Process còn sống (job khác cùng phim đang đọc) thì giữ.
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
};
export async function sweepStale(dir) {
  const names = await fs.readdir(dir).catch(() => []);
  await Promise.all(names.map((n) => /^\.tmp-ocr-.+-(\d+)$/.exec(n)).filter((m) => m && !alive(Number(m[1])))
    .map((m) => fs.rm(path.join(dir, m[0]), { recursive: true, force: true })));
}

// → { rel: 'transcripts/<nhãn>.ocr.srt', cues }
export async function readBurnedSubs(input, dur, { cacheDir, label, ocr, lang, run = runTool, signal, onPct = () => {}, opts = {} }) {
  const o = { ...OCR_DEFAULTS, ...opts };
  const dir = path.join(cacheDir, 'transcripts');
  const tmp = path.join(dir, `.tmp-ocr-${label}-${process.pid}`);
  await sweepStale(dir);
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp, { recursive: true });
  try {
    await run('ffmpeg', bandArgs(input, path.join(tmp, '%05d.jpg'), o), { signal, dur, onPct: (p) => onPct(p * FRAME_SHARE) });
    const files = (await fs.readdir(tmp)).filter((f) => f.endsWith('.jpg')).sort().map((f) => path.join(tmp, f));
    const frames = await ocr(files, { lang, signal, onPct: (p) => onPct(FRAME_SHARE + p * (1 - FRAME_SHARE)) });
    const cues = textsToCues(frameTexts(frames, o), { ...o, dur });
    const rel = `transcripts/${label}.ocr.srt`;
    await fs.writeFile(path.join(cacheDir, rel), cuesSrt(cues), 'utf8');
    return { rel, cues };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
