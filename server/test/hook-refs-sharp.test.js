// F17: ảnh ref hook AI lấy frame nét nhất quanh giây Claude chọn, không lấn sang shot khác; editor chọn tay thì giữ.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toolEnv } from '../src/config.js';
import { createRefs, episodeSource, sharpestFrame, shotFrames } from '../src/services/hooks/refs.js';
import { hasFfmpeg, tempDir } from './helpers.js';

const log = (blurs) => blurs.map((b, k) => `[Parsed_metadata_2] frame:${k} pts:${k}\n[Parsed_metadata_2] lavfi.blur=${b}`).join('\n');

describe('chọn frame nét', () => {
  it('lấy frame blur nhỏ nhất, hòa thì gần frame Claude chọn, nan bỏ qua', () => {
    expect(sharpestFrame(log([5, 4, 3, 4, 2.5]), 20, 22)).toBe(24);
    expect(sharpestFrame(log([3, 4, 3, 4, 3]), 20, 23)).toBe(22);
    expect(sharpestFrame(log(['nan', 'nan']), 20, 21)).toBe(21);
    expect(sharpestFrame(log([1, 4, 3]), 20, 21, [21, 30])).toBe(22);
  });

  it('khoảng frame của shot chứa frame, chừa 1 frame ở mép', () => {
    expect(shotFrames([1, 2], 36, 24)).toEqual([25, 47]);
    expect(shotFrames([], 10, 24)).toEqual([0, Infinity]);
  });
});

describe('xuất PNG nét (ffmpeg thật)', () => {
  it.skipIf(!hasFfmpeg)('frame 26 nét giữa các frame nhòe; shot đổi ở 1.05s thì không vượt qua; chọn tay giữ nguyên', async () => {
    const dir = await tempDir();
    const file = path.join(dir, '8.mp4');
    // Ô cờ, độ sáng trung bình ≈ 4n + 60 để biết frame nào; mọi frame nhòe trừ frame 26
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=128x192:r=24:d=2.5', '-vf',
      "geq=lum='N*4+40+40*mod(floor(X/8)+floor(Y/8)\\,2)':cb=128:cr=128,gblur=sigma=6:enable='not(between(t\\,1.07\\,1.1))'",
      '-c:v', 'libx264', '-qp', '0', '-pix_fmt', 'yuv420p', '-y', file], { env: toolEnv() });
    const job = { jobId: 'j1', cacheDir: path.join(dir, '.dramacut') };
    const base = episodeSource({ videoDir: dir, episodes: [{ label: 'E8', file: '8.mp4', fps: [24, 1], dur: 2.5 }] }, 'E8');
    const frameOf = async (out) => {
      const { channels } = await sharp(out).greyscale().stats();
      return Math.round(((channels[0].mean * 219) / 255 + 16 - 60) / 4);
    };
    const refs = createRefs({});
    expect(await frameOf(await refs.exportPng(job, { ...base, scenes: [] }, { who: 'A', ep: 'E8', t: 1.0 }))).toBe(26);
    expect(await frameOf(await refs.exportPng(job, { ...base, scenes: [1.05] }, { who: 'B', ep: 'E8', t: 1.0 }))).toBeLessThanOrEqual(24);
    expect(await frameOf(await refs.exportPng(job, { ...base, scenes: [] }, { who: 'C', ep: 'E8', t: 1.0, t0: 1.2 }))).toBe(24);
  });
});
