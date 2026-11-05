// F11 Quét ngược: so khung (tương quan chuẩn hóa), gộp đoạn như match_outputs.py, vai trò + scenario theo 6 video
// Gold Digger trong story bible, khung ffmpeg thật (4fps, 18×32, cache), cả lần quét trên video tổng hợp, sửa tay.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { toolEnv } from '../src/config.js';
import { bestMatches, buildRuns, frameHits } from '../src/services/match/correlate.js';
import { assignRoles, describe as describeScenario, toSegments } from '../src/services/match/scenario.js';
import { D, episodeGray, extractGray, normalize } from '../src/services/match/frames.js';
import { createMatcher } from '../src/services/match-outputs.js';
import { hasFfmpeg, tempDir } from './helpers.js';

// Thứ tự tập GD (series.json thật): chỉ số trong mảng = order
const GD_EPS = ['E1', 'E2', 'E2.1', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10'].map((label, order) => ({ label, order }));
const ep = (label) => GD_EPS.findIndex((e) => e.label === label);

// Dựng dãy khung 4fps từ mô tả: [nhãn tập, giây nguồn đầu, độ dài] hoặc [null, độ dài]
function hitsOf(parts) {
  const out = [];
  for (const p of parts) {
    const [label, a, len] = p[0] ? p : [null, 0, p[1]];
    for (let k = 0; k < Math.round(len * 4); k++) out.push(label ? { ep: ep(label), src: a + k / 4 } : { ep: -1, src: 0 });
  }
  return out;
}
const scen = (parts, opts) => {
  const segs = assignRoles(toSegments(buildRuns(hitsOf(parts)), GD_EPS));
  return { segs, ...describeScenario(segs, opts) };
};

describe('vai trò + scenario (6 video Gold Digger, story bible 30/10/2026)', () => {
  it('90035 Hook AI + Time + E3', () => {
    const r = scen([[null, 6.5], ['E3', 0, 133], ['E4', 1, 74], [null, 5]]);
    expect(r).toMatchObject({ scenario: 'Hook AI + Time + E3', type: 'C', aiLen: 6.5, bodyEps: ['E3', 'E4'], endCard: 5 });
  });
  it('90036 Pay Off E2.1 (2_A 48–58) + Time + E1, body E1 từ 13s', () => {
    const r = scen([['E2.1', 48, 9.5], ['E1', 13, 74], ['E2', 0, 18], ['E2.1', 0, 87], ['E3', 0, 82], [null, 5]]);
    expect(r).toMatchObject({ scenario: 'Pay Off E2.1 + Time + E1', type: 'A/B', bodyEps: ['E1', 'E2', 'E2.1', 'E3'] });
    expect(r.payoff).toEqual([{ label: 'E2.1', src0: 48, src1: 57.5, len: 9.5 }]);
  });
  it('90038 Pay Off E3 112.8–126.3 rồi body chính E3 từ 25.7: tách đoạn cùng tập khi giây nguồn nhảy lùi', () => {
    const r = scen([['E3', 112.8, 10.5], ['E3', 25.7, 107], ['E4', 0, 75], ['E5', 0, 70], ['E6', 0, 108], ['E7', 0, 92], [null, 5]]);
    expect(r.scenario).toBe('Pay Off E3 + Time + E3');
    expect(r.payoff[0]).toMatchObject({ label: 'E3', src0: 112.8 });
    expect(r.bodyEps).toEqual(['E3', 'E4', 'E5', 'E6', 'E7']);
  });
  it('90037 / 90039 / 90040 Hook AI', () => {
    expect(scen([[null, 7.5], ['E2.1', 0, 90], ['E3', 0, 133], [null, 5]]).scenario).toBe('Hook AI + Time + E2.1');
    expect(scen([[null, 10], ['E6', 94, 14], ['E7', 0, 92], ['E8', 0, 122], ['E9', 0, 84], ['E10', 0, 98], [null, 5]]).scenario).toBe('Hook AI + Time + E6');
    expect(scen([[null, 6.5], ['E5', 0, 70], ['E6', 0, 108], ['E9', 0, 84], [null, 5]], { timer: false }).scenario).toBe('Hook AI + E5');
  });
  it('nhiễu ngắn gộp vào đoạn trước; cắt tỉa nhỏ trong cùng tập vẫn một đoạn', () => {
    const r = scen([[null, 6], ['E5', 0, 8.3], ['E5', 13.0, 8.8], [null, 1], ['E5', 22.8, 20], ['E9', 3, 1], ['E6', 0, 30], [null, 5]]);
    expect(r.segs.map((s) => [s.role, s.label])).toEqual([['ai-hook', null], ['body', 'E5'], ['body', 'E6'], ['end-card', null]]);
  });
  it('không có hook: scenario chỉ là tập mở body', () => {
    expect(scen([['E1', 0, 60], ['E2', 0, 18]]).scenario).toBe('E1');
  });
});

describe('so khung', () => {
  it('normalize: khung phẳng → 0, khung giống nhau → tương quan 1, đảo màu → −1', () => {
    const a = new Uint8Array(D).map((_, k) => (k * 37) % 256);
    const inv = a.map((v) => 255 - v);
    const N = normalize(new Uint8Array([...a, ...inv, ...new Uint8Array(D).fill(90)]));
    const dot = (i, j) => { let s = 0; for (let k = 0; k < D; k++) s += N[i * D + k] * N[j * D + k]; return s; };
    expect(dot(0, 0)).toBeCloseTo(1, 4);
    expect(dot(0, 1)).toBeCloseTo(-1, 4);
    expect(dot(2, 2)).toBe(0);
  });
  it('bestMatches + frameHits: đúng tập, đúng giây nguồn, dưới ngưỡng = ??', () => {
    const rnd = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) * 255;
    const r = rnd(7);
    const S = normalize(new Uint8Array(10 * D).map(r));
    const O = new Float32Array(3 * D);
    O.set(S.subarray(7 * D, 8 * D), 0);
    O.set(S.subarray(2 * D, 3 * D), D);
    O.set(normalize(new Uint8Array(D).map(rnd(99))), 2 * D);
    const hits = frameHits(bestMatches(O, S), [0, 5]);
    expect(hits).toEqual([{ ep: 1, src: 0.5 }, { ep: 0, src: 0.5 }, { ep: -1, src: 0 }]);
  });
});

// Video tổng hợp: hai "tập" khác hẳn nhau, video export = màn xám (hook AI) + đoạn tập 2 + đoạn tập 1 + màn xám (end card)
function synth(dir) {
  const run = (args) => execFileSync('ffmpeg', ['-v', 'error', ...args, '-y'], { env: toolEnv() });
  const e1 = path.join(dir, '1.mp4');
  const e2 = path.join(dir, '2.mp4');
  const out = path.join(dir, 'video90099_hypereels_en_20s_1080x1920_trace_051126.mp4');
  run(['-f', 'lavfi', '-i', 'testsrc2=s=180x320:r=24:d=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', e1]);
  run(['-f', 'lavfi', '-i', 'mandelbrot=s=180x320:r=24', '-t', '12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', e2]);
  run(['-f', 'lavfi', '-i', 'color=gray:s=180x320:r=24:d=4', '-ss', '6', '-t', '5', '-i', e2, '-t', '7', '-i', e1, '-f', 'lavfi', '-i', 'color=gray:s=180x320:r=24:d=3',
    '-filter_complex', '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0[v]', '-map', '[v]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', out]);
  return { e1, e2, out };
}

describe.skipIf(!hasFfmpeg)('ffmpeg thật', () => {
  it('khung 4fps 18×32, cache theo size+mtime', async () => {
    const dir = await tempDir();
    const { e1 } = synth(dir);
    const g = await extractGray(e1);
    expect(g.length / D).toBe(48);
    const cache = path.join(dir, '.dramacut');
    const a = await episodeGray(cache, { label: 'E1' }, e1);
    expect(JSON.parse(await fs.readFile(path.join(cache, 'match', 'E1.json'), 'utf8'))).toMatchObject({ frames: 48, file: '1.mp4' });
    const b = await episodeGray(cache, { label: 'E1' }, e1, {}, );
    expect(Buffer.compare(Buffer.from(a), Buffer.from(b))).toBe(0);
  }, 30_000);

  it('cả lần quét: hook AI 4s, payoff tập 2 @6, body tập 1, end card; SSE; sửa tay vai trò + chữ scenario', async () => {
    const dir = await tempDir();
    const { out } = synth(dir);
    const events = [];
    const hub = { broadcast: (type, data) => events.push([type, data]) };
    const s = { id: 'syn', title: 'Synthetic', code: 'SYN', videoDir: dir, episodes: [{ label: 'E1', file: '1.mp4' }, { label: 'E2', file: '2.mp4' }] };
    const matcher = createMatcher({ dir: path.join(dir, 'support'), series: { get: async () => s }, hub });
    const rec = await matcher.start({ seriesId: 'syn', files: [out] });
    expect(rec).toMatchObject({ status: 'queued', videos: [{ exportId: '90099', status: 'pending' }] });
    await matcher.whenIdle();
    const done = await matcher.get(rec.id);
    expect(done.status).toBe('done');
    const v = done.videos[0];
    expect(v.segments.map((x) => [x.role, x.label])).toEqual([['ai-hook', null], ['payoff', 'E2'], ['body', 'E1'], ['end-card', null]]);
    expect(v.scenario).toBe('Hook AI + Time + E1');
    expect(v.aiLen).toBe(4);
    expect(v.payoff[0].src0).toBeCloseTo(6, 0);
    expect(events.at(-1)).toEqual(['match-done', { id: rec.id, status: 'done' }]);
    expect(events.some(([t]) => t === 'match-progress')).toBe(true);
    expect((await matcher.list()).map((m) => m.id)).toEqual([rec.id]);

    // Payoff thật ra là body (user sửa tay) → scenario tính lại; chữ scenario sửa tay thắng; reset về máy
    const e1 = await matcher.edit(rec.id, 0, { roles: ['ai-hook', 'body', 'body', 'end-card'] });
    expect(e1.videos[0]).toMatchObject({ scenario: 'Hook AI + Time + E2', edited: true });
    const e2 = await matcher.edit(rec.id, 0, { scenario: 'Hook AI + Time + E2 (bản ngắn)' });
    expect(e2.videos[0].scenarioManual).toBe('Hook AI + Time + E2 (bản ngắn)');
    await expect(matcher.edit(rec.id, 0, { roles: ['body', 'body', 'body', 'end-card'] })).rejects.toMatchObject({ status: 400 });
    const e3 = await matcher.edit(rec.id, 0, { reset: true });
    expect(e3.videos[0]).toMatchObject({ scenario: 'Hook AI + Time + E1', edited: false });
    expect(e3.videos[0].scenarioManual).toBeUndefined();
  }, 60_000);

  it('đường dẫn sai / phim không có tập → 400/404; id lạ → 404', async () => {
    const dir = await tempDir();
    const matcher = createMatcher({ dir, series: { get: async () => ({ id: 'x', episodes: [] }) }, hub: { broadcast() {} } });
    await expect(matcher.start({ files: ['rel.mp4'] })).rejects.toMatchObject({ code: 'BAD_PATH' });
    await expect(matcher.start({ files: [path.join(dir, 'none.mp4')] })).rejects.toMatchObject({ code: 'FILE_NOT_FOUND' });
    await fs.writeFile(path.join(dir, 'a.mp4'), 'x');
    await expect(matcher.start({ seriesId: 'x', files: [path.join(dir, 'a.mp4')] })).rejects.toMatchObject({ code: 'NO_EPISODES' });
    await expect(matcher.get('../etc')).rejects.toMatchObject({ status: 404 });
  });
});

describe('review: vòng đời lần quét', () => {
  it('server tắt giữa chừng: bản ghi running → error INTERRUPTED; worker chết không treo hàng đợi', async () => {
    const dir = await tempDir();
    await fs.mkdir(path.join(dir, 'matches'), { recursive: true });
    await fs.writeFile(path.join(dir, 'matches', 'm1abc.json'), JSON.stringify({ id: 'm1abc', status: 'running', videos: [] }));
    await fs.writeFile(path.join(dir, 'a.mp4'), 'x');
    const s = { id: 's', title: 'S', code: 'S', videoDir: dir, episodes: [{ label: 'E1', file: 'a.mp4' }] };
    const dead = () => ({ run: () => Promise.reject(Object.assign(new Error('gone'), { code: 'WORKER_EXIT' })), close() {} });
    const matcher = createMatcher({
      dir, series: { get: async () => s }, hub: { broadcast() {} },
      epGray: async () => new Uint8Array(D * 4), extract: async () => new Uint8Array(D * 4), correlator: dead,
    });
    expect(await matcher.get('m1abc')).toMatchObject({ status: 'error', error: 'INTERRUPTED' });
    const rec = await matcher.start({ seriesId: 's', files: [path.join(dir, 'a.mp4'), path.join(dir, 'a.mp4')] });
    await matcher.whenIdle();
    expect(await matcher.get(rec.id)).toMatchObject({ status: 'error', error: 'WORKER_EXIT' });
    // Lần quét sau vẫn chạy được (hàng đợi không treo)
    const again = await matcher.start({ seriesId: 's', files: [path.join(dir, 'a.mp4')] });
    await matcher.whenIdle();
    expect((await matcher.get(again.id)).status).toBe('error');
  });
});


describe('payoff A / B theo khoảng tập trả phí (F12)', async () => {
  const { describe: describeSegs } = await import('../src/services/match/scenario.js');
  const segs = [
    { role: 'payoff', label: 'E24', t0: 0, t1: 20, src0: 10, src1: 30 },
    { role: 'body', label: 'E1', t0: 20, t1: 200, src0: 0, src1: 180 },
  ];
  it('payoff trong khoảng trả phí → B; ngoài → A; không biết khoảng → A/B', () => {
    expect(describeSegs(segs, { paidRange: ['E20', 'E25'] }).type).toBe('B');
    expect(describeSegs([{ ...segs[0], label: 'E9' }, segs[1]], { paidRange: ['E20', 'E25'] }).type).toBe('A');
    expect(describeSegs(segs).type).toBe('A/B');
  });
});
