// Ảnh tham chiếu của brief hook (F10): mỗi ref = nhân vật/bối cảnh + tập @ giây. PNG full-res (frame nét nhất quanh đó) xuất bằng ffmpeg
// vào jobs/<id>/refs/ (giữ cho tới khi batch được xuất), chép sang <batch>/_Refs/ khi batch đã có.
// Xem trước khi chọn lại frame: ảnh 270px của frame-grab (cache .dramacut/frames/).
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { runTool } from '../tool-run.js';
import { jobDir } from '../pipeline/job-state.js';
import { asciiSlug } from '../export-hooks.js';

// Chọn lại frame chỉ quanh thời điểm Claude chọn (spec F10)
export const REF_WINDOW = 3;
const REF_WORDS = 4;

export const refsDir = (job) => path.join(jobDir(job), 'refs');
// 110.5 → "110.5", 64 → "64", 12.3456 → "12.35"
export const secText = (t) => String(Number(Number(t).toFixed(2)));
// "Jared (mặt nạ bạc)" @ E2 64s → Jared_mat_na_bac_E2_64.png
export const refName = (ref) => `${asciiSlug(ref.who, REF_WORDS, 'Ref')}_${ref.ep}_${secText(ref.t)}.png`;

// Tập (label) → file gốc + fps của series; tập lạ/tập nhánh → 404 (web không gửi đường dẫn tùy ý)
export function episodeSource(series, label) {
  if (!series) throw new HttpError(404, 'SERIES_NOT_FOUND', 'Series not in Library');
  const ep = series.episodes?.find((e) => e.label === label);
  if (!ep) throw new HttpError(404, 'EPISODE_NOT_FOUND', `Unknown episode ${label}`);
  const fps = ep.fps ?? series.seqFps ?? [24, 1];
  return { label, file: path.join(series.videoDir, ep.file), fps: fps[0] / fps[1], dur: ep.dur ?? null };
}

// Số frame gần t nhất; t ngoài tập → 400
export function frameAt(src, t) {
  if (!Number.isFinite(t) || t < 0 || (src.dur != null && t > src.dur)) throw new HttpError(400, 'BAD_TIME', 'Time is outside the episode');
  return Math.round(t * src.fps);
}

// Ảnh ref làm ảnh tham chiếu nhân vật cho gen AI nên phải nét (F17): Claude chọn giây theo contact sheet, frame đó
// hay dính nhòe chuyển động. Khi xuất, xét ±SHARP.frames quanh frame Claude chọn, trong cùng shot, lấy frame ít
// mờ nhất theo blurdetect của ffmpeg. Editor đã tự chọn lại frame (ref.t0) thì giữ đúng frame đó.
export const SHARP = { frames: 4, width: 540 };

// Khoảng frame [lo, hi] của shot chứa frame f (scenes: giây đổi shot), chừa 1 frame ở mỗi mép như snap-plan
export function shotFrames(scenes, f, fps) {
  const cuts = (scenes ?? []).map((s) => Math.round(s * fps));
  const lo = Math.max(0, ...cuts.filter((k) => k <= f).map((k) => k + 1));
  const hi = Math.min(Infinity, ...cuts.filter((k) => k > f).map((k) => k - 1));
  return [Math.min(lo, f), Math.max(hi, f)];
}

// stderr của metadata=mode=print: "frame:N ..." rồi "lavfi.blur=x" (nan với frame phẳng). Số nhỏ = nét hơn;
// hòa thì lấy frame gần f nhất. first = số frame của frame đầu ra đầu tiên.
export function sharpestFrame(stderr, first, f, [lo, hi] = [-Infinity, Infinity]) {
  let best = f;
  let bestBlur = Infinity;
  let k = -1;
  for (const line of String(stderr).split('\n')) {
    const fm = /\bframe:(\d+)/.exec(line);
    if (fm) k = Number(fm[1]);
    const bm = /lavfi\.blur=([^\s]+)/.exec(line);
    if (!bm || k < 0) continue;
    const n = first + k;
    const blur = Number(bm[1]);
    if (n < lo || n > hi || !Number.isFinite(blur)) continue;
    if (blur < bestBlur - 1e-9 || (Math.abs(blur - bestBlur) <= 1e-9 && Math.abs(n - f) < Math.abs(best - f))) [best, bestBlur] = [n, blur];
  }
  return best;
}

export function createRefs({ ffmpeg = 'ffmpeg', run = runTool, frames } = {}) {
  // Ảnh xem trước 270px (thẻ, thanh trượt chọn lại frame)
  async function preview(job, src, t) {
    return frames.get(job.cacheDir, src.label, src.file, frameAt(src, t), src.fps);
  }

  async function sharpFrame(src, f) {
    const [lo, hi] = shotFrames(src.scenes, f, src.fps);
    const last = src.dur != null ? Math.floor(src.dur * src.fps) - 1 : Infinity;
    const first = Math.max(0, lo, f - SHARP.frames);
    const count = Math.min(hi, last, f + SHARP.frames) - first + 1;
    if (count <= 1) return f;
    const { stderr } = await run(ffmpeg, ['-hide_banner', '-v', 'info', '-threads', '2', '-ss', Math.max(0, (first - 0.5) / src.fps).toFixed(6), '-i', src.file,
      '-frames:v', String(count), '-vf', `scale=${SHARP.width}:-2,blurdetect,metadata=mode=print`, '-an', '-f', 'null', '-']);
    return sharpestFrame(stderr, first, f, [lo, hi]);
  }

  // PNG đúng kích thước gốc. Lùi nửa frame như frame-grab: seek chính xác bỏ frame có pts < ss
  async function exportPng(job, src, ref) {
    const f0 = frameAt(src, ref.t);
    const out = path.join(refsDir(job), refName(ref));
    await fs.access(src.file).catch(() => { throw new HttpError(404, 'NOT_FOUND', 'Video file missing'); });
    await fs.mkdir(path.dirname(out), { recursive: true });
    const f = ref.t0 != null ? f0 : await sharpFrame(src, f0).catch(() => f0);
    const tmp = `${out}.${process.pid}.tmp.png`;
    try {
      await run(ffmpeg, ['-hide_banner', '-v', 'error', '-threads', '2', '-ss', Math.max(0, (f - 0.5) / src.fps).toFixed(6), '-i', src.file, '-frames:v', '1', '-y', tmp]);
      await fs.rename(tmp, out);
    } finally {
      await fs.rm(tmp, { force: true });
    }
    return out;
  }

  return { preview, exportPng };
}
