// F06: đo đầu/đuôi, scene, contact sheet, chọn frame, thoại. Clip mẫu tạo bằng ffmpeg: 0.2s đen đầu, 1s đứng hình cuối.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { parseDetect, suggestTrim, detectEdges, edgeArgs } from '../src/services/analyze/edges.js';
import { parseScenes, detectScenes } from '../src/services/analyze/scenes.js';
import { makeSheets, frameCount, labelSvg, sheetArgs } from '../src/services/analyze/contact-sheet.js';
import { frameScore, pickFrame } from '../src/services/analyze/frame-score.js';
import { readCues, transcribe, whisperArgs } from '../src/services/analyze/transcript.js';
import { countFrames } from '../src/services/probe.js';
import { tempDir, makeClip, hasFfmpeg } from './helpers.js';

let clipDir;
let clip;
beforeAll(async () => {
  if (!hasFfmpeg) return;
  clipDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dramacut-clip-'));
  clip = await makeClip(clipDir);
  return () => fs.rm(clipDir, { recursive: true, force: true });
});

describe('edges', () => {
  it('đọc log detect, cộng offset, khoảng chưa đóng kéo tới cuối', () => {
    const log = [
      '[blackdetect @ 0x1] black_start:0 black_end:0.208333 black_duration:0.208333',
      '[freezedetect @ 0x2] lavfi.freezedetect.freeze_start: 3.166667',
      '[silencedetect @ 0x3] silence_start: 1.5',
      '[silencedetect @ 0x3] silence_end: 2.5 | silence_duration: 1',
    ].join('\n');
    expect(parseDetect(log, 10, 14.2)).toEqual({ black: [[10, 10.208]], freeze: [[13.167, 14.2]], silence: [[11.5, 12.5]] });
  });

  it('gộp khoảng liền ở mép, không cắt vào thoại', () => {
    const found = { black: [[0, 0.2]], freeze: [[0.2, 0.9], [60, 61]], silence: [[95, 100]] };
    expect(suggestTrim(found, 100)).toEqual({ headIn: 0.9, tailOut: 95 });
    expect(suggestTrim(found, 100, [{ s: 0.5, e: 1 }, { s: 90, e: 96.4 }])).toEqual({ headIn: 0.5, tailOut: 96.4 });
    expect(suggestTrim({ black: [[0, 100]], freeze: [], silence: [] }, 100)).toEqual({ headIn: 0, tailOut: 100 });
  });

  it('lệnh có -threads 2, lấy audio nếu có', () => {
    const args = edgeArgs('/a b/ép 1.mp4', 92, 8);
    expect(args).toContain('/a b/ép 1.mp4');
    expect(args.join(' ')).toContain('-threads 2');
    expect(args).toContain('0:a:0?');
  });

  it.runIf(hasFfmpeg)('clip mẫu: headIn sau màn đen 0.2s, tailOut trước 1s đứng hình', async () => {
    const r = await detectEdges(clip, 4.2);
    expect(r.headIn).toBeCloseTo(0.2, 1);
    expect(r.tailOut).toBeGreaterThan(3.1);
    expect(r.tailOut).toBeLessThan(3.25);
    expect(r.black[0][0]).toBe(0);
  });
});

describe('scenes + frames', () => {
  it('đọc pts_time từ showinfo', () => {
    const log = '[Parsed_showinfo_2 @ 0x7] config in time_base: 1/12288\n[Parsed_showinfo_2 @ 0x7] n:   0 pts:   2560 pts_time:0.208333 duration: 512\n[Parsed_showinfo_2 @ 0x7] n:   1 pts: 9 pts_time:41.5 x';
    expect(parseScenes(log)).toEqual([0.208, 41.5]);
  });

  it.runIf(hasFfmpeg)('clip mẫu: cắt từ đen sang hình là một điểm đổi shot; đếm frame', async () => {
    const scenes = await detectScenes(clip, 4.2);
    expect(scenes[0]).toBeCloseTo(0.208, 2);
    expect(await countFrames(clip)).toBe(100);
  });
});

describe('contact sheet', () => {
  it('số frame, lưới, nhãn', () => {
    expect(frameCount(133.07, 1)).toBe(134);
    expect(frameCount(72, 1)).toBe(72);
    expect(frameCount(10, 0.5)).toBe(5);
    expect(sheetArgs('in.mp4', 'o/%d.jpg', { fps: 0.5, w: 108, h: 192, tile: [10, 8] }).join(' ')).toContain('floor(t*0.5)\\,floor(prev_selected_t*0.5))\',scale=108:192:force_original_aspect_ratio=increase,crop=108:192,tile=10x8');
    const svg = labelSvg(['E3@0', 'E3@2', '<x>'], { w: 108, h: 192, tile: [10, 8] });
    expect(svg).toContain('width="1080" height="1536"');
    expect(svg).toContain('>E3@2<');
    expect(svg).toContain('&lt;x&gt;');
  });

  it.runIf(hasFfmpeg)('clip mẫu: 1 tấm 12×6 có điểm từng giây, sheet hook có nhãn tập', async () => {
    const cacheDir = await tempDir();
    const r = await makeSheets(clip, 4.2, { cacheDir, prefix: 'E1', score: true });
    expect(r.files).toEqual(['sheets/E1_1.jpg']);
    expect(r.scores).toHaveLength(5);
    expect(r.scores[0]).toBe(0); // giây 0 là màn đen
    const meta = await sharp(path.join(cacheDir, r.files[0])).metadata();
    expect([meta.width, meta.height]).toEqual([144 * 12, 256 * 6]);
    const hook = await makeSheets(clip, 4.2, { cacheDir, prefix: 'E1_h', spec: { fps: 0.5, w: 108, h: 192, tile: [10, 8] }, tag: 'E1' });
    expect(hook.files).toEqual(['sheets/E1_h_1.jpg']);
    expect((await fs.readdir(path.join(cacheDir, 'sheets'))).sort()).toEqual(['E1_1.jpg', 'E1_h_1.jpg']);
  });
});

describe('chọn frame đẹp', () => {
  it('loại tối/cháy, thích nét', () => {
    expect(frameScore({ mean: 20, sd: 30, lap: 30 })).toBe(0);
    expect(frameScore({ mean: 240, sd: 30, lap: 30 })).toBe(0);
    expect(frameScore({ mean: 120, sd: 60, lap: 30 })).toBeGreaterThan(frameScore({ mean: 120, sd: 60, lap: 5 }));
  });
  it('chỉ trong 20–70% tập, tránh điểm đổi shot', () => {
    const scores = Array.from({ length: 100 }, (_, t) => (t === 50 ? 0.9 : t === 10 ? 1 : t === 40 ? 0.8 : 0.1));
    expect(pickFrame(scores, 100)).toBe(50);
    expect(pickFrame(scores, 100, [50.2])).toBe(40);
    expect(pickFrame(new Array(100).fill(0), 100)).toBe(40);
  });
});

describe('thoại', () => {
  it('SRT → cues {s, e, t}', async () => {
    const dir = await tempDir();
    const f = path.join(dir, 'a.srt');
    await fs.writeFile(f, '﻿1\r\n00:00:03,753 --> 00:00:05,005\r\nNot here\r\neither.\r\n\r\n2\r\n00:00:06,000 --> 00:00:07,000\r\n\r\n');
    expect(await readCues(f)).toEqual([{ s: 3.753, e: 5.005, t: 'Not here either.' }]);
  });

  it('Whisper: tách WAV rồi whisper-cli, ghi transcripts/<nhãn>.srt', async () => {
    const cacheDir = await tempDir();
    const calls = [];
    const run = async (cmd, args, { onPct }) => {
      calls.push(cmd);
      onPct?.(1);
      if (cmd === 'whisper-cli') await fs.writeFile(`${args[args.indexOf('-of') + 1]}.srt`, '1\n00:00:01,000 --> 00:00:02,000\nHi\n');
      return { stderr: '' };
    };
    const pcts = [];
    const rel = await transcribe('/v/3.mp4', 60, { cacheDir, label: 'E3', model: '/m.bin', run, onPct: (p) => pcts.push(p) });
    expect(rel).toBe('transcripts/E3.srt');
    expect(calls).toEqual(['ffmpeg', 'whisper-cli']);
    expect(pcts).toEqual([0.1, 1]);
    expect(await fs.readdir(path.join(cacheDir, 'transcripts'))).toEqual(['E3.srt']);
    expect(whisperArgs('/m.bin', 'a.wav', 'o')).toEqual(['-m', '/m.bin', '-l', 'auto', '-t', '4', '-pp', '-osrt', '-of', 'o', '-f', 'a.wav']);
    expect(whisperArgs('/m.bin', 'a.wav', 'o', 2)).toContain('2');
    await expect(transcribe('/v/3.mp4', 60, { cacheDir, label: 'E3', model: '', run })).rejects.toMatchObject({ code: 'WHISPER_MODEL_MISSING' });
  });
});
