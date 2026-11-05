// Studio F08: dữ liệu kết quả, preview 540p burn sub (ffmpeg có libass), sóng âm, ảnh frame.
// Clip mẫu tạo bằng ffmpeg trong folder có emoji/chữ Hàn/dấu nháy như folder phim thật.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { toolEnv } from '../src/config.js';
import { createResults } from '../src/services/results/index.js';
import { createPeaks, peaksFromPcm, PEAK_RATE } from '../src/services/results/peaks.js';
import { createFrameGrab } from '../src/services/results/frame-grab.js';
import { createPreviews } from '../src/services/preview/index.js';
import { previewArgs } from '../src/services/preview/graph.js';
import { findSubtitleFfmpeg } from '../src/services/preview/ffmpeg-full.js';
import { hasFfmpeg, makeClip, tempDir } from './helpers.js';

const hasLibass = await findSubtitleFfmpeg().then(() => true, () => false);
const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_read_frames:format=duration', '-of', 'json', file], { env: toolEnv() }));

describe('previewArgs', () => {
  const seg = { file: '/v/3.mp4', fa: 48, fb: 96, cfps: 24, realtime: false };
  const graph = (o) => previewArgs({ fps: 24, srtFile: '/tmp/x/sub.srt', out: '/o.mp4', hwaccel: false, ...o }).find((a) => a.includes('concat='));

  it('Interpret: đúng số frame nguồn, atempo khi lệch fps nhỏ', () => {
    expect(graph({ segments: [seg] })).toContain('[0:v]trim=end_frame=48,setpts=N/(24*TB)');
    expect(graph({ segments: [seg] })).not.toContain('atempo');
    expect(graph({ segments: [{ ...seg, cfps: 24000 / 1001 }] })).toContain('atempo=1.001');
  });
  it('realtime: đổi fps, số frame record như builder', () => {
    expect(graph({ segments: [{ ...seg, fa: 100, fb: 200, cfps: 50, realtime: true }] })).toMatch(/fps=24,trim=end_frame=48,/);
  });
  it('loại C: màn đen ai_len ở đầu, concat đủ đoạn', () => {
    const args = previewArgs({ segments: [seg, seg], leadIn: 10, fps: 24, srtFile: '/tmp/x/sub.srt', out: '/o.mp4', hwaccel: false });
    expect(args).toContain('color=c=0x111827:s=540x960:r=24:d=10');
    expect(graph({ segments: [seg, seg], leadIn: 10 })).toContain('concat=n=3:v=1:a=1');
  });
  it('không nhận đường dẫn SRT cần escape', () => {
    expect(() => previewArgs({ segments: [seg], fps: 24, srtFile: "/tmp/Jared's/sub.srt", out: '/o.mp4' })).toThrow('ASCII');
  });
});

describe('peaksFromPcm', () => {
  it('đỉnh mỗi 10 mẫu, căn bậc hai', () => {
    const buf = Buffer.alloc(40);
    buf.writeInt16LE(-32768, 0);
    buf.writeInt16LE(8192, 30);
    expect([...peaksFromPcm(buf, 10)]).toEqual([255, 128]);
  });
});

// Folder phim giả: clip 24 fps + clip 50 fps (realtime), SRT, job có plan B1 + creative A (hook 50 fps) + C
async function fakeSeries() {
  const root = await tempDir();
  const video = path.join(root, "4. 🟢[실사]Jared's", 'Video(영상)');
  await fs.mkdir(video, { recursive: true });
  const clip24 = makeClip(root);
  await fs.rename(clip24, path.join(video, '1.mp4'));
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=144x256:r=50:d=3', '-f', 'lavfi', '-i', 'sine=f=220:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', path.join(video, '9.mp4')], { env: toolEnv() });
  await fs.writeFile(path.join(video, '1.srt'), '1\n00:00:00,600 --> 00:00:01,800\nNot here either.\n\n2\n00:00:02,600 --> 00:00:03,400\nSomeone please help me\n\n');
  const cacheDir = path.join(video, '.dramacut');
  const job = { jobId: 'j1', cacheDir, title: 'GD', batch: 'Batch01' };
  await fs.mkdir(path.join(cacheDir, 'jobs', 'j1'), { recursive: true });
  const plan = {
    show: 'GD', fps: [24, 1], srcdir: video, sub: { max_chars: 32, single_line: false },
    clips: { '1.mp4': { srt: path.join(video, '1.srt'), dur: 4.2, label: 'E1' }, '9.mp4': { dur: 3, label: 'E9', fps: [50, 1], realtime: true } },
    bodies: { B1: [['1.mp4', 0.5, 2.0], ['1.mp4', 2.5, 3.5]] },
    outputs: [
      { name: 'GD_V1_E1', type: 'A', body: 'B1', hook: { segments: [['9.mp4', 0.4, 1.4]], desc: 'Pay off E9' } },
      { name: 'GD_V2_E1', type: 'C', body: 'B1', hook: { ai_len: 1, desc: 'AI' } },
    ],
    assumptions: ['x'], edgeTrims: {},
  };
  await fs.writeFile(path.join(cacheDir, 'jobs', 'j1', 'plan.json'), JSON.stringify(plan));
  await fs.mkdir(path.join(cacheDir, 'episodes'), { recursive: true });
  await fs.writeFile(path.join(cacheDir, 'episodes', 'E1.json'), JSON.stringify({ label: 'E1', file: '1.mp4', dur: 4.2, scenes: [1.2], sheets: ['sheets/E1_1.jpg'], cues: [] }));
  const queue = { get: (id) => { if (id !== 'j1') throw Object.assign(new Error('nf'), { status: 404 }); return { job, state: { status: 'done', title: 'GD', batch: 'Batch01' } }; } };
  return { video, cacheDir, results: createResults({ queue }) };
}

describe.runIf(hasFfmpeg)('results + media', () => {
  it('load: timeline theo thứ tự body → creative, tập, plan gọn', async () => {
    const { results, cacheDir } = await fakeSeries();
    const m = await results.load('j1');
    expect(m.timelines.map((t) => [t.name, t.kind, t.type ?? null])).toEqual([['GD_B1', 'body', null], ['GD_V1_E1', 'output', 'A'], ['GD_V2_E1', 'output', 'C']]);
    expect(m.timelines[1].segments[0]).toMatchObject({ part: 'hook', realtime: true, fa: 20, fb: 70 });
    expect(m.timelines[2].leadIn).toBe(1);
    expect(m.episodes.E1.sheets).toEqual([path.join(cacheDir, 'sheets/E1_1.jpg')]);
    // F09: cues gốc để kéo mép không cắt ngang câu
    expect(Array.isArray(m.episodes.E1.cues)).toBe(true);
    await expect(results.clipPath('j1', '../x.mp4')).rejects.toMatchObject({ code: 'CLIP_NOT_FOUND' });
  });

  it('sóng âm 100 điểm/giây, lần 2 lấy cache', async () => {
    const { results } = await fakeSeries();
    const peaks = createPeaks();
    const { job, file } = await results.clipPath('j1', '1.mp4');
    const a = await peaks.get(job.cacheDir, 'E1', file);
    expect(a.rate).toBe(PEAK_RATE);
    expect(Math.abs(Buffer.from(a.data, 'base64').length - 420)).toBeLessThan(10);
    const st = await fs.stat(path.join(job.cacheDir, 'peaks', 'E1.json'));
    await peaks.get(job.cacheDir, 'E1', file);
    expect((await fs.stat(path.join(job.cacheDir, 'peaks', 'E1.json'))).mtimeMs).toBe(st.mtimeMs);
  });

  it('ảnh frame 270 px', async () => {
    const { results } = await fakeSeries();
    const { job, file } = await results.clipPath('j1', '1.mp4');
    const out = await createFrameGrab().get(job.cacheDir, 'E1', file, 30, 24);
    expect(probe(out).streams[0].width).toBe(270);
  });

  it.runIf(hasLibass)('preview: 540×960, đúng số frame timeline, cache theo hash, SSE', async () => {
    const { results, cacheDir } = await fakeSeries();
    const events = [];
    const previews = createPreviews({ results, hub: { broadcast: (type, data) => events.push([type, data]) } });
    for (const name of ['GD_V1_E1', 'GD_V2_E1']) {
      expect((await previews.request('j1', name)).status).toBe('rendering');
      await previews.whenIdle();
      const st = await previews.status('j1', name);
      expect(st.status).toBe('ready');
      const tl = (await results.load('j1')).timelines.find((t) => t.name === name);
      const p = probe(st.file);
      expect(p.streams[0]).toMatchObject({ width: 540, height: 960 });
      expect(Number(p.streams[0].nb_read_frames)).toBe(Math.round(tl.len * 24));
    }
    expect(events.filter(([t]) => t === 'preview-done').map(([, d]) => d.status)).toEqual(['ready', 'ready']);
    expect((await fs.readdir(path.join(cacheDir, 'previews'))).filter((f) => f.endsWith('.mp4'))).toHaveLength(2);
    // Đã có: trả ready ngay, không render lại
    expect((await previews.request('j1', 'GD_V1_E1')).status).toBe('ready');
  }, 60_000);

  it('chờ khe việc nặng của hàng đợi rồi mới chạy ffmpeg (nợ F08)', async () => {
    const { results } = await fakeSeries();
    const { createHeavyLock } = await import('../src/heavy-lock.js');
    const heavy = createHeavyLock();
    let release;
    const held = heavy.run(() => new Promise((r) => { release = r; }));
    const calls = [];
    const run = async (_bin, args) => { calls.push(args); await fs.writeFile(args.at(-1), ''); };
    const previews = createPreviews({ results, hub: { broadcast: () => {} }, ffmpeg: async () => 'ffmpeg', run, heavy });
    expect((await previews.request('j1', 'GD_V1_E1')).status).toBe('rendering');
    await new Promise((r) => setTimeout(r, 30));
    expect(calls).toHaveLength(0);
    release();
    await held;
    await previews.whenIdle();
    expect(calls).toHaveLength(1);
  });
});
