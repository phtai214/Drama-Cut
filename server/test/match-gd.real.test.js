// Nghiệm thu F11 trên dữ liệu thật: quét ngược 6 video Gold Digger đã export (Output_v2/video90035…90040) với tập gốc
// phải ra đúng bảng scenario trong story bible (fixtures/gd/match-expected.json). Video quá nặng để commit nên chỉ
// chạy khi có folder phim trên máy và bật DRAMACUT_REAL=1:
//   DRAMACUT_REAL=1 npx vitest run test/match-gd.real.test.js
// Cache khung tập gốc để ở thư mục tạm của hệ thống (không ghi vào folder phim).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createMatcher } from '../src/services/match-outputs.js';
import { episodeGray } from '../src/services/match/frames.js';

const ROOT = process.env.GD_DIR ?? path.join(os.homedir(), 'Downloads', '4. 🟢[실사]Mistaken for a Gold Digger');
const VIDEO = path.join(ROOT, 'Video(영상)');
const EXPECTED = JSON.parse(fs.readFileSync(new URL('../../fixtures/gd/match-expected.json', import.meta.url), 'utf8'));
const ready = process.env.DRAMACUT_REAL === '1' && fs.existsSync(path.join(VIDEO, '.dramacut', 'series.json'));

describe.skipIf(!ready)('quét ngược Gold Digger thật', () => {
  it('6 video ra đúng scenario + tập body như story bible', async () => {
    const s = JSON.parse(fs.readFileSync(path.join(VIDEO, '.dramacut', 'series.json'), 'utf8'));
    const series = { get: async () => ({ ...s, videoDir: VIDEO }) };
    const cache = path.join(os.tmpdir(), 'dramacut-gd-match-cache');
    const out = path.join(ROOT, EXPECTED.folder);
    const files = fs.readdirSync(out).filter((f) => /^video\d+_/.test(f)).sort().map((f) => path.join(out, f));
    const support = fs.mkdtempSync(path.join(os.tmpdir(), 'dramacut-gd-match-'));
    const matcher = createMatcher({ dir: support, series, hub: { broadcast() {} }, epGray: (_c, ep, file, o) => episodeGray(cache, ep, file, o) });
    const t0 = Date.now();
    const rec = await matcher.start({ seriesId: s.id, files });
    await matcher.whenIdle();
    const done = await matcher.get(rec.id);
    console.log(`quét ${files.length} video: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    for (const v of done.videos) console.log(v.exportId, v.scenario, JSON.stringify(v.segments.map((x) => [x.role, x.label, x.t0, x.t1, x.src0, x.src1])));
    // DRAMACUT_DUMP=<file>: lưu kết quả thật làm fixture cho e2e (fixtures/gd/match-real.json)
    if (process.env.DRAMACUT_DUMP) fs.writeFileSync(process.env.DRAMACUT_DUMP, `${JSON.stringify({ ...done, id: 'm1793836800000a1b2c3', at: '2026-11-05T08:00:00.000Z' }, null, 2).replaceAll(os.homedir(), '/Users/trace')}\n`);
    const got = done.videos.map((v) => ({ id: v.exportId, scenario: v.scenario, bodyEps: v.bodyEps }));
    expect(got).toEqual(EXPECTED.videos.map(({ id, scenario, bodyEps }) => ({ id, scenario, bodyEps })));
    for (const want of EXPECTED.videos.filter((x) => x.payoff)) {
      const p = done.videos.find((v) => v.exportId === want.id).payoff[0];
      expect(p.label).toBe(want.payoff.label);
      expect(Math.abs(p.src0 - want.payoff.src0)).toBeLessThan(1.5);
      // Story bible ghi cả phần thẻ chữ/slow-mo ở đuôi payoff (không khớp khung nào): chỉ yêu cầu không vượt quá
      expect(p.src1).toBeLessThan(want.payoff.src1 + 1.5);
    }
  }, 30 * 60_000);
});
