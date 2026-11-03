// Thumbnail mỗi tập (1 frame ở 40%) + poster của phim lúc quét, lưu ở .dramacut/thumbs/. Pipeline phân tích (F06)
// thay bằng frame đẹp hơn cho các tập đã xem (grabFrame). Ghi file tạm rồi rename; ảnh mới hơn video thì không làm lại.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { toolEnv } from '../../config.js';
import { mapLimit } from '../probe.js';
import { cacheDir } from '../series-store.js';
import { stem } from '../scan/labels.js';

const TIMEOUT_MS = 30_000;
// ffmpeg nặng hơn ffprobe: 2 việc cùng lúc, mỗi việc -threads 2 (docs/01 Hiệu năng)
const CONCURRENCY = 2;
export const THUMB = { w: 144, h: 256 };
export const POSTER = { w: 360, h: 640 };
// Frame ở 40% tập: qua đoạn mở đầu/recap, chưa tới cliffhanger
const AT = 0.4;

export function defaultRun(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: TIMEOUT_MS, env: toolEnv() }, (err) => (err ? reject(err) : resolve()));
  });
}

export function frameArgs(input, t, out, { w, h }) {
  return ['-v', 'error', '-threads', '2', '-ss', t.toFixed(3), '-i', input, '-frames:v', '1', '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, '-q:v', '4', '-threads', '2', '-y', out];
}

// Tập giữa của nửa đầu phim (khoảng body mặc định), bỏ nhánh phụ và tập không đo được
export function posterEpisode(episodes) {
  const ok = episodes.filter((ep) => ep.label && !ep.branch && ep.dur);
  if (!ok.length) return null;
  const half = ok.slice(0, Math.ceil(ok.length / 2));
  return half[Math.floor((half.length - 1) / 2)];
}

const fresh = async (out, videoMtime) => {
  const st = await fs.stat(out).catch(() => null);
  return st && st.mtimeMs >= videoMtime;
};

export async function grab(run, input, t, out, size) {
  const tmp = `${out}.tmp.jpg`;
  try {
    await run(frameArgs(input, t, tmp, size));
    await fs.rename(tmp, out);
    return true;
  } catch {
    await fs.rm(tmp, { force: true });
    return false;
  }
}

// → { thumbs: {file → 'thumbs/<stem>.jpg'}, poster: 'thumbs/poster.jpg' | null }; tập lỗi chỉ bị bỏ qua
export async function makeThumbs(series, { run = defaultRun, onProgress = () => {} } = {}) {
  const dir = path.join(cacheDir(series.videoDir), 'thumbs');
  await fs.mkdir(dir, { recursive: true });
  const eps = series.episodes.filter((ep) => ep.dur);
  const thumbs = {};
  let done = 0;
  await mapLimit(eps, CONCURRENCY, async (ep) => {
    const rel = `thumbs/${stem(ep.file)}.jpg`;
    const out = path.join(cacheDir(series.videoDir), rel);
    const ok = (await fresh(out, ep.mtimeMs ?? 0)) || (await grab(run, path.join(series.videoDir, ep.file), ep.dur * AT, out, THUMB));
    if (ok) thumbs[ep.file] = rel;
    onProgress({ done: ++done, total: eps.length });
  });

  let poster = null;
  const pick = posterEpisode(series.episodes);
  if (pick) {
    const out = path.join(dir, 'poster.jpg');
    if (await grab(run, path.join(series.videoDir, pick.file), pick.dur * AT, out, POSTER)) poster = 'thumbs/poster.jpg';
  }
  return { thumbs, poster };
}
