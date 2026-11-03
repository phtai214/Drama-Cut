import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseProbe, createProbe, mapLimit } from '../src/services/probe.js';
import { posterEpisode, makeThumbs, frameArgs } from '../src/services/analyze/sheets.js';
import { tempDir } from './helpers.js';

// Output ffprobe thật của Gold Digger 2_A.mp4 và 6.mp4 (rút gọn)
const NTSC = JSON.stringify({ streams: [{ width: 1080, height: 1920, r_frame_rate: '24000/1001', avg_frame_rate: '24000/1001', duration: '90.924167' }], format: { duration: '90.924167' } });
const FILM = JSON.stringify({ streams: [{ width: 1080, height: 1920, r_frame_rate: '24/1', avg_frame_rate: '24/1' }], format: { duration: '108.000000' } });

describe('parseProbe', () => {
  it('fps dạng [num, den], thời lượng 3 số lẻ', () => {
    expect(parseProbe(NTSC)).toEqual({ dur: 90.924, fps: [24000, 1001], w: 1080, h: 1920 });
    expect(parseProbe(FILM)).toEqual({ dur: 108, fps: [24, 1], w: 1080, h: 1920 });
  });

  it('r_frame_rate 0/0 → dùng avg; không có luồng hình → lỗi', () => {
    expect(parseProbe(JSON.stringify({ streams: [{ r_frame_rate: '0/0', avg_frame_rate: '25/1' }], format: {} })).fps).toEqual([25, 1]);
    expect(() => parseProbe(JSON.stringify({ streams: [], format: {} }))).toThrow('no video stream');
  });

  it('createProbe gọi lệnh với đúng file', async () => {
    const seen = [];
    const probe = createProbe({ run: async (f) => (seen.push(f), FILM) });
    expect((await probe('/a/6.mp4')).fps).toEqual([24, 1]);
    expect(seen).toEqual(['/a/6.mp4']);
  });
});

describe('mapLimit', () => {
  it('không quá 3 việc cùng lúc, giữ thứ tự', async () => {
    let running = 0;
    let peak = 0;
    const out = await mapLimit([5, 1, 4, 2, 3, 0, 2], 3, async (ms, i) => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return i;
    });
    expect(peak).toBe(3);
    expect(out).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('thumbnail + poster', () => {
  const ep = (file, label, dur, extra = {}) => ({ file, label, dur, branch: false, ...extra });

  it('poster = tập giữa của nửa đầu, bỏ nhánh phụ', () => {
    const eps = [ep('1.mp4', 'E1', 87), ep('2_.mp4', 'E2', 18), ep('2_B.mp4', 'E2.2', 27, { branch: true }), ep('3.mp4', 'E3', 133), ep('4.mp4', 'E4', 75), ep('5.mp4', 'E5', 70)];
    // 5 tập hợp lệ → nửa đầu 3 tập (E1, E2, E3) → giữa là E2
    expect(posterEpisode(eps).file).toBe('2_.mp4');
    expect(posterEpisode([])).toBeNull();
  });

  it('lệnh ffmpeg cắt 1 frame ở thời điểm cho trước, crop dọc', () => {
    expect(frameArgs('/v/3.mp4', 53.228, '/o.jpg', { w: 144, h: 256 })).toEqual([
      '-v', 'error', '-threads', '2', '-ss', '53.228', '-i', '/v/3.mp4', '-frames:v', '1', '-vf', 'scale=144:256:force_original_aspect_ratio=increase,crop=144:256', '-q:v', '4', '-threads', '2', '-y', '/o.jpg',
    ]);
  });

  it('ảnh mới hơn video thì không làm lại; tập lỗi bị bỏ qua', async () => {
    const videoDir = await tempDir();
    const calls = [];
    const run = async (args) => {
      calls.push(path.basename(args[7]));
      if (args[7].endsWith('bad.mp4')) throw new Error('decode');
      await fs.writeFile(args.at(-1), 'jpg');
    };
    const series = { videoDir, episodes: [ep('1.mp4', 'E1', 80, { mtimeMs: 1 }), ep('bad.mp4', 'E2', 50, { mtimeMs: 1 }), ep('3.mp4', 'E3', 60, { mtimeMs: 1 })] };
    const first = await makeThumbs(series, { run });
    expect(first).toEqual({ thumbs: { '1.mp4': 'thumbs/1.jpg', '3.mp4': 'thumbs/3.jpg' }, poster: 'thumbs/poster.jpg' });
    calls.length = 0;
    await makeThumbs(series, { run });
    // Lần hai chỉ làm lại tập lỗi + poster
    expect(calls.sort()).toEqual(['1.mp4', 'bad.mp4']);
    expect(await fs.readdir(path.join(videoDir, '.dramacut', 'thumbs'))).not.toContain('bad.jpg.tmp.jpg');
  });
});
