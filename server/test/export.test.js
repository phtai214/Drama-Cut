// Studio F09: Xuất (SRT khớp đúng XML từ cùng một lần dựng, không ghi đè, folder mới _2, chặn khi còn lỗi,
// bộ đếm series chỉ tăng, story bible chỉ chèn thêm, chỉ xuất hook) + QA điểm cắt.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createResults } from '../src/services/results/index.js';
import { createExporter } from '../src/services/export.js';
import { DELIVERED_HEADING, insertDelivered } from '../src/services/export-bible.js';
import { hooksOnlyPlan, slugDesc } from '../src/services/export-hooks.js';
import { partErrors, planParts } from '../src/services/export-parts.js';
import { buildPlan, writeBuild } from '../src/services/builder/index.js';
import { createQa, frozenTail, frameDiff, FREEZE_DIFF } from '../src/services/qa.js';
import sharp from 'sharp';
import { tempDir } from './helpers.js';

const BIBLE = '# Gold Digger\n\n## Nhân vật\nSophia, Alexander\n\n## Ứng viên hook\n- E8@9.09\n';

async function fixture({ bodyMax = 60 } = {}) {
  const root = await tempDir();
  const video = path.join(root, 'Video');
  const outRoot = path.join(root, 'claude_output');
  const cacheDir = path.join(video, '.dramacut');
  await fs.mkdir(path.join(cacheDir, 'jobs', 'j1'), { recursive: true });
  await fs.writeFile(path.join(video, '8.srt'), '1\n00:00:10,000 --> 00:00:12,000\nI will save you.\n\n');
  await fs.writeFile(path.join(video, '9.srt'), '1\n00:00:01,000 --> 00:00:03,000\nNot here either.\n\n');
  await fs.writeFile(path.join(cacheDir, 'story-bible.md'), BIBLE);
  const plan = {
    show: 'GD', fps: [24, 1], srcdir: video, sub: { max_chars: 32 },
    clips: { '8.mp4': { srt: path.join(video, '8.srt'), dur: 120, frames: 2880, label: 'E8' }, '9.mp4': { srt: path.join(video, '9.srt'), dur: 80, frames: 1920, label: 'E9' } },
    bodies: { B1: [['9.mp4', 0.5, 4.0], ['9.mp4', 5.0, 9.0]] },
    outputs: [
      { name: 'GD_V7_E9-9', type: 'A', body: 'B1', hook: { segments: [['8.mp4', 9.09, 24.74]], desc: 'Pay Off E8: Alexander nhảy xuống hồ cứu Sophia' } },
      { name: 'GD_V8_E9-9', type: 'C', body: 'B1', hook: { ai_len: 10, desc: 'AI' } },
    ],
  };
  await fs.writeFile(path.join(cacheDir, 'jobs', 'j1', 'plan.json'), JSON.stringify(plan));
  const job = { jobId: 'j1', cacheDir, seriesId: 'gd', batch: 'Batch03', outDir: path.join(outRoot, 'GD_Batch03'), request: { bodies: [{ name: 'B1', min: 1, max: bodyMax, outputs: 2 }], formats: ['xml', 'srt'] } };
  const queue = { get: () => ({ job, state: { status: 'done' } }) };
  const stored = { nextBatch: 4, nextV: 9, nextHooks: 1 };
  const series = { get: async () => stored, update: async (_id, fn) => Object.assign(stored, await fn(stored)) };
  const settings = { get: async () => ({ outputRoot: outRoot, exportFormats: ['xml', 'srt', 'edl'] }) };
  const results = createResults({ queue });
  return { job, plan, outRoot, stored, cacheDir, exporter: createExporter({ results, settings, series, now: () => new Date(2026, 10, 3, 21, 5) }) };
}

const read = (p) => fs.readFile(p, 'utf8');
const noUuid = (s) => s.replace(/<uuid>[^<]*<\/uuid>/g, '<uuid></uuid>');

describe('export', () => {
  it('ghi đúng thư mục job, SRT + XML giống từng byte bản dựng của builder trên cùng plan', async () => {
    const { exporter, plan, outRoot } = await fixture();
    const check = await exporter.check('j1', {});
    expect(check).toMatchObject({ dir: path.join(outRoot, 'GD_Batch03'), exists: false, errors: [], formats: ['xml', 'srt'] });
    const res = await exporter.run('j1', {});
    const want = buildPlan(plan, { formats: ['xml', 'srt'] }).files;
    expect(res.files.sort()).toEqual(want.map((f) => f.rel).sort());
    for (const f of want) expect(noUuid(await read(path.join(res.dir, f.rel)))).toBe(noUuid(f.data));
    expect(res.files).toContain('GD_All.xml');
    expect(res.files).toContain('_Docs/GD_CutPlan.md');
  });

  it('xuất từng phần: chỉ file của phần đã chọn, đúng từng byte bản dựng đầy đủ, không ghi đè (_2), không đổi bộ đếm / story bible', async () => {
    const { exporter, plan, outRoot, stored, cacheDir } = await fixture();
    const pick = path.join(outRoot, 'Chon');
    const check = await exporter.check('j1', { parts: ['GD_V7_E9-9'], outRoot: pick });
    expect(check).toMatchObject({ dir: pick, parts: [{ name: 'GD_V7_E9-9', target: path.join(pick, 'GD_V7_E9-9') }], errors: [] });
    expect(check.all.map((p) => p.name)).toEqual(['GD_B1', 'GD_V7_E9-9', 'GD_V8_E9-9', 'GD_HookA1_E8_Alexander_nhay_xuong_ho']);
    expect(check.all.at(-1)).toMatchObject({ kind: 'hook', type: 'A', of: 'GD_V7_E9-9' });
    expect(check.all.at(-1).len).toBeCloseTo(24.74 - 9.09, 1);
    const before = { ...stored };
    const res = await exporter.run('j1', { parts: ['GD_V7_E9-9'], outRoot: pick });
    expect(await fs.readdir(pick)).toEqual(['GD_V7_E9-9']);
    const want = buildPlan(plan, { formats: ['xml', 'srt'] }).files.filter((f) => f.rel.startsWith('GD_V7_E9-9/'));
    for (const f of want) expect(noUuid(await read(path.join(pick, f.rel)))).toBe(noUuid(f.data));
    expect(res.files.sort()).toEqual(want.map((f) => f.rel).sort());
    // Lần hai: thư mục phần đã có → _2, bản cũ giữ nguyên
    const again = await exporter.run('j1', { parts: ['GD_V7_E9-9', 'GD_B1'], outRoot: pick });
    expect(again.done.map((d) => path.basename(d.dir))).toEqual(['GD_B1', 'GD_V7_E9-9_2']);
    expect(stored).toEqual(before);
    expect(await read(path.join(cacheDir, 'story-bible.md'))).toBe(BIBLE);
    // Mặc định (không chọn folder): ghi vào thư mục batch
    expect((await exporter.check('j1', { parts: ['GD_B1'] })).dir).toBe(path.join(outRoot, 'GD_Batch03'));
  });

  it('xuất hook riêng: chỉ thư mục hook đó, file giống hệt chế độ Chỉ xuất hook; lỗi body không chặn hook', async () => {
    const { exporter, plan, outRoot } = await fixture({ bodyMax: 2 });
    const pick = path.join(outRoot, 'Hooks');
    const name = 'GD_HookA1_E8_Alexander_nhay_xuong_ho';
    // bodyMax 2s → body quá dài là lỗi chặn của body, không phải của hook
    expect((await exporter.check('j1', { parts: ['GD_V7_E9-9'] })).errors.length).toBeGreaterThan(0);
    const check = await exporter.check('j1', { parts: [name], outRoot: pick });
    expect(check.errors).toEqual([]);
    await exporter.run('j1', { parts: [name], outRoot: pick });
    expect(await fs.readdir(pick)).toEqual([name]);
    const want = buildPlan(hooksOnlyPlan(plan), { formats: ['xml', 'srt'] }).files.filter((f) => f.rel.startsWith(`${name}/`));
    expect(want.length).toBe(2);
    for (const f of want) expect(noUuid(await read(path.join(pick, f.rel)))).toBe(noUuid(f.data));
  });

  it('lỗi chặn của phần khác không chặn phần đang xuất; tên phần lạ → 400', async () => {
    const plan = { show: 'S', bodies: { B1: [], B2: [] }, outputs: [{ name: 'S_V1', body: 'B1' }, { name: 'S_V2', body: 'B2' }] };
    const errs = [{ rule: 'x', path: 'bodies.B2[0]' }, { rule: 'y', path: 'outputs[1].hook.segments[0]' }, { rule: 'z', path: 'bodies.B1[2]' }, { rule: 'm', path: '/bodies' }, { rule: 'schema', path: '/' }];
    const v1 = planParts(plan).filter((p) => p.name === 'S_V1');
    expect(partErrors(errs, v1).map((e) => e.rule)).toEqual(['z', 'schema']);
    const { exporter } = await fixture();
    await expect(exporter.check('j1', { parts: ['nope'] })).rejects.toMatchObject({ status: 400 });
  });

  it('folder đã có → 409 kèm gợi ý _2; chọn folder mới thì ghi _2, folder cũ nguyên vẹn', async () => {
    const { exporter, outRoot } = await fixture();
    const old = path.join(outRoot, 'GD_Batch03');
    await fs.mkdir(old, { recursive: true });
    await fs.writeFile(path.join(old, 'mine.txt'), 'của user');
    await expect(exporter.run('j1', {})).rejects.toMatchObject({ status: 409, code: 'EXPORT_EXISTS', extra: { suggestion: `${old}_2` } });
    const res = await exporter.run('j1', { newFolder: true });
    expect(res.dir).toBe(`${old}_2`);
    expect(await fs.readdir(old)).toEqual(['mine.txt']);
    const third = await exporter.run('j1', { newFolder: true });
    expect(third.dir).toBe(`${old}_3`);
  });

  it('đổi thư mục gốc; lỗi chặn → 422, không ghi gì', async () => {
    const f = await fixture();
    const other = await tempDir();
    expect((await f.exporter.check('j1', { outRoot: other })).dir).toBe(path.join(other, 'GD_Batch03'));
    const bad = await fixture({ bodyMax: 2 });
    await expect(bad.exporter.run('j1', {})).rejects.toMatchObject({ status: 422, code: 'EXPORT_BLOCKED' });
    expect(await fs.readdir(bad.outRoot).catch(() => [])).toEqual([]);
  });

  it('bộ đếm series chỉ tăng; story bible giữ nguyên chữ cũ, chèn mục Output đã giao', async () => {
    const { exporter, stored, cacheDir } = await fixture();
    stored.nextBatch = 7;
    await exporter.run('j1', {});
    expect(stored).toMatchObject({ nextBatch: 7, nextV: 9 });
    const bible = await read(path.join(cacheDir, 'story-bible.md'));
    expect(bible.startsWith(BIBLE.trimEnd())).toBe(true);
    expect(bible).toContain(`${DELIVERED_HEADING}\n\n### GD_Batch03 · 2026-11-03 21:05 (DramaCut Studio)`);
    expect(bible).toContain('- GD_V7_E9-9 (A): Pay Off E8 + E9 · 0:23.17');
    await exporter.run('j1', { newFolder: true });
    const again = await read(path.join(cacheDir, 'story-bible.md'));
    expect(again.split(DELIVERED_HEADING)).toHaveLength(2);
    expect(again).toContain('### GD_Batch03_2');
  });

  it('chỉ xuất hook: GD_Hooks01, tên theo luật hook, không có body', async () => {
    const { exporter, outRoot, stored } = await fixture();
    const res = await exporter.run('j1', { hooksOnly: true });
    expect(res.dir).toBe(path.join(outRoot, 'GD_Hooks01'));
    expect(res.files).toContain('GD_HookA1_E8_Alexander_nhay_xuong_ho/GD_HookA1_E8_Alexander_nhay_xuong_ho.xml');
    expect(res.files.some((f) => f.startsWith('GD_B1'))).toBe(false);
    expect(stored.nextHooks).toBe(2);
  });

  it('chỉ mở Finder cho thư mục job này đã xuất', async () => {
    const { exporter } = await fixture();
    const res = await exporter.run('j1', {});
    await expect(exporter.exportedDir('j1', res.dir)).resolves.toBe(res.dir);
    await expect(exporter.exportedDir('j1', '/Users')).rejects.toMatchObject({ code: 'NOT_EXPORTED' });
  });
});

describe('export an toàn (review)', () => {
  it('hai lần xuất cùng lúc không ghi chung một folder', async () => {
    const { exporter, outRoot } = await fixture();
    const [a, b] = await Promise.allSettled([exporter.run('j1', {}), exporter.run('j1', {})]);
    expect(a.status).toBe('fulfilled');
    expect(b.reason).toMatchObject({ code: 'EXPORT_EXISTS' });
    const both = await Promise.all([exporter.run('j1', { newFolder: true }), exporter.run('j1', { newFolder: true })]);
    expect(new Set(both.map((r) => r.dir)).size).toBe(2);
    expect((await fs.readdir(outRoot)).sort()).toEqual(['GD_Batch03', 'GD_Batch03_2', 'GD_Batch03_3']);
  });

  it('đọc story bible lỗi (không phải "chưa có file") thì dừng, không ghi đè bằng bản rỗng', async () => {
    const { exporter, cacheDir } = await fixture();
    const bible = path.join(cacheDir, 'story-bible.md');
    await fs.chmod(bible, 0o000);
    try {
      await expect(exporter.run('j1', {})).rejects.toMatchObject({ code: 'EACCES' });
    } finally {
      await fs.chmod(bible, 0o644);
    }
    expect(await read(bible)).toBe(BIBLE);
  });

  it('chưa có story bible thì tạo mới với mục Output đã giao', async () => {
    const { exporter, cacheDir } = await fixture();
    await fs.rm(path.join(cacheDir, 'story-bible.md'));
    await exporter.run('j1', {});
    expect(await read(path.join(cacheDir, 'story-bible.md'))).toMatch(new RegExp(`^${DELIVERED_HEADING}\n\n### GD_Batch03`));
  });

  it('writeBuild từ chối đường dẫn thoát khỏi thư mục xuất', async () => {
    const dir = await tempDir();
    await expect(writeBuild(dir, [{ rel: '../evil.xml', data: 'x' }])).rejects.toThrow(/outside/);
    await expect(writeBuild(dir, [{ rel: '/tmp/evil.srt', data: 'x' }])).rejects.toThrow(/outside/);
    await writeBuild(dir, [{ rel: 'GD_B1/GD_B1.srt', data: 'ok' }]);
    expect(await read(path.join(dir, 'GD_B1/GD_B1.srt'))).toBe('ok');
  });
});

describe('export helpers', () => {
  it('slugDesc bỏ tiền tố Pay Off, bỏ dấu, tối đa 4 từ', () => {
    expect(slugDesc('Pay Off E8: Alexander nhảy xuống hồ cứu Sophia')).toBe('Alexander_nhay_xuong_ho');
    expect(slugDesc('Đánh nhau gắt!')).toBe('Danh_nhau_gat');
    expect(slugDesc('')).toBe('Hook');
  });
  it('hooksOnlyPlan đếm A/B riêng, bỏ loại C', () => {
    const p = hooksOnlyPlan({ show: 'GD', clips: { '8.mp4': { label: 'E8' } }, bodies: { B1: [] }, outputs: [
      { name: 'x', type: 'B', hook: { segments: [['8.mp4', 1, 20]], desc: 'Hook E8: vả mặt' } },
      { name: 'y', type: 'C', hook: { ai_len: 10 } },
      { name: 'z', type: 'B', hook: { segments: [['8.mp4', 30, 50]], desc: 'cứu người' } },
    ] });
    expect(p.outputs.map((o) => o.name)).toEqual(['GD_HookB1_E8_va_mat', 'GD_HookB2_E8_cuu_nguoi']);
    expect(p.bodies).toEqual({});
  });
  it('insertDelivered chèn cuối mục có sẵn, trước heading kế tiếp', () => {
    const text = `# T\n\n${DELIVERED_HEADING}\n\n### Batch01\n- a\n\n## Ghi chú\nxyz\n`;
    const out = insertDelivered(text, '### Batch02\n- b');
    expect(out).toBe(`# T\n\n${DELIVERED_HEADING}\n\n### Batch01\n- a\n\n### Batch02\n- b\n\n## Ghi chú\nxyz\n`);
    expect(insertDelivered('', '### B')).toBe(`${DELIVERED_HEADING}\n\n### B\n`);
    // Dòng "# …" trong khối code không phải heading
    const fenced = `${DELIVERED_HEADING}\n\n\`\`\`\n# không phải heading\n\`\`\`\n\n## Sau\n`;
    expect(insertDelivered(fenced, '### C')).toBe(`${DELIVERED_HEADING}\n\n\`\`\`\n# không phải heading\n\`\`\`\n\n### C\n\n## Sau\n`);
  });
});

describe('qa', () => {
  it('frozenTail: hình đứng chạm OUT dài > 0.5s trong phần đang dùng', () => {
    expect(frozenTail([[131.2, 133.07]], 100, 132)).toBe(true);
    expect(frozenTail([[131.7, 133.07]], 100, 132)).toBe(false);
    expect(frozenTail([[120, 125]], 100, 132)).toBe(false);
    expect(frozenTail([[90, 140]], 131.8, 132)).toBe(false);
  });
  it('mỗi event: frame IN và OUT−1, đen/trắng, đoạn < 1s', async () => {
    const segs = [
      { clip: '9.mp4', label: 'E9', fa: 12, fb: 96, cfps: 24, recIn: 0, recOut: 3.5, srcIn: 0.5, srcOut: 4 },
      { clip: '9.mp4', label: 'E9', fa: 120, fb: 140, cfps: 24, recIn: 3.5, recOut: 4.33, srcIn: 5, srcOut: 5.83 },
    ];
    const results = {
      load: async () => ({ timelines: [{ name: 'GD_B1', segments: segs }] }),
      source: async () => ({ job: { cacheDir: await tempDir() } }),
      clipPath: async () => ({ file: '/v/9.mp4' }),
    };
    const frames = { get: async (_c, _l, _f, f) => `f${f}` };
    const luma = async (file) => ({ f12: 5, f95: 120, f120: 250, f139: 100 })[file];
    // OUT của đoạn 2: f137, f138, f139 giống hệt (đứng hình ngắn ngay điểm cắt, F12). Đoạn 1 IN: chỉ một cặp
    // giống (frame lặp do đổi fps) → không báo
    const SAME = ['f138,f139', 'f137,f138', 'f12,f13'];
    const diff = async (x, y) => (SAME.includes([x, y].sort().join()) ? 0 : 20);
    const { points } = await createQa({ results, frames, luma, diff }).check('j1', 'GD_B1');
    expect(points.map((p) => [p.fIn, p.fOut, p.issues])).toEqual([[12, 95, ['black-in']], [120, 139, ['white-in', 'freeze-out', 'short']]]);
  });

  it('frameDiff: ảnh giống nhau ~0, khác hình thì vượt ngưỡng', async () => {
    const dir = await tempDir();
    const img = async (name, color) => {
      const f = path.join(dir, name);
      await sharp({ create: { width: 270, height: 480, channels: 3, background: color } }).jpeg().toFile(f);
      return f;
    };
    const a = await img('a.jpg', '#405060');
    const b = await img('b.jpg', '#405060');
    const c = await img('c.jpg', '#a0b0c0');
    expect(await frameDiff(a, b)).toBeLessThan(FREEZE_DIFF);
    expect(await frameDiff(a, c)).toBeGreaterThan(FREEZE_DIFF * 10);
  });

  it('lần QA mới của cùng timeline hủy lần cũ đang chạy (F12)', async () => {
    const segs = Array.from({ length: 6 }, (_, i) => ({ clip: '9.mp4', label: 'E9', fa: i * 100, fb: i * 100 + 50, cfps: 24, recIn: i, recOut: i + 2, srcIn: i, srcOut: i + 2 }));
    const results = {
      load: async () => ({ timelines: [{ name: 'GD_B1', segments: segs }] }),
      source: async () => ({ job: { cacheDir: await tempDir() } }),
      clipPath: async () => ({ file: '/v/9.mp4' }),
    };
    const frames = { get: async (_c, _l, _f, f) => { await new Promise((r) => setTimeout(r, 5)); return `f${f}`; } };
    const qa = createQa({ results, frames, luma: async () => 100, diff: async () => 20 });
    const first = qa.check('j1', 'GD_B1');
    const second = qa.check('j1', 'GD_B1');
    await expect(first).rejects.toMatchObject({ code: 'QA_SUPERSEDED' });
    expect((await second).points).toHaveLength(6);
  });
});
