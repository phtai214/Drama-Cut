// F14: digest gọn cho Claude, gộp summaries.json, đọc token của lần chạy
import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { digestText, episodeBlock, mergeSummaries, summariesFile } from '../src/services/jobs/digest.js';
import { readEpisode, writeEpisode } from '../src/services/analyze/episode-file.js';
import { usageOf } from '../src/services/claude-stream.js';

const EP = {
  label: 'E3', file: 'EP3.mp4', dur: 141.958, fps: [24, 1], frames: 3407, srtFile: '/v/EP3.srt',
  edges: { headIn: 0.2, tailOut: 130.84, freeze: [{ s: 130.84, e: 141.9 }], black: [], silence: [] },
  scenes: [3.042, 62.81, 62.83, 62.84, 70.3],
  cues: [{ s: 8, e: 9.1, t: 'Recognize this?' }, { s: 9.14, e: 9.94, t: 'I do.\nYes.' }],
  sheets: ['sheets/E3_1.jpg'], hookSheets: { files: ['sheets/E3_h_1.jpg'] },
};
const JOB = {
  jobId: 'j1', show: 'JEM', batch: 'Batch02', nextV: 7, seqFps: [24, 1], outDir: '/out/JEM_Batch02',
  hookScan: { episodes: ['E3'] }, episodesToRead: ['E3', 'E4'],
  request: { mode: 'full', count: 6, ratio: { A: 2, B: 2, C: 2 }, bodies: [{ name: 'B1', min: 180, max: 230, outputs: 3 }], bodyRange: ['E1', 'E9'], hookRange: ['E15', 'E26'], aiHookLen: 10, intensityMax: 'hot', timer: true, sub: { maxChars: 32 } },
};

describe('digest cho Claude', () => {
  it('một tập: đủ thông tin cho plan.clips, shot làm tròn + bỏ trùng, câu thoại một dòng', () => {
    const b = episodeBlock(EP, { realtime: true });
    expect(b).toContain('## E3 · file=EP3.mp4 · 141.96s · 24fps · frames=3407 · realtime · headIn=0.20 tailOut=130.84');
    expect(b).toContain('srt=/v/EP3.srt');
    expect(b).toContain('shots: 3.04 62.81 70.30');
    expect(b).toContain('freeze: 130.8–141.9');
    expect(b).toContain('sheets: sheets/E3_1.jpg sheets/E3_h_1.jpg');
    expect(b).toContain('9.14–9.94 I do. / Yes.');
    expect(b).toContain('summary: CHƯA CÓ');
  });

  it('đầu digest: request, hookScan, tập cần tóm tắt', () => {
    const t = digestText(JOB, [EP, { ...EP, label: 'E4', summary: 'Đã có.' }]);
    expect(t).toContain('count=6 · A:B:C=2:2:2 · bodies: B1 180–230s (3 video)');
    // Body theo loại hook: loại + khoảng tập (hoặc tập tự chọn)
    const typed = { ...JOB, request: { ...JOB.request, bodies: [{ name: 'B1', type: 'A', range: ['E1', 'E5'], min: 225, max: 255, outputs: 2 }, { name: 'B2', type: 'C', range: null, min: 360, max: 400, outputs: 2 }] } };
    expect(digestText(typed, [EP])).toContain('bodies: B1 [A] E1–E5 225–255s (2 video), B2 [C] tập tự chọn 360–400s (2 video)');
    expect(t).toContain('bodyRange=E1–E9 · hookRange=E15–E26');
    expect(t).toContain('nextV=7');
    expect(t).toContain('hookScan (xem sheet chọn hook): E3');
    expect(t).toContain('cần tóm tắt (summaries.json): E3\n');
    expect(t).toContain('summary: Đã có.');
  });

  it('gộp summaries.json vào episodes/*.json: chỉ tập của job, bỏ chuỗi rỗng', async () => {
    const cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dc-digest-'));
    const dir = path.join(cacheDir, 'jobs', 'j1');
    await fs.mkdir(dir, { recursive: true });
    await writeEpisode(cacheDir, 'E3', { file: 'EP3.mp4', cues: [] });
    await fs.writeFile(summariesFile(dir), JSON.stringify({ E3: ' Jared gửi hoa lily. ', E4: '', E99: 'không thuộc job' }));
    const n = await mergeSummaries({ ...JOB, cacheDir }, dir);
    expect(n).toBe(1);
    expect((await readEpisode(cacheDir, 'E3')).summary).toBe('Jared gửi hoa lily.');
    expect(await readEpisode(cacheDir, 'E99')).toBeNull();
    // Không có summaries.json: không làm gì
    await fs.rm(summariesFile(dir));
    expect(await mergeSummaries({ ...JOB, cacheDir }, dir)).toBe(0);
  });
});

describe('token của lần chạy', () => {
  it('cộng modelUsage mọi model', () => {
    const u = usageOf({ modelUsage: { 'claude-sonnet-5-5': { inputTokens: 10, outputTokens: 100, cacheReadInputTokens: 1000, cacheCreationInputTokens: 50 }, 'claude-haiku-5-5': { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4 } } });
    expect(u).toEqual({ models: ['claude-sonnet-5-5', 'claude-haiku-5-5'], input: 11, output: 102, cacheRead: 1003, cacheWrite: 54 });
  });
  it('không có modelUsage thì đọc usage', () => {
    expect(usageOf({ usage: { input_tokens: 5, output_tokens: 6, cache_read_input_tokens: 7, cache_creation_input_tokens: 8 } })).toEqual({ models: [], input: 5, output: 6, cacheRead: 7, cacheWrite: 8 });
  });
});
