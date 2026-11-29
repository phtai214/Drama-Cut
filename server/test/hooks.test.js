// F10 Hook Lab: đọc hooks.json mọi job, lưu trạng thái/tag/đã dùng/loại cảnh (mở lại vẫn còn), đoán loại cảnh A/B,
// tên ảnh ref, xuất PNG đúng frame (ffmpeg thật), chọn lại frame ±3s, tài liệu hook (prompt nguyên văn), Xuất kèm theo.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toolEnv } from '../src/config.js';
import { guessScene } from '../src/services/hooks/scene.js';
import { createRefs, episodeSource, refName, secText } from '../src/services/hooks/refs.js';
import { hookDocFiles, hookMd } from '../src/services/hooks/docs.js';
import { createHookLab, hooksFile } from '../src/services/hooks/index.js';
import { createResults } from '../src/services/results/index.js';
import { createExporter } from '../src/services/export.js';
import { hasFfmpeg, tempDir } from './helpers.js';

const JEM = JSON.parse(await fs.readFile(new URL('../../fixtures/hooks/jem_b02.json', import.meta.url), 'utf8'));
const GD = JSON.parse(await fs.readFile(new URL('../../fixtures/hooks/gd_b03.json', import.meta.url), 'utf8'));

describe('guessScene (luật hook A/B)', () => {
  it('đoán đúng loại cảnh trên why thật của JEM Batch02 + GD', () => {
    const ab = JEM.filter((h) => h.type !== 'C');
    expect(ab.map((h) => [h.hookId, guessScene(h.why)])).toEqual([['a1', 'kiss'], ['b1', 'fight'], ['a2', 'fight'], ['b2', 'kiss']]);
    expect(guessScene(GD[0].why)).toBe('rescue');
  });
  it('lấy hành động đứng đầu câu, "đánh dấu" không phải đánh nhau, không khớp thì other', () => {
    expect(guessScene('Vả mặt trả thù rồi hôn')).toBe('slap');
    expect(guessScene('Victoria bắt quả tang hai người')).toBe('caught');
    expect(guessScene('Jared cắn đánh dấu cổ Brandon')).toBe('other');
    expect(guessScene('')).toBe('other');
  });
  it('nhận kiểu sensational sexy (khoe dáng/bikini), hôn đứng trước vẫn là kiss', () => {
    expect(guessScene('Khoe bikini: cô tóc xanh mặc đồ bơi đen kéo kính')).toBe('sexy');
    expect(guessScene('Sensational sexy montage at the beach')).toBe('sexy');
    expect(guessScene('Hôn sâu bên hồ bơi, cô mặc bikini')).toBe('kiss');
  });
});

describe('tên ảnh ref', () => {
  it('ASCII, bỏ dấu, tối đa 4 từ, giây gọn', () => {
    expect(refName({ who: 'Jared (mặt nạ bạc, áo trắng-vàng)', ep: 'E2', t: 64 })).toBe('Jared_mat_na_bac_E2_64.png');
    expect(refName({ who: 'location: phòng ngủ lâu đài đêm', ep: 'E16', t: 2 })).toBe('location_phong_ngu_lau_E16_2.png');
    expect(refName({ who: 'Sophia', ep: 'E8', t: 110.5 })).toBe('Sophia_E8_110.5.png');
    expect(refName({ who: '서연', ep: 'E8', t: 12.3456 })).toBe('Ref_E8_12.35.png');
    expect(secText(108.5)).toBe('108.5');
  });
  it('tập lạ hoặc phim không có → 404', () => {
    expect(() => episodeSource({ episodes: [], videoDir: '/v' }, 'E9')).toThrow(/Unknown episode/);
    expect(() => episodeSource(null, 'E9')).toThrow(/Series/);
  });
});

describe('tài liệu hook', () => {
  it('prompt + negative giữ nguyên văn trong khối code', () => {
    const c = JEM.find((h) => h.hookId === 'c1');
    const md = hookMd({ ...c, status: 'idea' });
    const blocks = [...md.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
    expect(blocks).toEqual([c.prompt, c.negative]);
    expect(md).toContain('| `Jared_mat_na_bac_E2_64.png` |');
    expect(md).toContain('- 0–2s: Jared ghì Brandon xuống giường');
  });
  it('mỗi creative C một <V>_Hook.md, gộp _Docs/<SHOW>_Hook_Ideas.md có cả A/B', () => {
    const files = hookDocFiles({ show: 'JEM', batch: 'Batch02', hooks: JEM.map((h) => ({ ...h, refs: h.refs ?? [], scene: h.type === 'C' ? undefined : guessScene(h.why) })) });
    expect(files.map((f) => f.rel)).toEqual(['JEM_V3_E1-3/JEM_V3_E1-3_Hook.md', 'JEM_V6_E1-7/JEM_V6_E1-7_Hook.md', '_Docs/JEM_Hook_Ideas.md']);
    const ideas = files.at(-1).data;
    expect(ideas).toMatch(/^# JEM · Hook Batch02/);
    expect(ideas).toContain('- E9 @ 79.85–106.86s (27.01s)');
    expect(ideas).toContain('- Loại cảnh: Hôn / cảnh nóng');
    expect(hookDocFiles({ show: 'JEM', hooks: [] })).toEqual([]);
  });
  it('prompt có ``` thì rào dài hơn', () => {
    const md = hookMd({ hookId: 'c9', output: 'X_V1_E1-2', type: 'C', prompt: 'a ``` b', refs: [] });
    expect(md).toContain('````text\na ``` b\n````');
  });
});

// Job giả trên thư mục tạm: video thật (ffmpeg) hoặc file rỗng, hooks.json từ fixture
async function lab({ status = 'done', hooks = JEM, exportPng } = {}) {
  const root = await tempDir();
  const video = path.join(root, 'video');
  const cacheDir = path.join(video, '.dramacut');
  const jobDirPath = path.join(cacheDir, 'jobs', 'j1');
  await fs.mkdir(jobDirPath, { recursive: true });
  await fs.writeFile(path.join(jobDirPath, 'hooks.json'), JSON.stringify(hooks));
  const job = { jobId: 'j1', cacheDir, seriesId: 'jem', show: 'JEM', batch: 'Batch02', outDir: path.join(root, 'out', 'JEM_Batch02') };
  const state = { jobId: 'j1', status, title: "Jared's Estranged Mate", show: 'JEM', batch: 'Batch02', createdAt: '2026-11-03T06:28:58.128Z' };
  const queue = { list: () => [state], get: () => ({ job, state }) };
  const episodes = ['E1', 'E2', 'E3', 'E5', 'E8', 'E9', 'E16', 'E24'].map((label) => ({ label, file: `${label.slice(1)}.mp4`, fps: [24, 1], dur: 200 }));
  const seriesData = { id: 'jem', videoDir: video, episodes };
  const series = { get: async () => seriesData };
  const calls = [];
  const refs = {
    preview: async () => 'x.jpg',
    exportPng: exportPng ?? (async (j, src, ref) => {
      calls.push([src.label, ref.t]);
      const out = path.join(jobDirPath, 'refs', refName(ref));
      await fs.mkdir(path.dirname(out), { recursive: true });
      await fs.writeFile(out, 'png');
      return out;
    }),
  };
  return { root, job, state, queue, series, calls, hookLab: createHookLab({ queue, series, refs }) };
}

const read = async (job) => JSON.parse(await fs.readFile(hooksFile(job), 'utf8'));

describe('Hook Lab service', () => {
  it('list: mặc định status idea, used false, loại cảnh đoán cho A/B', async () => {
    const { hookLab } = await lab();
    const { jobs, hooks } = await hookLab.list();
    expect(jobs).toEqual([expect.objectContaining({ jobId: 'j1', show: 'JEM', batchDir: null })]);
    expect(hooks).toHaveLength(6);
    expect(hooks.find((h) => h.hookId === 'a1')).toMatchObject({ status: 'idea', used: false, scene: 'kiss', sceneGuess: true, jobId: 'j1', refs: [], media: { fps: 24 } });
    expect(hooks.find((h) => h.hookId === 'a1').media.path).toMatch(/video\/9\.mp4$/);
    expect(hooks.find((h) => h.hookId === 'c1')).toMatchObject({ tag: 'hot', status: 'idea' });
    expect(hooks.find((h) => h.hookId === 'c1').refs[0]).toMatchObject({ who: 'Jared (mặt nạ bạc, áo trắng-vàng)', file: null, fps: 24 });
  });

  it('job đang chạy không hiện, hooks.json hỏng không làm mất bảng', async () => {
    expect((await (await lab({ status: 'running' })).hookLab.list()).hooks).toEqual([]);
    const { hookLab, job } = await lab();
    await fs.writeFile(hooksFile(job), '{oops');
    expect(await hookLab.list()).toMatchObject({ hooks: [], jobs: [{ corrupt: true }] });
  });

  it('patch lưu vào hooks.json (mở lại vẫn còn), giữ mọi trường Claude ghi', async () => {
    const { hookLab, job } = await lab();
    const { hook } = await hookLab.patch('j1', 'c1', { status: 'gen', tag: 'very hot', used: true });
    expect(hook).toMatchObject({ status: 'gen', tag: 'very hot', used: true });
    await hookLab.patch('j1', 'a1', { scene: 'rescue', status: 'done' });
    const disk = await read(job);
    expect(disk.find((h) => h.hookId === 'c1')).toEqual({ ...JEM.find((h) => h.hookId === 'c1'), status: 'gen', tag: 'very hot', used: true });
    expect(disk.find((h) => h.hookId === 'a1')).toEqual({ ...JEM.find((h) => h.hookId === 'a1'), scene: 'rescue', status: 'done' });
    const again = (await hookLab.list()).hooks.find((h) => h.hookId === 'a1');
    expect(again).toMatchObject({ scene: 'rescue', sceneGuess: false, status: 'done' });
  });

  it('patch song song không đè nhau', async () => {
    const { hookLab, job } = await lab();
    await Promise.all([hookLab.patch('j1', 'a1', { status: 'gen' }), hookLab.patch('j1', 'b1', { status: 'done' }), hookLab.patch('j1', 'c2', { used: true })]);
    const disk = await read(job);
    expect([disk[0].status, disk[1].status, disk[5].used]).toEqual(['gen', 'done', true]);
  });

  it('patch sai → 400, hook lạ → 404, job đang chạy → 409; tag chỉ cho C', async () => {
    const { hookLab } = await lab();
    await expect(hookLab.patch('j1', 'c1', { status: 'shipped' })).rejects.toMatchObject({ status: 400 });
    await expect(hookLab.patch('j1', 'c1', { prompt: 'x' })).rejects.toMatchObject({ status: 400 });
    await expect(hookLab.patch('j1', 'zz', { used: true })).rejects.toMatchObject({ status: 404, code: 'HOOK_NOT_FOUND' });
    const { hook } = await hookLab.patch('j1', 'a1', { tag: 'hot' });
    expect(hook.tag).toBeUndefined();
    // F12: thứ tự trong cột lưu vào hooks.json
    expect((await hookLab.patch('j1', 'c1', { order: 20 })).hook.order).toBe(20);
    await expect(hookLab.patch('j1', 'c1', { order: -1 })).rejects.toMatchObject({ status: 400 });
    const busy = await lab({ status: 'running' });
    await expect(busy.hookLab.patch('j1', 'c1', { used: true })).rejects.toMatchObject({ status: 409, code: 'JOB_STATE' });
  });

  it('xuất mọi ref của hook; batch chưa xuất thì chỉ giữ trong job', async () => {
    const { hookLab, calls } = await lab();
    const res = await hookLab.exportRefs('j1', 'c1');
    expect(res.files).toEqual(['Jared_mat_na_bac_E2_64.png', 'Jared_can_mat_E3_22.png', 'Brandon_so_mi_den_E5_54.png', 'Brandon_can_mat_E3_26.png', 'location_phong_ngu_lau_E16_2.png', 'location_trang_mau_E1_152.png']);
    expect(res.batchDir).toBeNull();
    expect(calls).toHaveLength(6);
    expect(res.hook.refs.every((r) => r.file)).toBe(true);
  });

  it('chọn lại frame trong ±3s: lưu t mới + t0, ngoài khoảng → 400; batch đã xuất thì chép vào _Refs/', async () => {
    const { hookLab, job, root } = await lab();
    const batch = path.join(root, 'out', 'JEM_Batch02');
    await fs.mkdir(batch, { recursive: true });
    await fs.writeFile(path.join(job.cacheDir, 'jobs', 'j1', 'exports.json'), JSON.stringify([{ dir: batch, hooksOnly: false, files: [] }]));
    const res = await hookLab.exportRefs('j1', 'c1', { index: 0, t: 65.5 });
    expect(res.files).toEqual(['Jared_mat_na_bac_E2_65.5.png']);
    expect(await fs.readFile(path.join(batch, '_Refs', 'Jared_mat_na_bac_E2_65.5.png'), 'utf8')).toBe('png');
    expect((await read(job)).find((h) => h.hookId === 'c1').refs[0]).toEqual({ who: 'Jared (mặt nạ bạc, áo trắng-vàng)', ep: 'E2', t: 65.5, t0: 64 });
    // khoảng ±3s tính theo thời điểm Claude chọn, không trượt dần
    await expect(hookLab.exportRefs('j1', 'c1', { index: 0, t: 67.5 })).rejects.toMatchObject({ status: 400, code: 'BAD_TIME' });
    await expect(hookLab.exportRefs('j1', 'c1', { index: 9 })).rejects.toMatchObject({ code: 'REF_NOT_FOUND' });
    await expect(hookLab.exportRefs('j1', 'a1')).rejects.toMatchObject({ code: 'REF_NOT_FOUND' });
  });

  it('ghi tài liệu: chưa xuất → 409, đã xuất → <V>_Hook.md + Hook_Ideas.md', async () => {
    const { hookLab, job, root } = await lab();
    await expect(hookLab.writeDocs('j1')).rejects.toMatchObject({ status: 409, code: 'NOT_EXPORTED' });
    const batch = path.join(root, 'out', 'JEM_Batch02');
    await fs.mkdir(batch, { recursive: true });
    await fs.writeFile(path.join(job.cacheDir, 'jobs', 'j1', 'exports.json'), JSON.stringify([{ dir: batch, hooksOnly: false, files: [] }, { dir: path.join(root, 'gone'), hooksOnly: false }]));
    const res = await hookLab.writeDocs('j1');
    expect(res.dir).toBe(batch);
    expect(res.files).toContain('_Docs/JEM_Hook_Ideas.md');
    expect(await fs.readFile(path.join(batch, 'JEM_V3_E1-3', 'JEM_V3_E1-3_Hook.md'), 'utf8')).toContain(JEM[2].prompt);
  });
});

describe('ảnh ref đúng frame (ffmpeg thật)', () => {
  it.skipIf(!hasFfmpeg)('PNG full-res đúng frame t × fps', async () => {
    const dir = await tempDir();
    const file = path.join(dir, '8.mp4');
    // Độ sáng (Y) của frame n = 4n: đọc lại pixel là biết frame nào (frame kề lệch ~4.7 sau khi đổi sang RGB)
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=64x96:r=24:d=2.5', '-vf', "geq=lum='N*4':cb=128:cr=128", '-c:v', 'libx264', '-qp', '0', '-pix_fmt', 'yuv420p', '-y', file], { env: toolEnv() });
    const job = { jobId: 'j1', cacheDir: path.join(dir, '.dramacut') };
    const src = episodeSource({ videoDir: dir, episodes: [{ label: 'E8', file: '8.mp4', fps: [24, 1], dur: 2.5 }] }, 'E8');
    const out = await createRefs({}).exportPng(job, src, { who: 'Sophia', ep: 'E8', t: 1.0 });
    expect(path.basename(out)).toBe('Sophia_E8_1.png');
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([64, 96]);
    // frame 24 → Y 96 → RGB (96 − 16) × 255 / 219 ≈ 93
    expect(Math.abs(data[0] - ((24 * 4 - 16) * 255) / 219)).toBeLessThan(2);
    await expect(createRefs({}).exportPng(job, src, { who: 'S', ep: 'E8', t: 9 })).rejects.toMatchObject({ code: 'BAD_TIME' });
  });
});

describe('Xuất ở Studio kèm hook', () => {
  it('batch đầy đủ có _Docs/<SHOW>_Hook_Ideas.md, <V>_Hook.md và ảnh ref đang chọn', async () => {
    // Tên creative theo đúng tập body của plan nhỏ này (validator kiểm name-eps)
    const { job, state, root, hookLab } = await lab({ hooks: GD.map((h) => ({ ...h, output: h.output.replace(/_E.*$/, '_E9-9') })) });
    job.show = 'GD';
    job.batch = 'Batch03';
    job.outDir = path.join(root, 'out', 'GD_Batch03');
    const video = path.dirname(job.cacheDir);
    await fs.writeFile(path.join(video, '9.srt'), '1\n00:00:01,000 --> 00:00:03,000\nNot here either.\n\n');
    const plan = {
      show: 'GD', fps: [24, 1], srcdir: video, sub: { max_chars: 32 },
      clips: { '8.mp4': { srt: path.join(video, '9.srt'), dur: 120, frames: 2880, label: 'E8' }, '9.mp4': { srt: path.join(video, '9.srt'), dur: 80, frames: 1920, label: 'E9' } },
      bodies: { B1: [['9.mp4', 0.5, 4.0]], B2: [['9.mp4', 5.0, 9.0]] },
      outputs: [
        { name: 'GD_V7_E9-9', type: 'A', body: 'B1', hook: { segments: [['8.mp4', 9.09, 24.74]], desc: 'Pay Off E8' } },
        { name: 'GD_V11_E9-9', type: 'C', body: 'B2', hook: { ai_len: 8, desc: 'AI' } },
      ],
    };
    await fs.writeFile(path.join(job.cacheDir, 'jobs', 'j1', 'plan.json'), JSON.stringify(plan));
    await hookLab.exportRefs('j1', 'c1', { index: 0 });
    const stored = { nextBatch: 3, nextV: 7 };
    const exporter = createExporter({
      results: createResults({ queue: { get: () => ({ job, state }) } }),
      settings: { get: async () => ({ exportFormats: ['srt'] }) },
      series: { get: async () => stored, update: async (_id, fn) => Object.assign(stored, await fn(stored)) },
    });
    const res = await exporter.run('j1', {});
    expect(res.files).toEqual(expect.arrayContaining(['GD_V11_E9-9/GD_V11_E9-9_Hook.md', '_Docs/GD_Hook_Ideas.md', '_Refs/Sophia_ao_benh_nhan_E8_110.5.png']));
    // ref chưa xuất thì không có ảnh
    expect(res.files.filter((f) => f.startsWith('_Refs/'))).toHaveLength(1);
    expect(await fs.readFile(path.join(res.dir, '_Docs', 'GD_Hook_Ideas.md'), 'utf8')).toContain('- Loại cảnh: Cứu người / đỡ đòn');
  });
});
