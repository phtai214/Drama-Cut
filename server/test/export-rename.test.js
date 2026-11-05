// F11 Đặt tên export trên thư mục giả: đúng thứ tự Output_6 vs Output1 (sort tự nhiên bỏ "_"), tên theo docs/02,
// không ghi đè (cả khi file đích xuất hiện sau lúc xem trước), bộ đếm chung chỉ tăng, lịch sử + story bible, hoàn tác.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createExportRename, ddmmyy, exportName, moveNoClobber, naturalOrder } from '../src/services/export-rename.js';
import { createRenameHistory, RENAMED_HEADING } from '../src/services/rename-history.js';
import { createSettingsService } from '../src/services/settings.js';
import { tempDir } from './helpers.js';

// Thời lượng thật của 6 video Gold Digger đã giao (ffprobe; làm tròn = bảng story bible 30/10/2026)
const GD = {
  'Output1_Ep1-2-2A-3.mp4': 212.337, 'Output2_Ep1-2-2A-3.mp4': 251.46, 'Output3_GD_V2_E2-3.mp4': 223.792,
  'Output4_GD_V4_E3-7.mp4': 413.667, 'Output5_GD_V5_E6-10.mp4': 397.583, 'Output_6_GD_V6_E5-9.mp4': 411.583,
};

async function fixture({ files = GD, nextExportId = 90035, editor = 'trace' } = {}) {
  const root = await tempDir();
  const dir = path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger', 'Output');
  const video = path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger', 'Video(영상)');
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(path.join(video, '.dramacut'), { recursive: true });
  await fs.writeFile(path.join(video, '.dramacut', 'story-bible.md'), '# GD\n\n## Nhân vật\nSophia\n');
  for (const [f] of Object.entries(files)) await fs.writeFile(path.join(dir, f), f);
  const settings = createSettingsService(path.join(root, 'support'), { outputRoot: path.join(root, 'out') });
  await settings.update({ editor, ...(nextExportId ? { nextExportId } : {}) });
  const seriesData = { id: 'gd', title: 'Mistaken for a Gold Digger', code: 'GD', videoDir: video };
  const series = {
    list: async () => [seriesData],
    get: async () => seriesData,
    update: async (_id, fn) => fn(seriesData),
  };
  const probe = async (file) => {
    const dur = files[path.basename(file)];
    if (dur == null) throw new Error('probe failed');
    return { dur, w: 1080, h: 1920, fps: [24, 1] };
  };
  const history = createRenameHistory({ dir: path.join(root, 'support'), series });
  const rename = createExportRename({ settings, series, probe, history, now: () => new Date(2026, 9, 30, 15, 0) });
  return { root, dir, video, settings, rename };
}

const ls = async (dir) => (await fs.readdir(dir)).sort();

describe('quy tắc tên', () => {
  it('sort tự nhiên bỏ "_": Output_6 sau Output5, Output10 sau Output9', () => {
    const names = ['Output10.mp4', 'Output_6_x.mp4', 'Output2.mp4', 'Output1_a.mp4', 'Output9.mp4'];
    expect([...names].sort(naturalOrder)).toEqual(['Output1_a.mp4', 'Output2.mp4', 'Output_6_x.mp4', 'Output9.mp4', 'Output10.mp4']);
  });
  it('tên theo docs/02, ngày ddmmyy', () => {
    expect(ddmmyy(new Date(2026, 9, 30))).toBe('301026');
    expect(exportName({ id: 90040, secs: 412, w: 1080, h: 1920, editor: 'trace', date: '301026', ext: '.MP4' })).toBe('video90040_hypereels_en_412s_1080x1920_trace_301026.mp4');
  });
});

describe('đổi tên', () => {
  it('xem trước ra đúng bảng story bible (90035–90040), không ghi gì', async () => {
    const { rename, dir } = await fixture();
    const before = await ls(dir);
    const p = await rename.preview({ dir });
    expect(p.items.map((i) => [i.id, i.file, i.secs])).toEqual([
      [90035, 'Output1_Ep1-2-2A-3.mp4', 212], [90036, 'Output2_Ep1-2-2A-3.mp4', 251], [90037, 'Output3_GD_V2_E2-3.mp4', 224],
      [90038, 'Output4_GD_V4_E3-7.mp4', 414], [90039, 'Output5_GD_V5_E6-10.mp4', 398], [90040, 'Output_6_GD_V6_E5-9.mp4', 412],
    ]);
    expect(p.items[5].to).toBe('video90040_hypereels_en_412s_1080x1920_trace_301026.mp4');
    expect(p).toMatchObject({ nextId: 90041, seriesId: 'gd', editor: 'trace', date: '301026' });
    expect(await ls(dir)).toEqual(before);
  });

  it('đổi thật: file mới đúng nội dung, bộ đếm 90041, lịch sử + story bible', async () => {
    const { rename, dir, settings, video } = await fixture();
    const p = await rename.preview({ dir });
    const res = await rename.apply({ dir, token: p.token });
    expect(res.failed).toEqual([]);
    expect(res.nextExportId).toBe(90041);
    expect((await settings.get()).nextExportId).toBe(90041);
    const after = await ls(dir);
    expect(after).toHaveLength(6);
    expect(after.every((f) => /^video9003[5-9]|^video90040/.test(f))).toBe(true);
    expect(await fs.readFile(path.join(dir, 'video90040_hypereels_en_412s_1080x1920_trace_301026.mp4'), 'utf8')).toBe('Output_6_GD_V6_E5-9.mp4');
    const hist = await rename.history();
    expect(hist[0]).toMatchObject({ dir, seriesId: 'gd', nextId: 90041, prevNextId: 90035, undoneAt: null });
    const bible = await fs.readFile(path.join(video, '.dramacut', 'story-bible.md'), 'utf8');
    expect(bible).toMatch(/^# GD\n\n## Nhân vật\nSophia\n/);
    expect(bible).toContain(RENAMED_HEADING);
    expect(bible).toContain('| 90040 | Output_6_GD_V6_E5-9 | 412s |');
    expect(bible).toContain('ID tiếp theo: 90041.');
  });

  it('file đã đặt tên bỏ qua; tên đích có sẵn → xung đột, file đó giữ nguyên; probe lỗi báo riêng', async () => {
    const files = { 'Output1.mp4': 10.4, 'Output2.mp4': 20.6, 'video90001_hypereels_en_5s_1080x1920_trace_011026.mp4': 5, 'Output3.mp4': undefined };
    const { rename, dir } = await fixture({ files: { ...files, 'Output3.mp4': 1 } });
    await fs.rm(path.join(dir, 'Output3.mp4'));
    await fs.writeFile(path.join(dir, 'Output3.mp4'), 'x');
    // Tên đích của Output1 đã có sẵn
    const taken = 'video90035_hypereels_en_10s_1080x1920_trace_301026.mp4';
    await fs.writeFile(path.join(dir, taken), 'KEEP');
    const p = await rename.preview({ dir });
    const status = Object.fromEntries(p.items.map((i) => [i.file, [i.status, i.id ?? null]]));
    expect(status['Output1.mp4']).toEqual(['conflict', null]);
    expect(status['Output2.mp4']).toEqual(['ok', 90035]);
    expect(status[taken][0]).toBe('named');
    await rename.apply({ dir, token: p.token });
    expect(await fs.readFile(path.join(dir, taken), 'utf8')).toBe('KEEP');
    expect(await ls(dir)).toContain('Output1.mp4');
  });

  it('folder đổi sau khi xem trước → 409 PREVIEW_STALE, không đổi gì', async () => {
    const { rename, dir } = await fixture();
    const p = await rename.preview({ dir });
    await fs.writeFile(path.join(dir, 'Output0_new.mp4'), 'x');
    await expect(rename.apply({ dir, token: p.token })).rejects.toMatchObject({ status: 409, code: 'PREVIEW_STALE' });
    expect((await ls(dir)).filter((f) => f.startsWith('video'))).toEqual([]);
  });

  it('tên đích xuất hiện giữa lúc đổi: không ghi đè (link lỗi EEXIST), file gốc còn nguyên', async () => {
    const { dir } = await fixture({ files: { 'a.mp4': 1 } });
    await fs.writeFile(path.join(dir, 'b.mp4'), 'B');
    await expect(moveNoClobber(path.join(dir, 'a.mp4'), path.join(dir, 'b.mp4'))).rejects.toMatchObject({ code: 'EEXIST' });
    expect(await fs.readFile(path.join(dir, 'b.mp4'), 'utf8')).toBe('B');
    expect(await fs.readFile(path.join(dir, 'a.mp4'), 'utf8')).toBe('a.mp4');
  });

  it('thiếu tên editor hoặc ID bắt đầu → 400; startId gửi kèm thắng giá trị đã lưu', async () => {
    const a = await fixture({ editor: '' });
    await expect(a.rename.preview({ dir: a.dir })).rejects.toMatchObject({ code: 'NO_EDITOR' });
    const b = await fixture({ nextExportId: null });
    await expect(b.rename.preview({ dir: b.dir })).rejects.toMatchObject({ code: 'NO_START_ID' });
    const p = await b.rename.preview({ dir: b.dir, startId: 100 });
    expect(p.items[0].id).toBe(100);
    await expect(b.rename.preview({ dir: 'relative' })).rejects.toMatchObject({ code: 'BAD_PATH' });
  });

  it('hoàn tác: trả tên cũ, bộ đếm lùi về khi chưa ai dùng ID mới; hoàn tác lần hai → 409', async () => {
    const { rename, dir, settings, video } = await fixture();
    const p = await rename.preview({ dir });
    const { entry } = await rename.apply({ dir, token: p.token });
    const res = await rename.undo(entry.id);
    expect(res.failed).toEqual([]);
    expect(await ls(dir)).toEqual(Object.keys(GD).sort());
    expect((await settings.get()).nextExportId).toBe(90035);
    expect(res.entry.undoneAt).toBeTruthy();
    expect(await fs.readFile(path.join(video, '.dramacut', 'story-bible.md'), 'utf8')).toContain('### Hoàn tác Output');
    await expect(rename.undo(entry.id)).rejects.toMatchObject({ code: 'ALREADY_UNDONE' });
  });

  it('hoàn tác lần cũ khi đã có lần đổi mới hơn: bộ đếm giữ nguyên', async () => {
    const { rename, dir, root, settings } = await fixture({ files: { 'Output1.mp4': 10, 'Output2.mp4': 20 } });
    await fs.rename(path.join(dir, 'Output2.mp4'), path.join(root, 'Output2.mp4'));
    const first = await rename.apply({ dir, token: (await rename.preview({ dir })).token });
    await fs.rename(path.join(root, 'Output2.mp4'), path.join(dir, 'Output2.mp4'));
    await rename.apply({ dir, token: (await rename.preview({ dir })).token });
    expect((await settings.get()).nextExportId).toBe(90037);
    await rename.undo(first.entry.id);
    expect((await settings.get()).nextExportId).toBe(90037);
    expect(await ls(dir)).toContain('Output1.mp4');
  });

  it('review: ID nhỏ hơn bộ đếm bị chặn; hai lần đổi cùng lúc không cấp trùng ID', async () => {
    const { rename, dir, root, settings } = await fixture({ files: { 'Output1.mp4': 10, 'Output2.mp4': 20 } });
    await expect(rename.preview({ dir, startId: 90000 })).rejects.toMatchObject({ code: 'START_ID_USED', extra: { next: 90035 } });
    const other = path.join(root, 'Other');
    await fs.mkdir(other);
    await fs.rename(path.join(dir, 'Output2.mp4'), path.join(other, 'Output2.mp4'));
    const [pa, pb] = await Promise.all([rename.preview({ dir }), rename.preview({ dir: other })]);
    const [a, b] = await Promise.allSettled([rename.apply({ dir, token: pa.token }), rename.apply({ dir: other, token: pb.token })]);
    // Lần sau thấy bộ đếm đã đổi → token khác → 409, không bao giờ cấp lại 90035
    expect(a.status).toBe('fulfilled');
    expect(b).toMatchObject({ status: 'rejected', reason: { code: 'PREVIEW_STALE' } });
    expect((await settings.get()).nextExportId).toBe(90036);
  });

  it('review: chọn "Không gắn phim" giữ null (không ghi story bible); story bible lỗi vẫn có lịch sử để hoàn tác', async () => {
    const { rename, dir, video } = await fixture({ files: { 'Output1.mp4': 10 } });
    const p = await rename.preview({ dir, seriesId: null });
    expect(p.seriesId).toBeNull();
    await fs.chmod(path.join(video, '.dramacut'), 0o500);
    try {
      const q = await rename.preview({ dir });
      const res = await rename.apply({ dir, token: q.token });
      expect(res.warnings).toEqual(['bible-failed']);
      expect((await rename.history())[0].id).toBe(res.entry.id);
    } finally {
      await fs.chmod(path.join(video, '.dramacut'), 0o700);
    }
  });

  it('review: hoàn tác thiếu file thì chưa đánh dấu xong, bấm lại trả nốt', async () => {
    const { rename, dir, root } = await fixture({ files: { 'Output1.mp4': 10, 'Output2.mp4': 20 } });
    const { entry } = await rename.apply({ dir, token: (await rename.preview({ dir })).token });
    const moved = entry.items[1].to;
    await fs.rename(path.join(dir, moved), path.join(root, moved));
    const first = await rename.undo(entry.id);
    expect(first).toMatchObject({ restored: 1, failed: [{ code: 'missing' }] });
    expect(first.entry.undoneAt).toBeNull();
    await fs.rename(path.join(root, moved), path.join(dir, moved));
    const second = await rename.undo(entry.id);
    expect(second.failed).toEqual([]);
    expect(second.entry.undoneAt).toBeTruthy();
    expect(await ls(dir)).toEqual(['Output1.mp4', 'Output2.mp4']);
  });
});

