// Tab Creative (F11): gom mọi creative của mọi phim thành một bảng như sheet lead.
// - Job trong tool (done/review): dựng lại Report.csv từ plan.json bằng chính builder (cùng chữ với file đã giao),
//   ngày = lần xuất batch đầy đủ gần nhất (exports.json), chưa xuất thì ngày tạo job và "chưa giao".
// - Batch cũ làm tay: <videoDir>/EDL_Cuts/*/_Docs/*_Report.csv và <outputRoot>/<MÃ>_*/_Docs/*_Report.csv
//   (không có Report.csv thì đọc *_CutPlan.md), bỏ thư mục đã thuộc một job, bỏ batch trùng nội dung.
//   File hỏng chỉ mất batch đó (mục `issues`), không mất cả bảng.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson } from '../../store.js';
import { buildPlan } from '../builder/index.js';
import { planFile, planRev } from '../results/index.js';
import { exportsFile } from '../export.js';
import { readReport } from './csv-read.js';
import { readCutPlan } from './cutplan-read.js';
import { buildStats, isoWeek, quotaProgress } from './stats.js';

const DONE = ['done', 'review'];
const ARCHIVE = '_archive_old_names';

const listDirs = async (dir) => (await fs.readdir(dir, { withFileTypes: true }).catch(() => []))
  .filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== ARCHIVE).map((d) => path.join(dir, d.name));

// Report.csv của batch; batch làm tay không có thì dùng CutPlan.md (nợ F11)
async function reportFileIn(batchDir) {
  const docs = path.join(batchDir, '_Docs');
  const names = await fs.readdir(docs).catch(() => []);
  const csv = names.find((f) => /_Report\.csv$/i.test(f));
  if (csv) return { file: path.join(docs, csv), kind: 'csv' };
  const md = names.find((f) => /_CutPlan\.md$/i.test(f));
  return md ? { file: path.join(docs, md), kind: 'cutplan' } : null;
}

const batchOf = (dir) => /_(Batch\d+|Hooks\d+)$/i.exec(path.basename(dir))?.[1] ?? path.basename(dir);

// Một dòng bảng từ một dòng Report.csv + thông tin batch
function toRow(r, base, i) {
  return {
    id: `${base.key}#${i}`,
    ...base.meta,
    output: r.Output,
    type: r.Type ?? '',
    scenario: r.Scenario ?? '',
    body: r.Body ?? '',
    hook: r.Hook ?? '',
    hookEp: r['Hook ep'] ?? '',
    bodyEps: r['Body eps'] ?? '',
    bodyLen: r['Body length'] ?? '',
    timelineLen: r['Timeline length'] ?? '',
    cliff: r.Cliffhanger ?? '',
  };
}

export function createReports({ queue, series, settings, now = () => new Date() }) {
  // Dựng lại Report.csv của job theo rev plan (vài ms mỗi plan, nhưng sidebar gọi thường xuyên)
  const built = new Map();

  function reportFromPlan(jobId, plan) {
    const rev = planRev(plan);
    const hit = built.get(jobId);
    if (hit?.rev === rev) return hit.rows;
    // Report.csv không phụ thuộc câu sub: bỏ đọc SRT (nhanh, SRT bị dời cũng không mất dòng)
    const csv = buildPlan(plan, { formats: [], readFile: () => '' }).files.find((f) => f.rel.endsWith('_Report.csv'));
    const rows = csv ? readReport(csv.data) : [];
    built.set(jobId, { rev, rows });
    return rows;
  }

  async function jobRows(state, issues, covered) {
    const { job } = queue.get(state.jobId);
    const { data: plan, corrupt } = await readJson(planFile(job)).catch(() => ({ data: null, corrupt: true }));
    if (!plan) {
      if (corrupt) issues.push({ code: 'plan-corrupt', jobId: job.jobId, batch: state.batch, title: state.title });
      return [];
    }
    const { data: list } = await readJson(exportsFile(job)).catch(() => ({ data: null }));
    const exportsList = Array.isArray(list) ? list : [];
    // Mục exports.json thiếu dir (file sửa tay) bỏ qua, không làm hỏng cả bảng
    exportsList.filter((e) => typeof e?.dir === 'string' && e.dir).forEach((e) => covered.add(path.resolve(e.dir)));
    const hooksOnly = job.request?.mode === 'hooks';
    // Xuất từng phần không phải lần giao batch: không tính ngày giao
    const full = exportsList.filter((e) => typeof e?.dir === 'string' && !e.parts && (!e.hooksOnly || hooksOnly)).at(-1);
    const date = full?.at ?? state.createdAt ?? new Date(0).toISOString();
    let rows;
    try {
      rows = reportFromPlan(job.jobId, plan);
    } catch {
      issues.push({ code: 'plan-build', jobId: job.jobId, batch: state.batch, title: state.title });
      return [];
    }
    const meta = {
      seriesId: job.seriesId, title: state.title, show: state.show, batch: state.batch, source: 'job', jobId: job.jobId,
      status: state.status, delivered: Boolean(full), hooksOnly, batchDir: full?.dir ?? null, date, week: isoWeek(date),
    };
    return rows.map((r, i) => toRow(r, { key: job.jobId, meta }, i));
  }

  // seen: chữ ký batch đã đọc (tên output + độ dài timeline của mọi dòng) — cùng một batch chép ở cả EDL_Cuts và
  // claude_output chỉ đếm một lần, kể cả khi một nơi có Report.csv, nơi kia chỉ còn CutPlan.md
  async function legacyRows(batchDir, s, issues, seen) {
    const found = await reportFileIn(batchDir);
    if (!found) return [];
    const csv = found.file;
    try {
      const [text, st] = await Promise.all([fs.readFile(csv, 'utf8'), fs.stat(csv)]);
      const records = found.kind === 'csv' ? readReport(text) : readCutPlan(text);
      const timeline = (r) => r['Timeline length'] ?? r['EDL length'] ?? '';
      const hash = crypto.createHash('sha1').update([s.id, ...records.map((r) => `${r.Output}|${timeline(r)}`)].join('\0')).digest('hex');
      if (records.length && seen.has(hash)) return [];
      seen.add(hash);
      const date = st.mtime.toISOString();
      const meta = {
        seriesId: s.id, title: s.title, show: s.code, batch: batchOf(batchDir), source: 'legacy', jobId: null,
        status: 'done', delivered: true, hooksOnly: /_Hooks\d+$/i.test(batchDir), batchDir, date, week: isoWeek(date),
      };
      return records.map((r, i) => toRow(r, { key: batchDir, meta: { ...meta, fromCutPlan: found.kind === 'cutplan' } }, i));
    } catch {
      issues.push({ code: 'csv-corrupt', batch: batchOf(batchDir), title: s.title, file: csv });
      return [];
    }
  }

  async function load() {
    const { quotas, outputRoot } = await settings.get();
    const issues = [];
    const covered = new Set();
    const seen = new Set();
    const rows = [];
    // Mỗi job / phim lỗi riêng thành một mục `issues`: một file lạ không làm mất cả bảng
    for (const state of queue.list().filter((s) => DONE.includes(s.status))) {
      try {
        rows.push(...(await jobRows(state, issues, covered)));
      } catch {
        issues.push({ code: 'plan-build', jobId: state.jobId, batch: state.batch, title: state.title });
      }
    }

    const known = (await series.list()).filter((s) => s.id && s.code && s.videoDir && !s.missing);
    const rootDirs = outputRoot ? await listDirs(outputRoot) : [];
    for (const s of known) {
      const candidates = [
        ...(await listDirs(path.join(s.videoDir, 'EDL_Cuts'))),
        ...rootDirs.filter((d) => path.basename(d).toUpperCase().startsWith(`${s.code.toUpperCase()}_`)),
      ];
      for (const dir of [...new Set(candidates.map((d) => path.resolve(d)))]) {
        if (covered.has(dir)) continue;
        covered.add(dir);
        rows.push(...(await legacyRows(dir, s, issues, seen)));
      }
    }
    rows.sort((a, b) => b.date.localeCompare(a.date) || a.output.localeCompare(b.output, undefined, { numeric: true }));
    const batches = [...new Map(rows.map((r) => [r.jobId ?? r.batchDir, {
      key: r.jobId ?? r.batchDir, seriesId: r.seriesId, title: r.title, show: r.show, batch: r.batch, source: r.source,
      jobId: r.jobId, delivered: r.delivered, hooksOnly: r.hooksOnly, batchDir: r.batchDir, date: r.date,
    }])).values()];
    return { rows, batches, quota: quotaProgress(quotas, rows), stats: buildStats(rows, { now: now() }), issues };
  }

  return { load };
}
