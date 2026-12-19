import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { tempDir } from './helpers.js';
import { parseEpisodeName, compareEpisodes } from '../src/services/scan/labels.js';
import { pairSrts } from '../src/services/scan/pair-srt.js';
import { applyWarnings, isRealtimeFps, majorityFps } from '../src/services/scan/warnings.js';
import { scanSeries, guessTitle, guessCode, guessSrtDir } from '../src/services/scan/index.js';

const NTSC = [24000, 1001];
const FILM = [24, 1];
// Số đo thật của Gold Digger (ffprobe 02/11/2026): 1–5 là 23.976, từ 6 là 24
const GD = {
  '1.mp4': [87.4, NTSC], '2_.mp4': [18.81, NTSC], '2_A.mp4': [90.924, NTSC], '2_B.mp4': [27.694, NTSC],
  '3.mp4': [133.07, NTSC], '4.mp4': [75.15, NTSC], '5.mp4': [70.32, NTSC],
  '6.mp4': [108, FILM], '7.mp4': [92.46, FILM], '8.mp4': [122.28, FILM], '9.mp4': [84.5, FILM], '10.mp4': [108.2, FILM], '11.mp4': [95, FILM], '12.mp4': [90, FILM], '13.mp4': [90, FILM],
};
// Câu thoại cuối của SRT thật: 2_0 → 17.8s, 2_1 → 3.75s, 2_2 → 86.4s (đánh tên ngược với 2_A/2_B)
const SRT_END = { '1.srt': 86, '2_0.srt': 17.809, '2_1.srt': 3.753, '2_2.srt': 86.377, '3.srt': 132 };
['4', '5', '6', '7', '8', '9', '10'].forEach((n) => (SRT_END[`${n}.srt`] = 60));

const fmt = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const srtText = (end) => `1\n00:00:00,500 --> 00:00:01,500\nHello there.\n\n2\n${fmt(end - 1)} --> ${fmt(end)}\nSomeone please help me.\n`;

// Cây file giả: show/Video(영상)/*.mp4 + show/Subtitle(자막[srt])/*.srt, thêm file gây nhiễu
async function goldDiggerTree() {
  const root = await tempDir();
  const show = path.join(root, '4. 🟢[실사]Mistaken for a Gold Digger');
  const video = path.join(show, 'Video(영상)');
  const srt = path.join(show, 'Subtitle(자막[srt])');
  await fs.mkdir(path.join(video, 'EDL_Cuts'), { recursive: true });
  await fs.mkdir(srt, { recursive: true });
  for (const f of Object.keys(GD)) await fs.writeFile(path.join(video, f), f);
  for (const f of ['.DS_Store', 'notes.txt', 'trailer.mp4']) await fs.writeFile(path.join(video, f), 'x');
  for (const [f, end] of Object.entries(SRT_END)) await fs.writeFile(path.join(srt, f), srtText(end));
  await fs.writeFile(path.join(srt, '99.srt'), srtText(10));
  return { video, srt };
}

const fakeProbe = (calls = []) => async (file) => {
  calls.push(path.basename(file));
  const m = GD[path.basename(file)];
  if (!m) throw new Error('not a video');
  return { dur: m[0], fps: m[1], w: 1080, h: 1920 };
};

const byFile = (series) => Object.fromEntries(series.episodes.map((ep) => [ep.file, ep]));

describe('parseEpisodeName', () => {
  it.each([
    ['1.mp4', 'E1'], ['2_.mp4', 'E2'], ['2_A.mp4', 'E2.1'], ['2_B.MOV', 'E2.2'], ['2_0.srt', 'E2'], ['2_1.srt', 'E2.1'],
    ['2_2.srt', 'E2.2'], ['03.mp4', 'E3'], ['E12.mp4', 'E12'], ['Ep 7.mp4', 'E7'], ['episode-4.mp4', 'E4'],
  ])('%s → %s', (file, label) => expect(parseEpisodeName(file).label).toBe(label));

  it.each(['trailer.mp4', 'GD_V7_E3-7.mp4', 'EN.srt'])('%s không có nhãn', (file) => expect(parseEpisodeName(file)).toBeNull());
  // Trace 23/11/2026: SRT_clean của CKI1 đặt tên EPn_EN.srt
  it.each([['EP10_EN.srt', 'E10'], ['EP1_EN.srt', 'E1'], ['1_eng.srt', 'E1'], ['3.en.srt', 'E3'], ['EP5 (KR).srt', 'E5'], ['2_A_EN.srt', 'E2.1'], ['2_A.srt', 'E2.1']])('%s → %s (bỏ đuôi ngôn ngữ)', (file, label) => expect(parseEpisodeName(file)?.label).toBe(label));

  it('sắp xếp tự nhiên: E2 < E2.1 < E2.2 < E10, tập không nhãn cuối', () => {
    const eps = ['10.mp4', 'x.mp4', '2_B.mp4', '2_.mp4', '1.mp4', '2_A.mp4'].map((file) => ({ file, label: parseEpisodeName(file)?.label ?? null }));
    expect(eps.sort(compareEpisodes).map((e) => e.file)).toEqual(['1.mp4', '2_.mp4', '2_A.mp4', '2_B.mp4', '10.mp4', 'x.mp4']);
  });
});

describe('pairSrts', () => {
  const v = (file, dur) => ({ file, dur, label: parseEpisodeName(file).label });
  const s = (file, lastEnd) => ({ file, lastEnd, label: parseEpisodeName(file).label });

  it('nhóm tập 2 đánh tên ngược: 2_A ↔ 2_2, 2_B ↔ 2_1', () => {
    const map = pairSrts([v('2_.mp4', 18.81), v('2_A.mp4', 90.92), v('2_B.mp4', 27.69)], [s('2_0.srt', 17.8), s('2_1.srt', 3.75), s('2_2.srt', 86.38)]);
    expect(Object.fromEntries(map)).toEqual({ '2_.mp4': '2_0.srt', '2_A.mp4': '2_2.srt', '2_B.mp4': '2_1.srt' });
  });

  it('vừa độ dài thì giữ ghép đúng nhãn', () => {
    const map = pairSrts([v('2_A.mp4', 90), v('2_B.mp4', 90)], [s('2_1.srt', 80), s('2_2.srt', 80)]);
    expect(Object.fromEntries(map)).toEqual({ '2_A.mp4': '2_1.srt', '2_B.mp4': '2_2.srt' });
  });

  it('SRT dài hơn mọi video cùng số thì không ghép', () => {
    expect(pairSrts([v('3.mp4', 50)], [s('3.srt', 120)]).size).toBe(0);
  });

  it('không biết độ dài (probe lỗi) thì ghép theo nhãn', () => {
    expect(pairSrts([v('3.mp4', null)], [s('3.srt', 120)]).get('3.mp4')).toBe('3.srt');
  });
});

describe('majorityFps', () => {
  it('lấy fps nhiều tập nhất', () => {
    expect(majorityFps([{ fps: NTSC }, { fps: FILM }, { fps: FILM }, { fps: null }])).toEqual(FILM);
  });
});

describe('guess', () => {
  it('tên phim từ folder cha khi folder là "Video(영상)"', () => {
    expect(guessTitle('/x/4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)')).toBe('Mistaken for a Gold Digger');
    expect(guessTitle('/x/8🟠Bound to the Italian Don/video')).toBe('Bound to the Italian Don');
    expect(guessTitle('/x/Jared Season 1')).toBe('Jared Season 1');
  });

  it('mã phim ASCII từ chữ cái đầu', () => {
    expect(guessCode('Mistaken for a Gold Digger')).toBe('MGD');
    expect(guessCode("Jared's Estranged Mate")).toBe('JEM');
    expect(guessCode('실사')).toBe('SER');
  });

  it('tìm folder SRT anh em', async () => {
    const { video, srt } = await goldDiggerTree();
    expect(await guessSrtDir(video)).toBe(srt);
  });
});

describe('scanSeries (Gold Digger giả lập)', () => {
  it('nhãn, ghép SRT, cảnh báo đúng các ca của Gold Digger', async () => {
    const { video, srt } = await goldDiggerTree();
    const series = await scanSeries({ videoDir: video, probe: fakeProbe() });
    const ep = byFile(series);

    expect(series.title).toBe('Mistaken for a Gold Digger');
    expect(series.srtDir).toBe(srt);
    expect(series.seqFps).toEqual(FILM);
    expect(series.episodes.map((e) => e.label)).toEqual(['E1', 'E2', 'E2.1', 'E2.2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10', 'E11', 'E12', 'E13', null]);

    expect(ep['2_.mp4'].srt).toBe('2_0.srt');
    expect(ep['2_A.mp4'].srt).toBe('2_2.srt');
    expect(ep['2_B.mp4'].srt).toBe('2_1.srt');
    expect(ep['2_.mp4'].warn).toEqual(['fps-differs']);
    expect(ep['2_A.mp4'].warn).toEqual(['name-mismatch', 'fps-differs']);
    expect(ep['1.mp4'].warn).toEqual(['fps-differs']);
    expect(ep['6.mp4'].warn).toEqual([]);
    expect(ep['11.mp4'].warn).toEqual(['no-srt']);
    expect(ep['11.mp4'].status.transcript).toBeNull();
    expect(ep['trailer.mp4'].warn).toEqual(['unlabeled', 'probe-failed', 'no-srt']);
    expect(series.orphanSrts).toEqual(['99.srt']);
    // F18: ngôn ngữ sub gốc nhận lúc quét; câu mẫu không lưu vào series.json
    expect(series.srtLang).toBe('en');
    expect(series.srtFiles.every((f) => !('sample' in f))).toBe(true);
    expect(ep['6.mp4']).toMatchObject({ dur: 108, fps: FILM, w: 1080, h: 1920, branch: false, status: { probe: true, transcript: 'srt' } });
  });

  it('trùng số tập (3.mp4 + 3.mov) → dup-number cả hai', async () => {
    const { video } = await goldDiggerTree();
    await fs.writeFile(path.join(video, '3.mov'), 'x');
    GD['3.mov'] = [133.07, NTSC];
    try {
      const ep = byFile(await scanSeries({ videoDir: video, probe: fakeProbe() }));
      expect(ep['3.mp4'].warn).toContain('dup-number');
      expect(ep['3.mov'].warn).toContain('dup-number');
    } finally {
      delete GD['3.mov'];
    }
  });

  it('quét lại: giữ chỗ sửa tay, không đo lại file không đổi', async () => {
    const { video } = await goldDiggerTree();
    const first = await scanSeries({ videoDir: video, probe: fakeProbe() });
    const prev = structuredClone(first);
    Object.assign(byFile(prev)['2_B.mp4'], { branch: true });
    Object.assign(byFile(prev)['11.mp4'], { srt: '99.srt', srtManual: true });
    Object.assign(byFile(prev)['trailer.mp4'], { label: 'E14', labelManual: true });
    prev.title = 'Gold Digger';
    prev.code = 'GD';

    const calls = [];
    const again = await scanSeries({ videoDir: video, probe: fakeProbe(calls), previous: prev });
    const ep = byFile(again);
    expect(again.title).toBe('Gold Digger');
    expect(again.code).toBe('GD');
    expect(ep['2_B.mp4'].branch).toBe(true);
    expect(ep['11.mp4']).toMatchObject({ srt: '99.srt', srtManual: true });
    expect(ep['11.mp4'].warn).toContain('name-mismatch');
    expect(ep['trailer.mp4'].label).toBe('E14');
    expect(again.orphanSrts).toEqual([]);
    // Chỉ trailer (lần trước probe lỗi) được đo lại
    expect(calls).toEqual(['trailer.mp4']);
  });

  it('folder không có video → NO_VIDEOS, folder không tồn tại → FOLDER_NOT_FOUND', async () => {
    const dir = await tempDir();
    await expect(scanSeries({ videoDir: dir, probe: fakeProbe() })).rejects.toMatchObject({ code: 'NO_VIDEOS' });
    await expect(scanSeries({ videoDir: path.join(dir, 'nope'), probe: fakeProbe() })).rejects.toMatchObject({ code: 'FOLDER_NOT_FOUND' });
  });
});

describe('realtime clips (JEM EP9 50 fps trong sequence 24)', () => {
  it('marks only big fps gaps as realtime', () => {
    expect(isRealtimeFps([50, 1], [24, 1])).toBe(true);
    expect(isRealtimeFps([60000, 1001], [30, 1])).toBe(true);
    expect(isRealtimeFps([24000, 1001], [24, 1])).toBe(false);
    expect(isRealtimeFps([25, 1], [24, 1])).toBe(false);
    // F20: 25 trong sequence 30 (Bound by the Blood Pendant) Interpret thì nhanh 20%: dựng thời gian thật
    expect(isRealtimeFps([25, 1], [30, 1])).toBe(true);
    expect(isRealtimeFps([30, 1], [24, 1])).toBe(true);
    expect(isRealtimeFps(null, [24, 1])).toBe(false);
    // Chiều ngược lại (SWH): tập 24/30fps trong sequence 60
    expect(isRealtimeFps([24, 1], [60, 1])).toBe(true);
    expect(isRealtimeFps([30, 1], [60, 1])).toBe(true);
  });

  it('warns fps-realtime instead of fps-differs (no Interpret)', () => {
    const ep = (file, fps) => ({ label: `E${file}`, file: `${file}.mp4`, srt: `${file}.srt`, fps, status: {} });
    const series = applyWarnings({ episodes: [ep(8, [24, 1]), ep(9, [50, 1]), ep(10, [24, 1]), ep(1, [24000, 1001])], srtFiles: [] });
    const by = Object.fromEntries(series.episodes.map((e) => [e.label, e]));
    expect(by.E9).toMatchObject({ realtime: true, warn: ['fps-realtime'] });
    expect(by.E1).toMatchObject({ realtime: false, warn: ['fps-differs'] });
    expect(by.E8).toMatchObject({ realtime: false, warn: [] });
  });
});
