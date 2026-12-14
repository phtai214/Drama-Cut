// Quét folder video + folder SRT → series (docs/02): nhãn tập, số đo ffprobe, ghép SRT, cảnh báo.
// Quét lại thì giữ những gì user đã sửa tay (nhãn, SRT, nhánh phụ) và số đo của file không đổi.
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { parseSrt } from '../builder/srt.js';
import { mapLimit, PROBE_CONCURRENCY } from '../probe.js';
import { parseEpisodeName, naturalCompare, compareEpisodes } from './labels.js';
import { pairSrts } from './pair-srt.js';
import { applyWarnings } from './warnings.js';
import { detectLang } from '../subs/langs.js';

const SAMPLE_CUES = 20;

const VIDEO_EXT = /\.(mp4|mov)$/i;
const SRT_EXT = /\.srt$/i;
const SRT_DIR_HINT = /srt|sub|자막|caption/i;
const VIDEO_DIR_NAME = /^(videos?|clips?|mp4)\b|video\s*\(|영상/i;
const STOP_WORDS = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'my', 'get']);

// Chỉ cấp đầu, bỏ file ẩn; folder con (EDL_Cuts, .dramacut…) không quét
async function listFiles(dir, re) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = entries.filter((e) => e.isFile() && !e.name.startsWith('.') && re.test(e.name)).map((e) => e.name).sort(naturalCompare);
  return Promise.all(files.map(async (file) => {
    const st = await fs.stat(path.join(dir, file));
    return { file, size: st.size, mtimeMs: Math.round(st.mtimeMs) };
  }));
}

const countFiles = (dir, re) => listFiles(dir, re).then((f) => f.length, () => 0);

const EN_DIR = /\b(en|eng|english)\b|영어/i;
const hinted = (d) => SRT_DIR_HINT.test(path.basename(d));

async function subdirs(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const dirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(dir, e.name));
  // Folder tên kiểu SRT/Subtitle/자막 xét trước
  return dirs.sort((a, b) => Number(hinted(b)) - Number(hinted(a)));
}

// Folder SRT có thể chia theo ngôn ngữ ("Subtitle/EN", "Subtitle/KR"): ưu tiên tiếng Anh, rồi folder nhiều SRT nhất
async function srtIn(dir) {
  if (await countFiles(dir, SRT_EXT)) return dir;
  if (!hinted(dir)) return null;
  const inner = [];
  for (const d of await subdirs(dir)) {
    const n = await countFiles(d, SRT_EXT);
    if (n) inner.push({ d, n, en: EN_DIR.test(path.basename(d)) });
  }
  inner.sort((a, b) => Number(b.en) - Number(a.en) || b.n - a.n);
  return inner[0]?.d ?? null;
}

// SRT nằm chung folder video, trong folder con (khi chọn thẳng folder phim chứa sẵn video), hoặc folder anh em
// tên kiểu "Subtitle(SRT)" / "자막". Folder anh em không có tên gợi ý chỉ nhận khi folder video tên kiểu "video":
// chọn thẳng folder phim thì anh em là phim khác, lấy nhầm SRT phim khác còn tệ hơn báo thiếu.
export async function guessSrtDir(videoDir) {
  if (await countFiles(videoDir, SRT_EXT)) return videoDir;
  for (const d of (await subdirs(videoDir)).filter(hinted)) {
    const found = await srtIn(d);
    if (found) return found;
  }
  const inFilmFolder = VIDEO_DIR_NAME.test(path.basename(videoDir));
  const siblings = (await subdirs(path.dirname(videoDir))).filter((d) => d !== videoDir && (inFilmFolder || hinted(d)));
  for (const d of siblings) {
    const found = await srtIn(d);
    if (found) return found;
  }
  return null;
}

// "4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)" → "Mistaken for a Gold Digger"
export function guessTitle(videoDir) {
  let base = path.basename(videoDir);
  if (VIDEO_DIR_NAME.test(base)) base = path.basename(path.dirname(videoDir));
  return base
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[\p{Extended_Pictographic}️]/gu, '')
    .replace(/^\s*\d+\s*[.)_-]?\s*/, '')
    .replace(/\s+/g, ' ')
    .trim() || base;
}

// Chữ cái đầu các từ chính, tối đa 4, chỉ ASCII (mã dùng trong tên file xuất)
export function guessCode(title) {
  const words = title.normalize('NFD').replace(/[_-]+/g, ' ').replace(/[^\w\s]/g, '').split(/\s+/).filter((w) => w && !STOP_WORDS.has(w.toLowerCase()));
  return words.map((w) => w[0]).join('').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'SER';
}

// sample: vài câu thoại để nhận ngôn ngữ sub gốc (F18), lấy từ lần đọc sẵn có, không lưu vào series.json
async function readSrtInfo(srtDir, { file }, readText) {
  let lastEnd = null;
  let sample = [];
  try {
    const cues = parseSrt(await readText(path.join(srtDir, file)));
    if (cues.length) lastEnd = Math.max(...cues.map((c) => c[1]));
    sample = cues.slice(0, SAMPLE_CUES).map((c) => c[2]);
  } catch {
    // SRT đọc không được: vẫn liệt kê để user ghép tay, chỉ không dùng được độ dài để đoán
  }
  return { file, label: parseEpisodeName(file)?.label ?? null, lastEnd, sample };
}

const sameFile = (prev, f) => prev && prev.size === f.size && prev.mtimeMs === f.mtimeMs;

async function measure(f, prev, videoDir, probe) {
  if (sameFile(prev, f) && !prev.probeError) return { dur: prev.dur, fps: prev.fps, w: prev.w, h: prev.h };
  try {
    return await probe(path.join(videoDir, f.file));
  } catch {
    return { dur: null, fps: null, w: null, h: null, probeError: true };
  }
}

const STATUS = { probe: false, scenes: false, edges: false, sheets: false, transcript: null, understood: false };

export async function scanSeries({ videoDir, srtDir, probe, previous = null, readText = (p) => fs.readFile(p, 'utf8'), onProgress = () => {} }) {
  const videos = await listFiles(videoDir, VIDEO_EXT).catch(() => {
    throw new HttpError(404, 'FOLDER_NOT_FOUND', 'Video folder not found');
  });
  if (!videos.length) throw new HttpError(422, 'NO_VIDEOS', 'No mp4/mov files in folder');

  const srtRoot = srtDir ?? previous?.srtDir ?? (await guessSrtDir(videoDir));
  const srtList = srtRoot ? await listFiles(srtRoot, SRT_EXT).catch(() => []) : [];
  const srtRead = await Promise.all(srtList.map((f) => readSrtInfo(srtRoot, f, readText)));
  // F18: ngôn ngữ sub gốc của phim (thường EN); null = chưa có SRT (Whisper nhận lúc dịch)
  const srtLang = srtRead.some((s) => s.sample.length) ? detectLang(srtRead.flatMap((s) => s.sample)) : null;
  const srtFiles = srtRead.map(({ file, label, lastEnd }) => ({ file, label, lastEnd }));
  const srtNames = new Set(srtFiles.map((s) => s.file));
  const prevByFile = new Map((previous?.episodes ?? []).map((ep) => [ep.file, ep]));

  let done = 0;
  const episodes = await mapLimit(videos, PROBE_CONCURRENCY, async (f) => {
    const prev = prevByFile.get(f.file);
    const m = await measure(f, prev, videoDir, probe);
    onProgress({ done: ++done, total: videos.length, file: f.file });
    const unchanged = sameFile(prev, f);
    return {
      label: prev?.labelManual ? prev.label : parseEpisodeName(f.file)?.label ?? null,
      ...(prev?.labelManual ? { labelManual: true } : {}),
      file: f.file,
      srt: null,
      ...m,
      size: f.size,
      mtimeMs: f.mtimeMs,
      branch: prev?.branch ?? false,
      ...(unchanged && prev.thumb ? { thumb: prev.thumb } : {}),
      warn: [],
      status: { ...STATUS, ...(unchanged ? prev.status : {}), probe: !m.probeError },
    };
  });

  // SRT user đã chọn tay giữ nguyên (nếu file còn); phần còn lại ghép tự động
  const manual = new Set();
  for (const ep of episodes) {
    const prev = prevByFile.get(ep.file);
    if (prev?.srtManual && (prev.srt === null || srtNames.has(prev.srt))) {
      Object.assign(ep, { srt: prev.srt, srtManual: true });
      if (prev.srt) manual.add(prev.srt);
    }
  }
  const auto = pairSrts(episodes.filter((ep) => !ep.srtManual), srtFiles.filter((s) => !manual.has(s.file)));
  for (const ep of episodes) if (!ep.srtManual) ep.srt = auto.get(ep.file) ?? null;
  episodes.sort(compareEpisodes);

  const title = previous?.title ?? guessTitle(videoDir);
  return applyWarnings({
    ...previous,
    version: 1,
    id: previous?.id ?? null,
    title,
    code: previous?.code ?? guessCode(title),
    kind: previous?.kind ?? 'original',
    videoDir,
    srtDir: srtRoot,
    srtLang,
    scannedAt: new Date().toISOString(),
    episodes,
    srtFiles,
  });
}
