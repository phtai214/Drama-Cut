// Dịch sub cho các tập của một job (F18). Tối ưu:
// - Dịch theo tập, cache theo phim (subs/cache.js): batch/job sau của cùng phim không gọi Claude lại.
// - Chỉ dịch tập được truyền vào (tập thật dùng trong plan) và ngôn ngữ còn thiếu.
// - Gộp nhiều tập một lượt (≤ BATCH_UNITS câu×ngôn ngữ), mọi ngôn ngữ trong một lượt; lượt đầu chạy riêng để có
//   bảng tên riêng, các lượt sau chạy CONCURRENCY song song.
// - Ngôn ngữ đích trùng ngôn ngữ sub gốc thì bỏ qua: sub gốc đã có sẵn (<tên>.srt).
// - Runner chạy ngoài repo (cwd tạm): không nạp CLAUDE.md + skill của dự án vào mỗi lượt dịch.
import os from 'node:os';
import { episodeFile } from '../analyze/episode-file.js';
import { createClaudeRunner } from '../claude-runner.js';
import { createQueue, readJson } from '../../store.js';
import { cuesKey, readEpisodeSubs, readMeta, writeEpisodeSubs, writeMeta } from './cache.js';
import { DEFAULT_SUBS_CLAUDE, detectLang, normalizeSubsClaude, sortLangs } from './langs.js';
import { translateBatch } from './translate.js';

export const BATCH_UNITS = 480;
export const BATCH_LINES = 200;
export const CONCURRENCY = 2;
const SYSTEM = 'You are a professional subtitle translator for short dramas. Follow the output format exactly and reply with JSON only.';

// Nhóm việc theo bộ ngôn ngữ còn thiếu; mỗi lượt ≤ BATCH_UNITS câu×ngôn ngữ và ≤ BATCH_LINES câu. Tập dài hơn
// giới hạn thì tách theo câu (part = [from, to)).
export function planBatches(work) {
  const groups = new Map();
  for (const w of work) {
    const k = w.langs.join(',');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(w);
  }
  const batches = [];
  for (const list of groups.values()) {
    const langs = list[0].langs;
    const cap = Math.max(20, Math.min(BATCH_LINES, Math.floor(BATCH_UNITS / langs.length)));
    let cur = { langs, parts: [], n: 0 };
    for (const w of list) {
      for (let from = 0; from < w.lines.length; from += cap) {
        const to = Math.min(w.lines.length, from + cap);
        if (cur.n && cur.n + (to - from) > cap) {
          batches.push(cur);
          cur = { langs, parts: [], n: 0 };
        }
        cur.parts.push({ label: w.label, from, to });
        cur.n += to - from;
      }
    }
    if (cur.n) batches.push(cur);
  }
  return batches;
}

async function mapLimit(items, limit, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export function createSubsService({ settings, runner = createClaudeRunner({ cwd: os.tmpdir() }) }) {
  // Một phim dịch lần lượt (hai job cùng phim không gọi Claude trùng câu)
  const locks = new Map();
  const lock = (cacheDir, task) => {
    if (!locks.has(cacheDir)) locks.set(cacheDir, createQueue());
    return locks.get(cacheDir)(task);
  };

  async function load(cacheDir, labels) {
    const eps = [];
    for (const label of labels) {
      // Đọc thẳng cues như Studio (không qua schema cả file): trường khác của tập lệch schema không làm mất bản dịch
      const { data } = await readJson(episodeFile(cacheDir, label)).catch(() => ({ data: null }));
      const cues = Array.isArray(data?.cues) ? data.cues.filter((c) => c && typeof c.t === 'string' && Number.isFinite(c.s) && Number.isFinite(c.e)) : [];
      if (!cues.length) continue;
      const key = cuesKey(cues);
      eps.push({ label, cues, key, subs: await readEpisodeSubs(cacheDir, label, key) });
    }
    return eps;
  }

  // { lang: { done, missing: [nhãn] } } — tập không có câu thoại tính là xong
  async function status(job, { langs, labels }) {
    const eps = await load(job.cacheDir, labels);
    return Object.fromEntries(sortLangs(langs).map((l) => {
      const missing = eps.filter((e) => !e.subs.langs[l]).map((e) => e.label);
      return [l, { done: labels.length - missing.length, missing }];
    }));
  }

  // → { cues: số câu đã dịch mới, cached: số tập dùng lại, calls, usage }
  // claude: model + effort của job (Wizard); không có thì mặc định ở Cài đặt
  const ensure = (job, { langs, labels, claude = null, signal, onPct = () => {} }) => lock(job.cacheDir, async () => {
    const s = await settings.get();
    const cfg = normalizeSubsClaude(claude ?? s.subsClaude ?? DEFAULT_SUBS_CLAUDE);
    const { claudeTimeoutMin } = s;
    const eps = await load(job.cacheDir, labels);
    const meta = await readMeta(job.cacheDir);
    const source = meta.source ?? detectLang(eps.flatMap((e) => e.cues.map((c) => c.t)));
    // Ngôn ngữ của sub gốc: đã có sẵn (<tên>.srt), không dịch, không ghi thêm file trùng
    langs = langs.filter((l) => l !== source);
    const byLabel = new Map(eps.map((e) => [e.label, e]));
    const save = createQueue();
    const persist = (e) => save(() => writeEpisodeSubs(job.cacheDir, e.label, { key: e.key, source, langs: e.subs.langs }));

    const work = eps.map((e) => ({ label: e.label, lines: e.cues.map((c) => c.t), langs: sortLangs(langs.filter((l) => !e.subs.langs[l])) }))
      .filter((w) => w.langs.length);
    const total = work.reduce((s, w) => s + w.lines.length * w.langs.length, 0);
    const result = { cues: 0, cached: eps.length - work.length, calls: 0, usage: { input: 0, output: 0, cacheRead: 0, costUsd: 0 } };
    if (!total) {
      onPct(1);
      if (!meta.source) await writeMeta(job.cacheDir, { ...meta, source });
      return result;
    }

    let glossary = meta.glossary;
    let doneUnits = 0;
    const partial = new Map(); // nhãn → { lang: mảng câu đang ghép từ nhiều phần }
    const run = (prompt) => runner.run({ prompt, cacheDir: job.cacheDir, maxTurns: 2, model: cfg.model, effort: cfg.effort, systemPrompt: SYSTEM, lean: true, timeoutMs: (claudeTimeoutMin ?? 20) * 60_000, signal });

    async function runBatch(b) {
      const lines = b.parts.flatMap((p) => byLabel.get(p.label).cues.slice(p.from, p.to).map((c) => c.t));
      const r = await translateBatch({ run, title: job.title ?? job.show, source, targets: b.langs, lines, glossary });
      glossary = { ...glossary, ...r.glossary };
      result.calls += r.usage.length;
      for (const u of r.usage) for (const k of Object.keys(result.usage)) result.usage[k] += u[k];
      let at = 0;
      for (const p of b.parts) {
        const e = byLabel.get(p.label);
        const acc = partial.get(p.label) ?? {};
        for (const l of b.langs) {
          acc[l] ??= new Array(e.cues.length);
          r.out[l].slice(at, at + p.to - p.from).forEach((t, i) => { acc[l][p.from + i] = t; });
        }
        partial.set(p.label, acc);
        at += p.to - p.from;
        // Đủ mọi câu của ngôn ngữ nào thì ghi cache ngay (dừng giữa chừng vẫn giữ phần đã xong)
        let changed = false;
        for (const l of b.langs) {
          if (acc[l].every((t) => t !== undefined) && !e.subs.langs[l]) {
            e.subs.langs[l] = acc[l];
            changed = true;
          }
        }
        if (changed) await persist(e);
      }
      result.cues += lines.length;
      doneUnits += lines.length * b.langs.length;
      onPct(doneUnits / total);
      await save(() => writeMeta(job.cacheDir, { source, glossary }));
    }

    const [first, ...rest] = planBatches(work);
    await runBatch(first);
    await mapLimit(rest, CONCURRENCY, runBatch);
    return result;
  });

  // Ngôn ngữ sub gốc của phim: đã ghi ở lần dịch trước, không thì nhận từ câu thoại các tập (không gọi Claude)
  async function source(job, labels) {
    const meta = await readMeta(job.cacheDir);
    if (meta.source) return meta.source;
    const eps = await load(job.cacheDir, labels);
    return eps.length ? detectLang(eps.flatMap((e) => e.cues.map((c) => c.t))) : null;
  }

  // Sub dịch của các tập cho builder: { nhãn: [[s, e, text]] }; tập chưa dịch thì không có, tập không thoại = []
  async function cuesFor(job, lang, labels) {
    const loaded = new Map((await load(job.cacheDir, labels)).map((e) => [e.label, e]));
    const out = {};
    for (const label of labels) {
      const e = loaded.get(label);
      // Tập không có câu thoại: không có gì để dịch, coi như đã đủ (không chặn Xuất)
      if (!e) out[label] = [];
      else if (e.subs.langs[lang]) out[label] = e.cues.map((c, i) => [c.s, c.e, e.subs.langs[lang][i]]);
    }
    return out;
  }

  return { status, ensure, cuesFor, source };
}
