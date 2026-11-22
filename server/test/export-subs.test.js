// F18: Xuất kèm sub dịch — thiếu bản dịch thì chặn (SUBS_MISSING), dịch nốt rồi xuất ra <tên>_<LANG>.srt cùng mốc
// thời gian với SRT gốc; bước Dịch sub trong job; lỗi dịch không làm hỏng job.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createResults } from '../src/services/results/index.js';
import { createExporter } from '../src/services/export.js';
import { createSubsService } from '../src/services/subs/index.js';
import { createSubsStep, planLabels } from '../src/services/pipeline/subs-step.js';
import { hasErrors, hasHardErrors, initialState, planTasks } from '../src/services/pipeline/job-state.js';
import { writeEpisode } from '../src/services/analyze/episode-file.js';
import { parseSrt } from '../src/services/builder/srt.js';
import { tempDir } from './helpers.js';

// Runner giả dịch "X" → "中文X" / "한국어 X"
const runner = {
  calls: 0,
  async run({ prompt }) {
    this.calls++;
    const lines = prompt.split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.replace(/^\d+\|/, ''));
    const json = {};
    if (prompt.includes('"zh":[')) json.zh = lines.map((t) => `中文${t}`);
    if (prompt.includes('"ko":[')) json.ko = lines.map((t) => `한국어 ${t}`);
    return { result: { ok: true, text: JSON.stringify(json), usage: {} } };
  },
};

async function fixture(request = {}) {
  const root = await tempDir();
  const video = path.join(root, 'Video');
  const cacheDir = path.join(video, '.dramacut');
  await fs.mkdir(path.join(cacheDir, 'jobs', 'j1'), { recursive: true });
  await fs.writeFile(path.join(video, '8.srt'), '1\n00:00:10,000 --> 00:00:12,000\nI will save you.\n\n');
  await fs.writeFile(path.join(video, '9.srt'), '1\n00:00:01,000 --> 00:00:03,000\nNot here either.\n\n');
  await writeEpisode(cacheDir, 'E8', { cues: [{ s: 10, e: 12, t: 'I will save you.' }] }, { step: 'cues', key: 'a' });
  await writeEpisode(cacheDir, 'E9', { cues: [{ s: 1, e: 3, t: 'Not here either.' }] }, { step: 'cues', key: 'b' });
  const plan = {
    show: 'GD', fps: [24, 1], srcdir: video, sub: { max_chars: 32 },
    clips: { '8.mp4': { srt: path.join(video, '8.srt'), dur: 120, frames: 2880, label: 'E8' }, '9.mp4': { srt: path.join(video, '9.srt'), dur: 80, frames: 1920, label: 'E9' } },
    bodies: { B1: [['9.mp4', 0.5, 4.0]] },
    outputs: [{ name: 'GD_V7_E9-9', type: 'A', body: 'B1', hook: { segments: [['8.mp4', 9.0, 24.0]], desc: 'hook' } }],
  };
  await fs.writeFile(path.join(cacheDir, 'jobs', 'j1', 'plan.json'), JSON.stringify(plan));
  const job = { jobId: 'j1', cacheDir, seriesId: 'gd', batch: 'Batch03', show: 'GD', outDir: path.join(root, 'out', 'GD_Batch03'), request: { bodies: [{ name: 'B1', min: 1, max: 60, outputs: 1 }], formats: ['xml', 'srt'], subLangs: ['ko', 'zh'], ...request } };
  const queue = { get: () => ({ job, state: { status: 'done' } }) };
  const stored = { nextBatch: 4, nextV: 9 };
  const series = { get: async () => stored, update: async (_id, fn) => Object.assign(stored, await fn(stored)) };
  const settings = { get: async () => ({ outputRoot: path.join(root, 'out'), subMaxChars: { en: 32, ja: 16, ko: 18, zh: 16 } }) };
  const subs = createSubsService({ settings, runner });
  const events = [];
  const hub = { broadcast: (name, data) => events.push([name, data]) };
  return { job, plan, subs, events, exporter: createExporter({ results: createResults({ queue }), settings, series, subs, hub }) };
}

describe('xuất kèm sub dịch', () => {
  it('chưa dịch → check báo thiếu, xuất bị chặn; dịch nốt → xuất đủ _KR/_CN, mốc thời gian như SRT gốc', async () => {
    const { exporter, events } = await fixture();
    const check = await exporter.check('j1', {});
    expect(check.subLangs).toEqual({ langs: ['ko', 'zh'], missing: { ko: ['E8', 'E9'], zh: ['E8', 'E9'] }, total: 2, source: 'en' });
    await expect(exporter.run('j1', {})).rejects.toMatchObject({ status: 422, code: 'SUBS_MISSING' });

    const t = await exporter.translate('j1', {});
    expect(t).toMatchObject({ missing: {} });
    expect(events.at(-1)).toEqual(['subs-progress', { jobId: 'j1', pct: 1 }]);
    const res = await exporter.run('j1', {});
    expect(res.files).toContain('GD_V7_E9-9/GD_V7_E9-9_KR.srt');
    expect(res.files).toContain('GD_B1/GD_B1_CN.srt');
    const orig = parseSrt(await fs.readFile(path.join(res.dir, 'GD_V7_E9-9/GD_V7_E9-9.srt'), 'utf8'));
    const zh = parseSrt(await fs.readFile(path.join(res.dir, 'GD_V7_E9-9/GD_V7_E9-9_CN.srt'), 'utf8'));
    expect(zh.map(([s, e]) => [s, e])).toEqual(orig.map(([s, e]) => [s, e]));
    expect(zh[0][2]).toBe('中文I will save you.');
  });

  it('tập không có câu thoại không bị báo thiếu, không chặn Xuất', async () => {
    const { exporter, job } = await fixture();
    await writeEpisode(job.cacheDir, 'E9', { cues: [] }, { step: 'cues', key: 'c' });
    await exporter.translate('j1', {});
    expect((await exporter.check('j1', {})).subLangs.missing).toEqual({});
  });

  it('hộp Xuất đổi ngôn ngữ (bỏ hết) thì xuất như cũ; job cũ không có subLangs không đổi gì', async () => {
    const { exporter } = await fixture();
    const res = await exporter.run('j1', { subLangs: [] });
    expect(res.files.some((f) => /_(KR|CN)\.srt$/.test(f))).toBe(false);
    const old = await fixture({ subLangs: undefined });
    expect((await old.exporter.check('j1', {})).subLangs).toEqual({ langs: [], missing: {}, total: 0, source: 'en' });
    // Phim tiếng Anh chọn EN: là sub gốc, không ra file _EN.srt trùng
    const en = await fixture({ subLangs: ['en', 'ko'] });
    await en.exporter.translate('j1', {});
    const files = (await en.exporter.run('j1', {})).files;
    expect(files.some((f) => f.endsWith('_EN.srt'))).toBe(false);
    expect(files).toContain('GD_B1/GD_B1_KR.srt');
  });
});

describe('bước Dịch sub của job', () => {
  it('chỉ có khi job chọn ngôn ngữ; dịch các tập trong plan; lỗi dịch không phải lỗi cứng', async () => {
    const { job, plan, subs } = await fixture();
    expect(planLabels(plan)).toEqual(['E8', 'E9']);
    expect(planTasks([], { subs: true }).map((t) => t.step)).toEqual(['claude', 'subs']);
    const series = { episodes: [] };
    expect(initialState({ ...job, episodesToRead: [], episodesToView: [], request: { ...job.request, subLangs: [] } }, series).subs.status).toBe('na');
    const r = await createSubsStep({ subs }).run(job);
    expect(r.note).toMatch(/KO ZH · 2 câu/);
    expect((await createSubsStep({ subs }).run(job)).cached).toBe(true);
    const state = { tasks: [{ ep: null, step: 'claude' }, { ep: null, step: 'subs' }], claude: { status: 'done' }, subs: { status: 'error' }, episodes: [] };
    expect(hasErrors(state)).toBe(true);
    expect(hasHardErrors(state)).toBe(false);
  });
});
