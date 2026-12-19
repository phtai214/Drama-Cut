// F20: sub in sẵn trong video → câu có mốc bằng OCR (Vision). Hàm thuần + CLI giả; chạy thật khi máy có swiftc + ffmpeg.
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { similarity, frameTexts, textsToCues } from '../src/services/analyze/ocr-cues.js';
import { createOcr, OCR_BATCH } from '../src/services/analyze/ocr.js';
import { readBurnedSubs, bandArgs, cuesSrt, sweepStale } from '../src/services/analyze/burned-subs.js';
import { parseSrt } from '../src/services/builder/srt.js';
import { toolEnv } from '../src/config.js';
import { tempDir, hasFfmpeg } from './helpers.js';

// Một dòng OCR ở tâm x, dòng thứ `row` (b: x, y, w, h trong ảnh dải sub)
const line = (t, { x = 0.5, row = 0, c = 1 } = {}) => ({ t, b: [x - 0.2, 0.4 + row * 0.1, 0.4, 0.09], c });

describe('độ giống hai bản OCR', () => {
  it('bỏ dấu câu, hoa/thường; sai một chữ vẫn giống; câu thiếu một dòng nằm trọn trong câu đủ', () => {
    expect(similarity('A waiter?', 'a waiter!')).toBe(1);
    expect(similarity("From tonight on he's mine.", "From tonight on he's mıne.")).toBeGreaterThan(0.9);
    expect(similarity('an alliance years in', 'an alliance years in the making.')).toBe(1);
    expect(similarity('Why should I?', 'Is that a threat?')).toBeLessThan(0.5);
    expect(similarity('No.', 'No I don\'t.')).toBeLessThan(0.8); // chữ ngắn không gộp theo kiểu "nằm trong"
  });
});

describe('chữ từng frame (lọc dòng không phải sub)', () => {
  it('ghép dòng từ trên xuống, bỏ thẻ tên lệch trục, bỏ frame nhiều dòng, bỏ watermark, bỏ dòng tin cậy thấp', () => {
    const sub = [line('an alliance years in', { row: 0 }), line('the making.', { row: 1 })];
    const frames = [
      [...sub].reverse(),
      [line('Allen Voss', { x: 0.28 }), ...sub], // thẻ tên nhân vật lệch trái
      Array.from({ length: 8 }, (_, i) => line(`HOTEL SECURITY ${i}`, { row: i - 3 })), // màn hình trong cảnh
      [line('Mờ', { c: 0.1 })],
      [line('...', {})],
    ];
    expect(frameTexts(frames)).toEqual(['an alliance years in the making.', 'an alliance years in the making.', '', '', '']);
    // Logo cùng chữ ở > 60% số frame bị bỏ, câu sub vẫn giữ
    const logo = line('HypeReels', { row: 3 });
    const withLogo = [[logo, line('Hi.')], [logo, line('Hi.')], [logo], [logo, line('Bye.')]];
    expect(frameTexts(withLogo)).toEqual(['Hi.', 'Hi.', '', 'Bye.']);
  });
});

describe('frame → câu có mốc', () => {
  it('gộp frame liên tiếp cùng câu, nối qua 1 frame OCR trượt, mốc ở giữa hai frame lấy mẫu', () => {
    const t = ['', 'Not whoever.', 'Not whoever.', '', 'Not whoever.', 'A waiter?', 'A waiter!', 'A waiter?', '', '', 'Say what you mean.', 'Say what you mean.'];
    expect(textsToCues(t, { fps: 6, dur: 2 })).toEqual([
      { s: 0.083, e: 0.75, t: 'Not whoever.' },
      { s: 0.75, e: 1.25, t: 'A waiter?' },
      { s: 1.583, e: 2, t: 'Say what you mean.' },
    ]);
  });

  it('câu chỉ thấy 1 frame bị bỏ (chữ cảnh OCR đọc lệch mỗi frame); câu thiếu dòng lấy bản đủ dòng', () => {
    const t = ['Kichous Fiver sr', '', 'an alliance years in', 'an alliance years in the making.', 'an alliance years in the making.'];
    expect(textsToCues(t, { fps: 6 })).toEqual([{ s: 0.25, e: 0.75, t: 'an alliance years in the making.' }]);
  });

  it('SRT ghi ra đọc lại bằng parseSrt của builder', () => {
    const srt = cuesSrt([{ s: 0.083, e: 0.75, t: 'Not whoever.' }, { s: 61.5, e: 62.25, t: 'Is that a threat?' }]);
    expect(parseSrt(srt)).toEqual([[0.083, 0.75, 'Not whoever.'], [61.5, 62.25, 'Is that a threat?']]);
  });

  it('lệnh ffmpeg cắt đúng dải sub ở 6 fps', () => {
    const args = bandArgs('/v/EP1.mp4', '/t/%05d.jpg');
    expect(args.join(' ')).toContain('fps=6,crop=iw:ih*0.4:0:ih*0.5,scale=720:-2');
  });
});

describe('CLI OCR (Vision)', () => {
  it('không biên dịch được thì báo OCR_UNAVAILABLE (không âm thầm trả rỗng)', async () => {
    const dir = await tempDir();
    const src = path.join(dir, 'o.swift');
    await fs.writeFile(src, '// x');
    await expect(createOcr({ src, bin: path.join(dir, 'b'), platform: 'linux' })(['a.jpg'])).rejects.toMatchObject({ code: 'OCR_UNAVAILABLE' });
    const failing = createOcr({ src, bin: path.join(dir, 'b'), platform: 'darwin', sdks: async () => [], run: async () => { throw new Error('swiftc lỗi'); } });
    await expect(failing(['a.jpg'])).rejects.toMatchObject({ code: 'OCR_UNAVAILABLE' });
  });

  it('biên dịch một lần, chia lô ảnh, báo %, truyền ngôn ngữ', async () => {
    const dir = await tempDir();
    const src = path.join(dir, 'o.swift');
    await fs.writeFile(src, '// x');
    const calls = [];
    const run = async (cmd, args) => {
      calls.push([cmd, args.length]);
      if (cmd === 'swiftc') return fs.writeFile(args[args.indexOf('-o') + 1], '');
      expect(args[0]).toBe('--lang=en-US');
      return JSON.stringify(args.slice(1).map(() => [{ t: 'x', b: [0, 0, 1, 1], c: 1 }]));
    };
    const read = createOcr({ src, bin: path.join(dir, 'b'), platform: 'darwin', run });
    const pct = [];
    const files = Array.from({ length: OCR_BATCH + 5 }, (_, i) => `${i}.jpg`);
    expect(await read(files, { onPct: (p) => pct.push(p) })).toHaveLength(files.length);
    await read(['a.jpg']);
    expect(calls.filter(([c]) => c === 'swiftc')).toHaveLength(1);
    expect(pct.at(-1)).toBe(1);
    expect(pct).toHaveLength(2);
  });
});

// Clip 2s: 0–0.8s chữ "Ten years.", 0.8–1.2s trống, 1.2–2s chữ "I know." (sub trắng giữa khung, ở 70% chiều cao)
async function makeSubClip(dir) {
  const W = 360;
  const H = 640;
  const frame = async (name, text) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#3a3530"/>`
      + (text ? `<text x="${W / 2}" y="${H * 0.7}" font-family="Helvetica" font-size="26" font-weight="bold" fill="#fff" text-anchor="middle">${text}</text>` : '') + '</svg>';
    const file = path.join(dir, `${name}.png`);
    await sharp(Buffer.from(svg)).png().toFile(file);
    return file;
  };
  const parts = [[await frame('a', 'Ten years.'), 0.8], [await frame('b', ''), 0.4], [await frame('c', 'I know.'), 0.8]];
  const list = path.join(dir, 'list.txt');
  await fs.writeFile(list, `${parts.map(([f, d]) => `file '${f}'\nduration ${d}`).join('\n')}\nfile '${parts.at(-1)[0]}'\n`);
  const out = path.join(dir, 'sub.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,format=yuv420p', '-t', '2', '-c:v', 'libx264', '-y', out], { env: toolEnv() });
  return out;
}

describe.runIf(process.platform === 'darwin' && hasFfmpeg)('chạy thật: ffmpeg + Vision', () => {
  it('đọc đúng 2 câu, mốc lệch ≤ 1/6s, ghi transcripts/<nhãn>.ocr.srt', async () => {
    const dir = await tempDir();
    const input = await makeSubClip(dir);
    await fs.mkdir(path.join(dir, 'transcripts'));
    let cues;
    try {
      ({ cues } = await readBurnedSubs(input, 2, { cacheDir: dir, label: 'E1', ocr: createOcr({ bin: path.join(dir, 'dc-ocr') }) }));
    } catch (err) {
      if (err.code === 'OCR_UNAVAILABLE') return; // máy không có swiftc dùng được
      throw err;
    }
    expect(cues.map((c) => c.t)).toEqual(['Ten years.', 'I know.']);
    expect(Math.abs(cues[0].s - 0)).toBeLessThanOrEqual(1 / 6);
    expect(Math.abs(cues[0].e - 0.8)).toBeLessThanOrEqual(1 / 6);
    expect(Math.abs(cues[1].s - 1.2)).toBeLessThanOrEqual(1 / 6);
    expect(cues[1].e).toBe(2);
    const srt = await fs.readFile(path.join(dir, 'transcripts', 'E1.ocr.srt'), 'utf8');
    expect(parseSrt(srt).map((c) => c[2])).toEqual(['Ten years.', 'I know.']);
    expect((await fs.readdir(path.join(dir, 'transcripts'))).filter((f) => f.startsWith('.tmp'))).toEqual([]);
  }, 240_000);
});

describe('dọn thư mục tạm OCR bị bỏ dở', () => {
  it('xóa thư mục của process đã chết, giữ của process đang chạy', async () => {
    const dir = await tempDir();
    const dead = path.join(dir, '.tmp-ocr-E4-999999999');
    const live = path.join(dir, `.tmp-ocr-E5-${process.pid}`);
    await fs.mkdir(dead);
    await fs.mkdir(live);
    await fs.writeFile(path.join(dir, 'E1.ocr.srt'), 'x');
    await sweepStale(dir);
    expect((await fs.readdir(dir)).sort()).toEqual([`.tmp-ocr-E5-${process.pid}`, 'E1.ocr.srt']);
  });
});

describe('lọc rác OCR', () => {
  it('bỏ chấm tròn ở mép chữ, giữ dấu ba chấm mở câu', () => {
    const line = (t) => [{ t, b: [0.3, 0.3, 0.4, 0.1], c: 1 }];
    expect(frameTexts([line('.••Easy.'), line('...Wait.'), line('No • way')])).toEqual(['Easy.', '...Wait.', 'No way']);
  });
});
