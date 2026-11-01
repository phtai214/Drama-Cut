// Wrap sub không mồ côi, chạy trên mọi cue SRT thật của Gold Digger.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { chunks, parseSrt, textLen, twoLines, wrapCue } from '../src/services/builder/srt.js';

const SRT_DIR = path.resolve(import.meta.dirname, '../../fixtures/gd/srt');
const CUES = fs.readdirSync(SRT_DIR).flatMap((f) => parseSrt(fs.readFileSync(path.join(SRT_DIR, f), 'utf8')));
const words = (s) => s.split(/\s+/).filter(Boolean);

describe('parseSrt', () => {
  it('reads every Gold Digger file, skips blocks without a time line', () => {
    expect(CUES.length).toBeGreaterThan(300);
    const cues = parseSrt('\uFEFF1\r\n00:00:01,500 --> 00:00:02.250\r\n Hello \r\n there\r\n\r\nnote only\r\n\r\n2\n00:00:03,000 --> 00:00:04,000\nBye\n');
    expect(cues).toEqual([
      [1.5, 2.25, 'Hello there'],
      [3, 4, 'Bye'],
    ]);
  });
});

describe('wrapCue on real subtitles', () => {
  // Không mồ côi ở mọi mức. Không vượt max_chars chỉ đảm bảo từ 32 ký tự (mặc định): dưới đó bản Python gốc
  // giữ nguyên một khúc dài khi không chia được 2 dòng ≥2 chữ; sửa sẽ lệch golden nên giữ đúng hành vi gốc.
  for (const mx of [24, 28, 32, 36, 42]) {
    for (const single of [false, true]) {
      it(`max_chars ${mx}, ${single ? '1 line' : '2 lines'}: no orphan${mx >= 32 ? ', no overflow' : ''}`, () => {
        for (const [x, y, t] of CUES) {
          const out = wrapCue(x, y, t, { max_chars: mx, single_line: single });
          if (textLen(t) <= mx || words(t).length < 4) {
            expect(out).toEqual([[x, y, t]]);
            continue;
          }
          for (const [, , s] of out) {
            const lines = s.split('\n');
            expect(lines.length).toBeLessThanOrEqual(single ? 1 : 2);
            for (const line of lines) {
              expect(words(line).length, line).toBeGreaterThanOrEqual(2);
              if (mx >= 32) expect(textLen(line), line).toBeLessThanOrEqual(mx);
            }
          }
        }
      });
    }
  }
});

describe('long sentence split', () => {
  const text = 'If it gets infected, you are in serious trouble, so please let me clean it properly before we go back out there.';

  it('splits into back-to-back cues timed by character share', () => {
    const out = wrapCue(10, 16, text, { max_chars: 32, single_line: true });
    expect(out.length).toBeGreaterThan(1);
    expect(out[0][0]).toBe(10);
    expect(out[out.length - 1][1]).toBeCloseTo(16, 9);
    const total = out.reduce((n, [, , s]) => n + textLen(s), 0);
    for (let i = 0; i < out.length; i++) {
      const [a, b, s] = out[i];
      if (i) expect(a).toBe(out[i - 1][1]);
      expect(b - a).toBeCloseTo((6 * textLen(s)) / total, 9);
    }
    expect(out.map(([, , s]) => s).join(' ')).toBe(text);
  });

  it('prefers breaking after punctuation and keeps 2-line cues balanced', () => {
    expect(twoLines(words('Stop it, Daniel will see us'), 20)).toEqual(['Stop it,', 'Daniel will see us']);
    expect(twoLines(words('one two three'), 5)).toBeNull();
  });

  it('chunks never leave a one-word chunk', () => {
    const res = chunks(words('Wait. Stop right there, you two, and listen to me now'), 12);
    expect(res.every((c) => c.length >= 2)).toBe(true);
    expect(res.flat().join(' ')).toBe('Wait. Stop right there, you two, and listen to me now');
  });
});
