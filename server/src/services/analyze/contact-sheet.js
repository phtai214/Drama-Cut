// Contact sheet: một frame mỗi 1/fps giây, ghép lưới (ffmpeg tile), rồi ghi số giây lên từng ô bằng sharp
// (ffmpeg brew không có drawtext). Sheet thường 1 fps 144×256 12×6, nhãn "83"; sheet quét hook theo job.hookScan, nhãn "E3@42".
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { runTool, FFMPEG_HEAD, THREADS } from '../tool-run.js';
import { scoreCells, withFaces } from './frame-score.js';

// libvips mặc định dùng mọi nhân: giữ 2 như ffmpeg
sharp.concurrency(2);

export const SHEET = { fps: 1, w: 144, h: 256, tile: [12, 6] };

// Frame đầu tiên của mỗi ô 1/fps giây (bộ lọc fps lấy lệch ~¼ giây nên nhãn sẽ sai); escape dấu phẩy trong biểu thức
const pickEvery = (fps) => `select='isnan(prev_selected_t)+gt(floor(t*${fps})\\,floor(prev_selected_t*${fps}))'`;

export const sheetArgs = (input, pattern, { fps, w, h, tile: [c, r] }) => [
  ...FFMPEG_HEAD, '-i', input, '-an',
  '-vf', `${pickEvery(fps)},scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},tile=${c}x${r}`,
  '-fps_mode', 'passthrough', '-q:v', '4', ...THREADS, '-progress', 'pipe:1', '-y', pattern,
];

// Số frame fps lấy ra: t = 0, 1/fps, … < dur
export const frameCount = (dur, fps) => Math.max(1, Math.ceil(dur * fps - 1e-6));

const esc = (s) => String(s).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);

export function labelSvg(labels, { w, h, tile: [cols, rows] }) {
  const size = Math.max(10, Math.round(w / 11));
  const pad = 3;
  const items = labels.map((text, i) => {
    const x = (i % cols) * w;
    const y = Math.floor(i / cols) * h;
    const bw = Math.round(text.length * size * 0.62 + pad * 2);
    return `<rect x="${x}" y="${y}" width="${bw}" height="${size + pad * 2}" fill="#000" fill-opacity="0.65"/>`
      + `<text x="${x + pad}" y="${y + pad + size * 0.85}" font-family="Menlo, Monaco, monospace" font-size="${size}" fill="#fff">${esc(text)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * w}" height="${rows * h}">${items.join('')}</svg>`;
}

const fmtSec = (t) => String(Math.round(t * 100) / 100);

// → { files: ['sheets/E3_1.jpg', …], scores: [điểm theo từng frame] | null }
// prefix: 'E3' (sheet thường) hoặc 'E3_h' (hook); tag: nhãn tập trước "@" cho sheet hook
// faces(files, {cols, rows}): nhận diện mặt từng ô (faces.js) khi score; không có thì chỉ chấm nét/sáng
export async function makeSheets(input, dur, { cacheDir, prefix, spec = SHEET, tag = null, score = false, faces = null, run = runTool, signal, onPct }) {
  const dir = path.join(cacheDir, 'sheets');
  const tmp = path.join(dir, `.tmp-${prefix}-${process.pid}`);
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp, { recursive: true });
  try {
    await run('ffmpeg', sheetArgs(input, path.join(tmp, '%d.jpg'), spec), { signal, onPct, dur });
    const per = spec.tile[0] * spec.tile[1];
    const total = frameCount(dur, spec.fps);
    const pages = Math.ceil(total / per);
    const files = [];
    const scores = [];
    for (let k = 1; k <= pages; k++) {
      const raw = path.join(tmp, `${k}.jpg`);
      const count = Math.min(per, total - (k - 1) * per);
      if (score) scores.push(...(await scoreCells(raw, { w: spec.w, h: spec.h, cols: spec.tile[0], rows: spec.tile[1], count })));
      const labels = Array.from({ length: count }, (_, i) => {
        const t = fmtSec(((k - 1) * per + i) / spec.fps);
        return tag ? `${tag}@${t}` : t;
      });
      const rel = `sheets/${prefix}_${k}.jpg`;
      const out = path.join(cacheDir, rel);
      await sharp(raw).composite([{ input: Buffer.from(labelSvg(labels, spec)), top: 0, left: 0 }]).jpeg({ quality: 82 }).toFile(`${out}.tmp.jpg`);
      await fs.rename(`${out}.tmp.jpg`, out);
      files.push(rel);
    }
    await removeStale(dir, prefix, pages);
    if (!score) return { files, scores: null };
    const found = faces ? await faces(Array.from({ length: pages }, (_, k) => path.join(tmp, `${k + 1}.jpg`)), { cols: spec.tile[0], rows: spec.tile[1] }) : null;
    return { files, scores: withFaces(scores, found && found.flatMap((cells, k) => cells.slice(0, Math.min(per, total - k * per)))) };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

// Video ngắn lại sau khi sửa: bỏ các trang cũ thừa của đúng tập này (chỉ trong .dramacut/sheets)
async function removeStale(dir, prefix, pages) {
  const re = new RegExp(`^${prefix.replace(/[.]/g, '\\.')}_(\\d+)\\.jpg$`);
  for (const name of await fs.readdir(dir)) {
    const m = re.exec(name);
    if (m && Number(m[1]) > pages) await fs.rm(path.join(dir, name), { force: true });
  }
}
