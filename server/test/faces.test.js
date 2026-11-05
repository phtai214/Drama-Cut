import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createFaceDetector } from '../src/services/analyze/faces.js';
import { withFaces } from '../src/services/analyze/frame-score.js';
import { tempDir } from './helpers.js';

describe('nhận diện mặt cho thumbnail (Vision)', () => {
  it('ô có mặt được cộng điểm, ô đen vẫn 0, không có Vision thì giữ nguyên', () => {
    expect(withFaces([0.5, 0.5, 0], [0, 0.3, 1])).toEqual([0.5, 0.5 + 0.6 * 0.9, 0]);
    expect(withFaces([0.4], null)).toEqual([0.4]);
  });

  it('không phải macOS / biên dịch lỗi → null (chấm như cũ)', async () => {
    const dir = await tempDir();
    const src = path.join(dir, 'f.swift');
    await fs.writeFile(src, '// x');
    expect(await createFaceDetector({ src, bin: path.join(dir, 'b'), platform: 'linux' })(['a.jpg'], { cols: 12, rows: 6 })).toBeNull();
    const failing = createFaceDetector({ src, bin: path.join(dir, 'b'), platform: 'darwin', run: async () => { throw new Error('swiftc lỗi'); } });
    expect(await failing(['a.jpg'], { cols: 12, rows: 6 })).toBeNull();
  });

  it('biên dịch xong thì đổi diện tích mặt (trên cả tấm) thành tỉ lệ trên ô', async () => {
    const dir = await tempDir();
    const src = path.join(dir, 'f.swift');
    await fs.writeFile(src, '// x');
    const calls = [];
    const run = async (cmd, args) => {
      calls.push(cmd);
      if (cmd === 'swiftc') return fs.writeFile(args[args.indexOf('-o') + 1], '');
      return JSON.stringify([[0, 1 / 72 / 4]]);
    };
    const detect = createFaceDetector({ src, bin: path.join(dir, 'b'), platform: 'darwin', run });
    expect(await detect(['p1.jpg'], { cols: 12, rows: 6 })).toEqual([[0, 0.25]]);
    await detect(['p1.jpg'], { cols: 12, rows: 6 });
    expect(calls.filter((c) => c === 'swiftc')).toHaveLength(1); // biên dịch một lần
  });

  it.runIf(process.platform === 'darwin')('chạy thật: biên dịch faces.swift và đọc được ảnh', async () => {
    const dir = await tempDir();
    const sharp = (await import('sharp')).default;
    const img = path.join(dir, 'blank.jpg');
    await sharp({ create: { width: 288, height: 256, channels: 3, background: '#808080' } }).jpeg().toFile(img);
    const res = await createFaceDetector({ bin: path.join(dir, 'dc-faces') })([img], { cols: 2, rows: 1 });
    // Máy không có swiftc dùng được → null; có thì ảnh xám không có mặt
    if (res) expect(res).toEqual([[0, 0]]);
  }, 180_000);
});
