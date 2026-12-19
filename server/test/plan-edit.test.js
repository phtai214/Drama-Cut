// Studio F09: lưu plan đã chỉnh (rev, giữ bản Claude, thêm clip tập mới, chặn sai cấu trúc), về bản Claude,
// lỗi validator + cắt ngang câu trả về cùng dữ liệu Studio. Không cần video: buildPlan formats [] chỉ đọc SRT.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createResults, originalPlanFile, planFile } from '../src/services/results/index.js';
import { createPlanEdit } from '../src/services/results/plan-edit.js';
import { createPreviews } from '../src/services/preview/index.js';
import { tempDir } from './helpers.js';

async function fixture({ status = 'done' } = {}) {
  const video = path.join(await tempDir(), "Gold 🟢[실사]", 'Video');
  const cacheDir = path.join(video, '.dramacut');
  await fs.mkdir(path.join(cacheDir, 'episodes'), { recursive: true });
  await fs.mkdir(path.join(cacheDir, 'jobs', 'j1'), { recursive: true });
  await fs.writeFile(path.join(video, '1.srt'), '1\n00:00:01,000 --> 00:00:03,000\nNot here either.\n\n');
  await fs.writeFile(path.join(video, '2.srt'), '1\n00:00:00,500 --> 00:00:02,000\nSomeone please help me\n\n');
  const plan = {
    show: 'GD', fps: [24, 1], srcdir: video, sub: { max_chars: 32 },
    clips: { '1.mp4': { srt: path.join(video, '1.srt'), dur: 10, frames: 240, label: 'E1' } },
    bodies: { B1: [['1.mp4', 0.5, 4.0], ['1.mp4', 5.0, 9.0]] },
    outputs: [{ name: 'GD_V1_E1-1', type: 'C', body: 'B1', hook: { ai_len: 2, desc: 'AI' } }],
  };
  await fs.writeFile(path.join(cacheDir, 'jobs', 'j1', 'plan.json'), JSON.stringify(plan));
  await fs.writeFile(path.join(cacheDir, 'episodes', 'E1.json'), JSON.stringify({ label: 'E1', file: '1.mp4', dur: 10, frames: 240, scenes: [4.1], cues: [{ s: 1, e: 3, t: 'Not here either.' }] }));
  await fs.writeFile(path.join(cacheDir, 'episodes', 'E2.json'), JSON.stringify({ label: 'E2', file: '2.mp4', dur: 8, frames: 400, fps: [50, 1], transcript: 'srt', srtFile: path.join(video, '2.srt'), scenes: [], cues: [] }));
  const job = { jobId: 'j1', cacheDir, seriesId: 'gd', episodesToView: ['E1', 'E2'], hookScan: { episodes: [] }, request: { bodyRange: ['E1', 'E2'], bodies: [{ name: 'B1', min: 1, max: 60, outputs: 1 }] } };
  const queue = { get: () => ({ job, state: { status, title: 'GD', batch: 'Batch01' } }) };
  const series = { get: async () => ({ episodes: [{ label: 'E1', file: '1.mp4' }, { label: 'E2', file: '2.mp4', realtime: true }, { label: 'E3', file: '3.mp4', branch: true }] }) };
  const results = createResults({ queue });
  const events = [];
  const hub = { broadcast: (type, data) => events.push([type, data]) };
  return { job, plan, results, events, edit: createPlanEdit({ results, series, hub }) };
}

describe('plan edit', () => {
  it('load trả phần sửa được, rev, lỗi validator và tập job đã xem', async () => {
    const { results } = await fixture();
    const m = await results.load('j1');
    expect(m.rev).toMatch(/^[0-9a-f]{12}$/);
    expect(m.edit.bodies.B1).toHaveLength(2);
    expect(m.edit.hasOriginal).toBe(false);
    expect(Object.keys(m.episodes).sort()).toEqual(['E1', 'E2']);
    expect(m.timelines[0].pieces.map((p) => p.path)).toEqual([['bodies', 'B1', 0], ['bodies', 'B1', 1]]);
    // body 7.5s trong 1–60s, tên E1-1 khớp tập: không có lỗi chặn
    expect(m.errors.filter((e) => e.level !== 'warning')).toEqual([]);
    expect(m.job).not.toHaveProperty('subSource');
  });

  it('F20: job phim sub cứng báo subSource cho Studio (không vẽ sub đè)', async () => {
    const { job, results } = await fixture();
    job.subSource = 'burned';
    expect((await results.load('j1')).job.subSource).toBe('burned');
  });

  it('lưu: giữ bản Claude một lần, rev đổi, tự thêm clip tập mới (fps riêng, realtime)', async () => {
    const { job, plan, results, edit } = await fixture();
    const m0 = await results.load('j1');
    const bodies = { B1: [['1.mp4', 0.5, 4.0], ['2.mp4', 1.0, 3.0]] };
    const m1 = await edit.save('j1', { rev: m0.rev, bodies });
    expect(m1.rev).not.toBe(m0.rev);
    expect(m1.edit.hasOriginal).toBe(true);
    expect(JSON.parse(await fs.readFile(originalPlanFile(job), 'utf8'))).toEqual(plan);
    const saved = JSON.parse(await fs.readFile(planFile(job), 'utf8'));
    expect(saved.clips['2.mp4']).toMatchObject({ dur: 8, frames: 400, label: 'E2', fps: [50, 1], realtime: true, srt: expect.stringContaining('2.srt') });
    expect(saved.srcdir).toBe(plan.srcdir);
    // Lần 2: bản Claude không bị ghi đè
    await edit.save('j1', { rev: m1.rev, bodies: plan.bodies, sub: { single_line: true } });
    expect(JSON.parse(await fs.readFile(originalPlanFile(job), 'utf8'))).toEqual(plan);
    expect(JSON.parse(await fs.readFile(planFile(job), 'utf8')).sub).toEqual({ max_chars: 32, single_line: true });
  });

  it('rev cũ → 409, sai cấu trúc → 400, tập nhánh/lạ → 400, job đang chạy → 409', async () => {
    const { results, edit } = await fixture();
    const { rev } = await results.load('j1');
    await expect(edit.save('j1', { rev: 'old', bodies: {} })).rejects.toMatchObject({ status: 409, code: 'PLAN_CHANGED' });
    await expect(edit.save('j1', { rev, bodies: { B1: [['1.mp4', 'x']] } })).rejects.toMatchObject({ status: 400, code: 'VALIDATION' });
    await expect(edit.save('j1', { rev, bodies: { B1: [['3.mp4', 0, 1]] } })).rejects.toMatchObject({ code: 'CLIP_UNKNOWN' });
    const busy = await fixture({ status: 'running' });
    const r2 = await busy.results.load('j1');
    await expect(busy.edit.save('j1', { rev: r2.rev, bodies: {} })).rejects.toMatchObject({ status: 409, code: 'JOB_STATE' });
  });

  it('lỗi nghiệp vụ không chặn lưu; cắt ngang câu thành mục nhắc cut-dialogue', async () => {
    const { results, edit } = await fixture();
    const { rev } = await results.load('j1');
    // IN 2.0 rơi giữa câu 1–3s
    const m = await edit.save('j1', { rev, bodies: { B1: [['1.mp4', 2.0, 4.0]] } });
    expect(m.errors).toContainEqual(expect.objectContaining({ rule: 'cut-dialogue', level: 'warning' }));
  });

  it('về bản Claude: cần rev đang cầm (không đè bản tab khác vừa lưu)', async () => {
    const { job, plan, results, edit } = await fixture();
    const { rev } = await results.load('j1');
    await expect(edit.restore('j1', { rev })).rejects.toMatchObject({ code: 'NO_ORIGINAL' });
    const saved = await edit.save('j1', { rev, bodies: { B1: [['1.mp4', 0.5, 4.0]] } });
    await expect(edit.restore('j1', { rev })).rejects.toMatchObject({ status: 409, code: 'PLAN_CHANGED' });
    const m = await edit.restore('j1', { rev: saved.rev });
    expect(JSON.parse(await fs.readFile(planFile(job), 'utf8'))).toEqual(plan);
    expect(m.edit.bodies.B1).toHaveLength(2);
  });

  it('hai lần lưu sát nhau chạy lần lượt: lần sau với rev cũ bị từ chối, không đè', async () => {
    const { results, edit } = await fixture();
    const { rev } = await results.load('j1');
    const [a, b] = await Promise.allSettled([
      edit.save('j1', { rev, bodies: { B1: [['1.mp4', 0.5, 4.0]] } }),
      edit.save('j1', { rev, bodies: { B1: [['1.mp4', 5.0, 9.0]] } }),
    ]);
    expect(a.status).toBe('fulfilled');
    expect(b.reason).toMatchObject({ code: 'PLAN_CHANGED' });
  });
});

describe('preview khi sửa liên tục', () => {
  it('bản cũ còn chờ trong hàng bị bỏ, chỉ dựng bản mới nhất', async () => {
    const out = await tempDir();
    let key = 0;
    const renders = [];
    let release;
    const gate = new Promise((r) => { release = r; });
    // results giả: mỗi lần đọc là một "plan" mới (đoạn khác → hash khác)
    const results = {
      load: async () => ({ timelines: [{ name: 'T', segments: [{ clip: 'a', fa: 0, fb: ++key, cfps: 24 }], cues: [], leadIn: 0, len: 1 }, { name: 'U', segments: [{ clip: 'a', fa: 0, fb: 1, cfps: 24 }], cues: [], leadIn: 0, len: 1 }] }),
      source: async () => ({ job: { jobId: 'j', cacheDir: out }, plan: { fps: [24, 1] } }),
      clipPath: async () => ({ file: path.join(out, 'a.mp4') }),
    };
    await fs.writeFile(path.join(out, 'a.mp4'), '');
    const hub = { events: [], broadcast(type, d) { this.events.push([type, d]); } };
    const run = async (_bin, args) => {
      renders.push(args.at(-1));
      if (renders.length === 1) await gate;
      await fs.writeFile(args.at(-1), 'x');
    };
    const previews = createPreviews({ results, hub, ffmpeg: async () => 'ffmpeg', run });
    await previews.request('j', 'U');
    await previews.request('j', 'T');
    await previews.request('j', 'T');
    const last = await previews.request('j', 'T');
    release();
    await previews.whenIdle();
    await new Promise((r) => setTimeout(r, 0));
    expect(renders).toHaveLength(2);
    const doneT = hub.events.filter(([t, d]) => t === 'preview-done' && d.name === 'T');
    expect(doneT.map(([, d]) => d.key)).toEqual([last.key]);
  });

  it('F12: lưu / về bản Claude báo SSE plan-saved kèm rev mới (tab khác tự tải lại)', async () => {
    const { results, edit, events, plan } = await fixture();
    const m0 = await results.load('j1');
    const m1 = await edit.save('j1', { rev: m0.rev, bodies: { B1: [plan.bodies.B1[0]] } });
    expect(events).toEqual([['plan-saved', { jobId: 'j1', rev: m1.rev }]]);
    const m2 = await edit.restore('j1', { rev: m1.rev });
    expect(events.at(-1)).toEqual(['plan-saved', { jobId: 'j1', rev: m2.rev }]);
  });
});

