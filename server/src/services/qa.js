// QA điểm cắt của một timeline (F09): mỗi event (đoạn đã gộp, đúng thứ sẽ vào XML) lấy frame IN và OUT−1,
// đo độ sáng để bắt frame đen/trắng ngay tại điểm cắt, báo đoạn < 1s và hình đứng > 0.5s ở đuôi (edges.freeze của tập).
// F12: so 3 frame liền ở IN (IN..IN+2) và OUT (OUT−3..OUT−1) để bắt đứng hình ngắn ngay điểm cắt mà
// freezedetect (≥0.5s) bỏ sót; lần QA cũ của cùng timeline bị hủy khi có lần mới; cache trong bộ nhớ có trần.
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
// Sai khác trung bình (0–255) giữa hai frame liền kề thu nhỏ 32×57 xám. Đo trên Gold Digger thật (05/11/2026):
// cảnh thoại tĩnh vẫn 0.25–0.6 (nhiễu nén), frame lặp do đổi fps cho 0 nhưng chỉ một cặp. Đứng hình thật = 3 frame
// liền giống hệt, nên cần CẢ HAI cặp liền nhau dưới ngưỡng này
export const FREEZE_DIFF = 0.1;
const CACHE_MAX = 2000;

// Map có trần: quá thì bỏ mục cũ nhất (thứ tự chèn), server chạy lâu không phình bộ nhớ (nợ F09)
function boundedCache(max = CACHE_MAX) {
  const m = new Map();
  return {
    get: (k) => m.get(k),
    has: (k) => m.has(k),
    delete: (k) => m.delete(k),
    set(k, v) {
      m.set(k, v);
      if (m.size > max) m.delete(m.keys().next().value);
    },
    get size() {
      return m.size;
    },
  };
}

export async function frameDiff(a, b) {
  const gray = (f) => sharp(f).resize(32, 57, { fit: 'fill' }).grayscale().raw().toBuffer();
  const [x, y] = await Promise.all([gray(a), gray(b)]);
  let sum = 0;
  for (let i = 0; i < x.length; i += 1) sum += Math.abs(x[i] - y[i]);
  return sum / x.length;
}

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

export function createQa({ results, frames, luma = meanLuma, diff = frameDiff }) {
  const lumaCache = boundedCache();
  const diffCache = boundedCache();
  const memo = (cache, key, fn) => {
    if (!cache.has(key)) cache.set(key, fn().catch((err) => { cache.delete(key); throw err; }));
    return cache.get(key);
  };
  const lumaOf = (file) => memo(lumaCache, file, () => luma(file));
  const diffOf = (a, b) => memo(diffCache, `${a}|${b}`, () => diff(a, b));
  const inflight = new Map();

  async function check(jobId, name) {
    // Mở Inspector khi rev đổi: lần QA cũ của cùng timeline dừng lấy frame tiếp
    const key = `${jobId}|${name}`;
    inflight.get(key)?.abort();
    const ctrl = new AbortController();
    inflight.set(key, ctrl);
    try {
      return await run(jobId, name, ctrl.signal);
    } finally {
      if (inflight.get(key) === ctrl) inflight.delete(key);
    }
  }

  async function run(jobId, name, signal) {
    const model = await results.load(jobId);
    const tl = model.timelines.find((t) => t.name === name);
    if (!tl?.segments) throw new HttpError(404, 'TIMELINE_NOT_FOUND', 'Timeline not found');
    const { job } = await results.source(jobId);
    const freezeOf = async (label) => (await readJson(path.join(job.cacheDir, 'episodes', `${label}.json`)).catch(() => ({ data: null }))).data?.edges?.freeze;
    const points = await mapLimit(tl.segments, CONCURRENCY, async (s, index) => {
      if (signal.aborted) throw new HttpError(409, 'QA_SUPERSEDED', 'A newer QA run replaced this one');
      const { file } = await results.clipPath(jobId, s.clip);
      const fOut = Math.max(s.fa, s.fb - 1);
      const grab = (f) => frames.get(job.cacheDir, s.label, file, f, s.cfps);
      const issues = [];
      for (const [edge, f, dir] of [['in', s.fa, 1], ['out', fOut, -1]]) {
        try {
          const img = await grab(f);
          const t = tone(await lumaOf(img));
          if (t) issues.push(`${t}-${edge}`);
          // Frame đen/trắng thì đã báo; đoạn quá ngắn (< 3 frame) thì không so được
          else if (s.fb - s.fa >= 3) {
            const [b, c] = [await grab(f + dir), await grab(f + 2 * dir)];
            if ((await diffOf(img, b)) < FREEZE_DIFF && (await diffOf(b, c)) < FREEZE_DIFF) issues.push(`freeze-${edge}`);
          }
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
