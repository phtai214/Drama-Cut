// QA điểm cắt của một timeline (F09): mỗi event (đoạn đã gộp, đúng thứ sẽ vào XML) lấy frame IN và OUT−1,
// đo độ sáng để bắt frame đen/trắng ngay tại điểm cắt, báo đoạn < 1s và hình đứng > 0.5s ở đuôi (edges.freeze của tập).
// Ảnh frame dùng chung cache với Inspector (.dramacut/frames/), nên lần sau gần như tức thì.
import path from 'node:path';
import sharp from 'sharp';
import { readJson } from '../store.js';
import { HttpError } from '../http-error.js';
import { mapLimit } from './probe.js';

// Ngưỡng độ sáng trung bình (0–255) của ảnh 270px: gần như đen / gần như trắng
export const LUMA = { black: 16, white: 240 };
export const SHORT_SEC = 1;
export const FREEZE_TAIL_SEC = 0.5;
const CONCURRENCY = 3;

export async function meanLuma(file) {
  const { channels } = await sharp(file).stats();
  const rgb = channels.slice(0, 3);
  return rgb.reduce((s, c) => s + c.mean, 0) / rgb.length;
}

const tone = (luma) => (luma <= LUMA.black ? 'black' : luma >= LUMA.white ? 'white' : null);

// Hình đứng chạm OUT và dài hơn 0.5s trong phần đoạn đang dùng
export function frozenTail(freeze, srcIn, srcOut) {
  return (freeze ?? []).some(([x, y]) => y >= srcOut - 0.05 && x < srcOut && srcOut - Math.max(x, srcIn) > FREEZE_TAIL_SEC);
}

export function createQa({ results, frames, luma = meanLuma }) {
  const lumaCache = new Map();
  const lumaOf = (file) => {
    if (!lumaCache.has(file)) lumaCache.set(file, luma(file).catch((err) => { lumaCache.delete(file); throw err; }));
    return lumaCache.get(file);
  };

  async function check(jobId, name) {
    const model = await results.load(jobId);
    const tl = model.timelines.find((t) => t.name === name);
    if (!tl?.segments) throw new HttpError(404, 'TIMELINE_NOT_FOUND', 'Timeline not found');
    const { job } = await results.source(jobId);
    const freezeOf = async (label) => (await readJson(path.join(job.cacheDir, 'episodes', `${label}.json`)).catch(() => ({ data: null }))).data?.edges?.freeze;
    const points = await mapLimit(tl.segments, CONCURRENCY, async (s, index) => {
      const { file } = await results.clipPath(jobId, s.clip);
      const fOut = Math.max(s.fa, s.fb - 1);
      const issues = [];
      for (const [edge, f] of [['in', s.fa], ['out', fOut]]) {
        try {
          const t = tone(await lumaOf(await frames.get(job.cacheDir, s.label, file, f, s.cfps)));
          if (t) issues.push(`${t}-${edge}`);
        } catch {
          issues.push(`frame-${edge}`);
        }
      }
      if (s.recOut - s.recIn < SHORT_SEC) issues.push('short');
      if (frozenTail(await freezeOf(s.label), s.srcIn, s.srcOut)) issues.push('freeze-tail');
      return { index, clip: s.clip, label: s.label, recIn: s.recIn, recOut: s.recOut, fIn: s.fa, fOut, cfps: s.cfps, issues };
    });
    return { name, points };
  }

  return { check };
}
