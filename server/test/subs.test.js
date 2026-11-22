// F18: dịch sub — prompt, đọc JSON, lượt sửa, gộp lượt, cache theo tập, chép khi trùng ngôn ngữ gốc. Runner giả.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { writeEpisode } from '../src/services/analyze/episode-file.js';
import { createSubsService, planBatches } from '../src/services/subs/index.js';
import { buildPrompt, checkResult, parseJson } from '../src/services/subs/translate.js';
import { tempDir } from './helpers.js';

const FAKE = { ko: (t) => `한국어 ${t}`, ja: (t) => `日本語の${t}`, zh: (t) => `中文${t}` };
const linesOf = (prompt) => prompt.split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.replace(/^\d+\|/, ''));

// Runner giả: dịch theo FAKE, ghi lại prompt; broken = câu thứ mấy trả rỗng ở lượt đầu
function fakeRunner({ broken = null } = {}) {
  const prompts = [];
  return {
    prompts,
    async run({ prompt }) {
      prompts.push(prompt);
      const fix = prompt.startsWith('Some subtitle');
      const langs = [...prompt.matchAll(/"(ko|ja|zh)":/g)].map((m) => m[1]).filter((l, i, a) => a.indexOf(l) === i);
      let json;
      if (fix) {
        json = Object.fromEntries(langs.map((l) => [l, Object.fromEntries(prompt.split('\n').filter((x) => /^\d+\|/.test(x)).map((x) => { const [n, t] = x.split('|'); return [n, FAKE[l](t)]; }))]));
      } else {
        const lines = linesOf(prompt);
        json = Object.fromEntries(langs.map((l) => [l, lines.map((t, i) => (i === broken ? '' : FAKE[l](t)))]));
        json.glossary = { Ethan: { ko: '이선' } };
      }
      return { result: { ok: true, text: `\`\`\`json\n${JSON.stringify(json)}\n\`\`\``, usage: { input: 100, output: 50 }, costUsd: 0.01 } };
    },
  };
}

const settings = { get: async () => ({ subsClaude: { model: 'haiku', effort: 'low' }, claudeTimeoutMin: 5 }) };

async function seed(n = 3, perEp = 4) {
  const cacheDir = await tempDir();
  const labels = [];
  for (let k = 1; k <= n; k++) {
    const label = `E${k}`;
    labels.push(label);
    await writeEpisode(cacheDir, label, { cues: Array.from({ length: perEp }, (_, i) => ({ s: i * 2, e: i * 2 + 1.5, t: `Line ${k}.${i}, Ethan!` })) }, { step: 'cues', key: 'x' });
  }
  return { job: { cacheDir, show: 'GD', title: 'Mistaken for a Gold Digger' }, labels };
}

describe('prompt + kết quả', () => {
  it('prompt đánh số câu, nói đúng số câu và ngôn ngữ', () => {
    const p = buildPrompt({ title: 'GD', source: 'en', targets: ['ko', 'zh'], lines: ['Hi', 'Bye'], glossary: {} });
    expect(p).toContain('Exactly 2 output lines');
    expect(p).toContain('"ko":[2 strings]');
    expect(linesOf(p)).toEqual(['Hi', 'Bye']);
  });

  it('đọc JSON bọc code fence, báo câu thiếu/sai chữ viết, giữ câu ký hiệu', () => {
    const json = parseJson('```json\n{"ko":["안녕","Bye","..."]}\n```');
    const { out, bad } = checkResult(json, { lines: ['Hi', 'Bye', '...'], targets: ['ko'] });
    expect(out.ko[2]).toBe('...');
    expect(bad.ko.map((b) => b.i)).toEqual([1]);
    expect(() => parseJson('xin lỗi')).toThrow();
  });

  it('gộp tập theo bộ ngôn ngữ, không quá giới hạn câu mỗi lượt', () => {
    const lines = (n) => Array.from({ length: n }, () => 'x');
    const batches = planBatches([
      { label: 'E1', lines: lines(150), langs: ['ja', 'ko', 'zh'] },
      { label: 'E2', lines: lines(20), langs: ['ja', 'ko', 'zh'] },
      { label: 'E3', lines: lines(10), langs: ['zh'] },
    ]);
    // 3 ngôn ngữ → tối đa 160 câu/lượt: E1 (150) + E2 (20) phải tách lượt
    expect(batches.map((b) => b.parts.map((p) => p.label))).toEqual([['E1'], ['E2'], ['E3']]);
    expect(planBatches([{ label: 'E1', lines: lines(400), langs: ['zh'] }]).map((b) => b.n)).toEqual([200, 200]);
  });
});

describe('dịch theo job', () => {
  it('dịch mọi tập, một lượt cho mọi ngôn ngữ, cache lần sau không gọi Claude', async () => {
    const { job, labels } = await seed();
    const runner = fakeRunner();
    const subs = createSubsService({ settings, runner });
    const pct = [];
    const r = await subs.ensure(job, { langs: ['zh', 'ko'], labels, onPct: (p) => pct.push(p) });
    expect(r.calls).toBe(1);
    expect(runner.prompts[0]).toContain('Mistaken for a Gold Digger');
    expect(pct.at(-1)).toBe(1);
    const cues = await subs.cuesFor(job, 'zh', labels);
    expect(cues.E2[1]).toEqual([2, 3.5, '中文Line 2.1, Ethan!']);
    const meta = JSON.parse(await fs.readFile(path.join(job.cacheDir, 'subs/_meta.json'), 'utf8'));
    expect(meta).toMatchObject({ source: 'en', glossary: { Ethan: { ko: '이선' } } });

    const again = await subs.ensure(job, { langs: ['zh', 'ko'], labels });
    expect(again.calls).toBe(0);
    expect(runner.prompts).toHaveLength(1);
    // Thêm ngôn ngữ: chỉ dịch ngôn ngữ còn thiếu, glossary gửi kèm
    await subs.ensure(job, { langs: ['zh', 'ko', 'ja'], labels });
    expect(runner.prompts[1]).toContain('"ja":[12 strings]');
    expect(runner.prompts[1]).not.toContain('"zh":[');
    expect(runner.prompts[1]).toContain('이선');
  });

  it('trùng ngôn ngữ sub gốc thì bỏ qua (sub gốc có sẵn); SRT đổi thì dịch lại tập đó', async () => {
    const { job, labels } = await seed(2);
    const runner = fakeRunner();
    const subs = createSubsService({ settings, runner });
    expect(await subs.source(job, labels)).toBe('en');
    const r = await subs.ensure(job, { langs: ['en'], labels });
    expect(r.calls).toBe(0);
    expect(runner.prompts).toHaveLength(0);
    expect(await subs.cuesFor(job, 'en', labels)).toEqual({});
    await subs.ensure(job, { langs: ['ko'], labels });
    await writeEpisode(job.cacheDir, 'E2', { cues: [{ s: 0, e: 1, t: 'Changed line' }] }, { step: 'cues', key: 'y' });
    expect((await subs.status(job, { langs: ['ko'], labels })).ko.missing).toEqual(['E2']);
    await subs.ensure(job, { langs: ['ko'], labels });
    expect(linesOf(runner.prompts.at(-1))).toEqual(['Changed line']);
  });

  it('câu thiếu ở lượt đầu → một lượt sửa chỉ gửi câu đó', async () => {
    const { job, labels } = await seed(1);
    const runner = fakeRunner({ broken: 2 });
    const subs = createSubsService({ settings, runner });
    const r = await subs.ensure(job, { langs: ['ja'], labels });
    expect(r.calls).toBe(2);
    expect(runner.prompts[1]).toContain('3|Line 1.2, Ethan!');
    expect((await subs.cuesFor(job, 'ja', labels)).E1[2][2]).toBe('日本語のLine 1.2, Ethan!');
  });
});
