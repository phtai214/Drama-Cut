import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { findSeriesFolders, createFolderSuggest } from '../src/services/folder-suggest.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

const touch = async (dir, names) => {
  await fs.mkdir(dir, { recursive: true });
  for (const n of names) await fs.writeFile(path.join(dir, n), '');
};

// Cây giống ~/Downloads của Trace: phim nằm ở cấp 2 (Video(영상), video), có nhiễu (Premiere, app, file lẻ)
async function downloads() {
  const root = await tempDir();
  const gd = path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger');
  await touch(path.join(gd, 'Video(영상)'), ['1.mp4', '2_.mp4', '2_A.mp4', 'notes.txt']);
  // Folder xuất / tư liệu cạnh phim: tên file không phải số tập
  await touch(path.join(gd, 'Output'), ['GD_V7_E3-7.mp4', 'GD_V8_E3-7.mp4', 'GD_V9_E5-9.mp4']);
  await touch(path.join(gd, 'product'), ['video90041_hypereels_en_45s.mp4', '1.mp4', '2.mp4']);
  await touch(path.join(gd, 'Subtitle(자막[srt])'), ['1.srt', '2_0.srt']);
  await touch(path.join(gd, 'Video(영상)', 'EDL_Cuts', 'GD_Batch01'), ['a.mp4', 'b.mp4']);
  await touch(path.join(gd, 'Adobe Premiere Pro Auto-Save'), ['x.mp4', 'y.mp4']);
  await touch(path.join(root, '6.🟢Jared\'s Estranged Mate', 'video'), ['1.mp4', '2.mp4', '3.MOV']);
  await touch(path.join(root, 'video_hyperreels'), ['ad1.mp4', 'ad2.mp4']);
  await touch(path.join(root, 'two-eps'), ['1.mp4', '2.mp4']);
  await touch(path.join(root, 'XP Hero 1', 'video'), ['01.mp4', '02.mp4', '03.mp4', 'trailer.mp4']);
  await touch(path.join(root, 'node_modules', 'pkg'), ['a.mp4', 'b.mp4']);
  await touch(root, ['loose1.mp4', 'loose2.mp4']);
  return root;
}

describe('findSeriesFolders', () => {
  it('folder có ≥3 tập đặt tên theo số ở cấp 1–2, tên làm sạch, tự tìm SRT; bỏ folder xuất/poster/app và chính ~/Downloads', async () => {
    const root = await downloads();
    const found = (await findSeriesFolders(root)).sort((a, b) => a.title.localeCompare(b.title));
    expect(found.map((f) => [f.title, f.code, f.episodes])).toEqual([
      ["Jared's Estranged Mate", 'JEM', 3],
      ['Mistaken for a Gold Digger', 'MGD', 3],
      ['XP Hero 1', 'XH1', 3],
    ]);
    expect(found[1].srtDir).toBe(path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger', 'Subtitle(자막[srt])'));
    expect(found[0].srtDir).toBeNull();
  });

  it('folder đã quét: lấy lại tên, mã, loại trong .dramacut/series.json', async () => {
    const root = await downloads();
    const video = path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger', 'Video(영상)');
    await touch(path.join(video, '.dramacut'), []);
    await fs.writeFile(path.join(video, '.dramacut', 'series.json'), JSON.stringify({ title: 'Gold Digger', code: 'GD', kind: 'supplied', srtDir: '/x/SRT' }));
    const gd = (await findSeriesFolders(root)).find((f) => f.videoDir === video);
    expect(gd).toMatchObject({ title: 'Gold Digger', code: 'GD', kind: 'supplied', srtDir: '/x/SRT', scanned: true, episodes: 3 });
  });

  it('giữ kết quả 30s, refresh thì quét lại', async () => {
    const root = await downloads();
    let t = 0;
    const suggest = createFolderSuggest({ root, now: () => t });
    expect(await suggest()).toHaveLength(3);
    await touch(path.join(root, 'Bound to the Italian Don', 'video'), ['1.mp4', '2.mp4', '3.mp4']);
    t = 10_000;
    expect(await suggest()).toHaveLength(3);
    expect(await suggest({ refresh: true })).toHaveLength(4);
    t = 50_000;
    expect(await suggest()).toHaveLength(4);
  });

  it('GET /api/series/folders đánh dấu folder đã có trong Thư viện; recentTitles lưu trong settings', async () => {
    const root = await downloads();
    const app = createApp({ settingsDir: path.join(root, '.home'), envCheck: fakeEnvCheck(), suggestFolders: createFolderSuggest({ root }) });
    const jared = path.join(root, '6.🟢Jared\'s Estranged Mate', 'video');
    await request(app).put('/api/settings').send({ knownSeries: [jared], recentTitles: ['Bound to the Italian Don', ' Bound to the Italian Don '] }).expect(200);
    const { folders } = (await request(app).get('/api/series/folders').expect(200)).body;
    expect(folders.find((f) => f.videoDir === jared).known).toBe(true);
    expect(folders.filter((f) => f.known)).toHaveLength(1);
    expect((await request(app).get('/api/settings')).body.recentTitles).toEqual(['Bound to the Italian Don']);
  });
});

describe('episodeDir', () => {
  it('chọn folder cha → dùng folder con có nhiều tập nhất; folder đã đúng giữ nguyên', async () => {
    const { episodeDir } = await import('../src/services/folder-suggest.js');
    const root = await downloads();
    const jared = path.join(root, '6.🟢Jared\'s Estranged Mate');
    await touch(path.join(jared, 'Poster'), ['p1.mp4', 'p2.mp4']);
    expect(await episodeDir(jared)).toBe(path.join(jared, 'video'));
    expect(await episodeDir(path.join(jared, 'video'))).toBe(path.join(jared, 'video'));
    expect(await episodeDir(path.join(root, 'one-clip-none'))).toBe(path.join(root, 'one-clip-none'));
  });
});

// Máy đồng nghiệp: phim gom trong ~/Downloads/Phim, folder video sâu 3 cấp; có khi video nằm thẳng trong folder phim
describe('folder phim sâu hơn / tự chọn (báo nhầm "chưa thấy SRT")', () => {
  async function phim() {
    const root = await tempDir();
    const sent = path.join(root, 'Phim', '12. Sent to Hell by My Fiance');
    await touch(path.join(sent, 'video'), ['EP1.mp4', 'EP2.mp4', 'EP3.mp4']);
    await touch(path.join(sent, 'SRT'), ['EP1.srt', 'EP2.srt', 'EP3.srt']);
    // Video nằm thẳng trong folder phim, SRT ở folder con; phim bên cạnh có SRT không được lấy nhầm
    const flat = path.join(root, 'Phim', '13. Flat Film');
    await touch(flat, ['1.mp4', '2.mp4', '3.mp4']);
    await touch(path.join(flat, 'Subtitle', 'EN'), ['1.srt', '2.srt']);
    await touch(path.join(flat, 'Subtitle', 'KR'), ['1.srt', '2.srt', '3.srt']);
    return { root, sent, flat };
  }

  it('gợi ý thấy folder ở cấp 3 kèm SRT', async () => {
    const { root, sent } = await phim();
    const found = await findSeriesFolders(root);
    const f = found.find((x) => x.videoDir === path.join(sent, 'video'));
    expect(f).toMatchObject({ title: 'Sent to Hell by My Fiance', episodes: 3, srtDir: path.join(sent, 'SRT') });
  });

  it('inspectFolder: chọn folder phim → folder video + SRT; video nằm thẳng trong folder phim → SRT folder con (ưu tiên EN)', async () => {
    const { inspectFolder } = await import('../src/services/folder-suggest.js');
    const { sent, flat } = await phim();
    expect(await inspectFolder(sent)).toMatchObject({ videoDir: path.join(sent, 'video'), episodes: 3, srtDir: path.join(sent, 'SRT') });
    expect(await inspectFolder(flat)).toMatchObject({ videoDir: flat, episodes: 3, srtDir: path.join(flat, 'Subtitle', 'EN') });
  });

  it('folder phim không có SRT: không lấy SRT của phim bên cạnh', async () => {
    const { guessSrtDir } = await import('../src/services/scan/index.js');
    const { root } = await phim();
    const lone = path.join(root, 'Phim', '14. Lone');
    await touch(lone, ['1.mp4', '2.mp4', '3.mp4']);
    await touch(path.join(root, 'Phim', '15. Other'), ['1.srt']);
    expect(await guessSrtDir(lone)).toBeNull();
  });

  it('POST /api/series/folders/inspect', async () => {
    const { root, sent } = await phim();
    const app = createApp({ settingsDir: path.join(root, '.home'), envCheck: fakeEnvCheck(), suggestFolders: createFolderSuggest({ root }) });
    const { folder } = (await request(app).post('/api/series/folders/inspect').send({ videoDir: sent }).expect(200)).body;
    expect(folder).toMatchObject({ videoDir: path.join(sent, 'video'), srtDir: path.join(sent, 'SRT'), known: false });
    await request(app).post('/api/series/folders/inspect').send({ videoDir: 'relative' }).expect(400);
    await request(app).post('/api/series/folders/inspect').send({ videoDir: path.join(root, 'nope') }).expect(404);
  });
});
