// Gợi ý "phim sub cứng" lúc quét (F20): folder không có SRT thì lấy vài frame dải sub ở 2 tập đầu, Vision đọc thử.
// Đủ frame có chữ nằm trên trục sub → phim có sub in sẵn. Chạy nền sau quét như thumbnail, không chặn bảng ghép.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { OCR_DEFAULTS, frameTexts } from './ocr-cues.js';

// 2 tập × 16 điểm (10–85% tập, cách 5%). Phim mẫu chỉ ~25% khung lấy ngẫu nhiên đang có sub (thoại ngắt quãng,
// đo 19/12/2026: 4/16 khung), nên lấy dày để không sót; ≥ 4 khung có chữ là chắc có sub. Ngưỡng thấp vẫn an toàn
// vì chữ lệch trục / chữ cảnh nhiều dòng / logo cố định đã bị frameTexts bỏ (phim mẫu: 0 khung nhận nhầm)
const EPISODES = 2;
const POINTS = Array.from({ length: 16 }, (_, i) => Math.round((0.1 + i * 0.05) * 100) / 100);
export const MIN_HITS = 4;
const MIN_JPEG = 512;

export const bandFrameArgs = (input, t, out, band = OCR_DEFAULTS.band) => [
  '-v', 'error', '-threads', '2', '-ss', t.toFixed(3), '-i', input, '-frames:v', '1',
  '-vf', `crop=iw:ih*${band[1] - band[0]}:0:ih*${band[0]},scale=720:-2`, '-q:v', '3', '-y', out,
];

// series: đã quét (episodes có dur). run(args): ffmpeg một frame. → { burned, hits, samples, at }
export async function detectBurnedSubs(series, { run, ocr }) {
  const eps = series.episodes.filter((e) => e.label && !e.branch && e.dur).slice(0, EPISODES);
  if (!eps.length) return { burned: false, hits: 0, samples: 0, at: new Date().toISOString() };
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dramacut-burned-'));
  try {
    const files = [];
    for (const ep of eps) {
      for (const p of POINTS) {
        const out = path.join(tmp, `${files.length}.jpg`);
        try {
          await run(bandFrameArgs(path.join(series.videoDir, ep.file), ep.dur * p, out));
          // ffmpeg tua quá cuối file vẫn thoát 0 mà ảnh rỗng/hỏng: không đưa cho Vision
          if ((await fs.stat(out)).size >= MIN_JPEG) files.push(out);
        } catch {
          // frame lỗi: bỏ qua, các frame khác vẫn đủ để đoán
        }
      }
    }
    // frameTexts bỏ luôn logo/watermark (cùng chữ ở > 60% frame): câu sub ở 16 điểm rải đều thì không trùng nhau
    const texts = files.length ? frameTexts(await ocr(files)) : [];
    const hits = texts.filter(Boolean).length;
    return { burned: hits >= MIN_HITS, hits, samples: files.length, at: new Date().toISOString() };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
