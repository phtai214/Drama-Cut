// Ảnh tham chiếu của brief hook (F10): mỗi ref = nhân vật/bối cảnh + tập @ giây. PNG full-res xuất bằng ffmpeg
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

export function createRefs({ ffmpeg = 'ffmpeg', run = runTool, frames } = {}) {
  // Ảnh xem trước 270px (thẻ, thanh trượt chọn lại frame)
  async function preview(job, src, t) {
    return frames.get(job.cacheDir, src.label, src.file, frameAt(src, t), src.fps);
  }

  // PNG đúng kích thước gốc. Lùi nửa frame như frame-grab: seek chính xác bỏ frame có pts < ss
  async function exportPng(job, src, ref) {
    const f = frameAt(src, ref.t);
    const out = path.join(refsDir(job), refName(ref));
    await fs.access(src.file).catch(() => { throw new HttpError(404, 'NOT_FOUND', 'Video file missing'); });
    await fs.mkdir(path.dirname(out), { recursive: true });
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
