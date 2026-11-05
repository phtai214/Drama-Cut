// F11 tab Creative + Thống kê: đọc Report.csv (builder và batch cũ làm tay), gom job + batch cũ không trùng,
// chỉ tiêu chỉ đếm creative đã giao (không tính chỉ xuất hook), tuần ISO, file hỏng chỉ mất batch đó.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCsv, readReport } from '../src/services/reports/csv-read.js';
import { buildStats, isoWeek, quotaProgress, weekStart } from '../src/services/reports/stats.js';
import { createReports } from '../src/services/reports/index.js';
import { readCutPlan } from '../src/services/reports/cutplan-read.js';
import { buildPlan } from '../src/services/builder/index.js';
import { tempDir } from './helpers.js';

const PLAN = JSON.parse(await fs.readFile(new URL('../../fixtures/plans/gd_batch03.json', import.meta.url), 'utf8'));
const LEGACY = 'Output,Type,Scenario,Body,Hook,Hook ep,Body eps,Body length,EDL length,Cliffhanger\n'
  + 'GD_V4_E3-7,A,"Pay Off E3 + Time + E3",B2,"Xé áo, ""help""",E3,"E3–E7 (E3, E4, E5, E6, E7)",6:46.10,6:58.00,E7@92 chìm\n'
  + 'GD_V5_E6-10,C,Hook AI + Time + E6,B2,AI,AI,"E6–E10 (E6, E7, E8, E9, E10)",6:40.00,6:50.00,E10@108\n';

describe('đọc Report.csv', () => {
  it('Report.csv của builder đọc lại đúng từng ô (BOM, CRLF, dấu phẩy và nháy trong ô)', () => {
    const csv = buildPlan(PLAN, { formats: [], readFile: () => '' }).files.find((f) => f.rel.endsWith('_Report.csv')).data;
    const rows = readReport(csv);
    expect(rows.map((r) => r.Output)).toEqual(PLAN.outputs.map((o) => o.name));
    expect(rows[0]).toMatchObject({ Type: 'A', Scenario: expect.stringMatching(/^Pay Off E8 \+ Time \+ E9$/), 'Body eps': expect.stringContaining('E9, E10, E11') });
    expect(rows[0]['Timeline length']).toMatch(/^\d+:\d\d\.\d\d$/);
  });
  it('batch cũ: LF, cột EDL length đọc như Timeline length, "" trong ô', () => {
    const rows = readReport(LEGACY);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ Hook: 'Xé áo, "help"', 'Timeline length': '6:58.00', Cliffhanger: 'E7@92 chìm' });
  });
  it('dấu nháy không đóng hoặc thiếu cột Output → lỗi', () => {
    expect(() => parseCsv('a,"b\n')).toThrow(/quote/);
    expect(() => readReport('Name,Type\nx,A\n')).toThrow(/Output/);
  });
});

describe('tuần + thống kê', () => {
  it('tuần ISO 8601', () => {
    expect(isoWeek('2026-11-05T10:00:00')).toBe('2026-W45');
    expect(isoWeek('2026-01-01T10:00:00')).toBe('2026-W01');
    expect(isoWeek('2027-01-01T10:00:00')).toBe('2026-W53');
    expect(isoWeek('2024-12-30T10:00:00')).toBe('2025-W01');
    expect(weekStart('2026-W45')).toBe('2026-11-02');
    expect(isoWeek('x')).toBeNull();
  });
  it('chỉ tiêu ghép theo seriesId hoặc tên (bỏ dấu); chỉ đếm đã giao, không chỉ hook', () => {
    const rows = [
      { seriesId: 'gd', title: 'Mistaken for a Gold Digger', type: 'A', delivered: true, hooksOnly: false, week: '2026-W45' },
      { seriesId: 'gd', title: 'Mistaken for a Gold Digger', type: 'C', delivered: true, hooksOnly: false, week: '2026-W44' },
      { seriesId: 'gd', title: 'Mistaken for a Gold Digger', type: 'B', delivered: false, hooksOnly: false, week: '2026-W45' },
      { seriesId: 'gd', title: 'Mistaken for a Gold Digger', type: 'A', delivered: true, hooksOnly: true, week: '2026-W45' },
    ];
    expect(quotaProgress([{ title: 'x', target: 4, seriesId: 'gd' }, { title: 'mistaken for a gold digger', target: 6 }], rows).map((q) => q.done)).toEqual([2, 2]);
    const s = buildStats(rows, { weeks: 3, now: new Date('2026-11-05T10:00:00') });
    expect(s.byFilm).toEqual([expect.objectContaining({ seriesId: 'gd', A: 1, C: 1, B: 0, total: 2 })]);
    expect(s.byWeek.map((w) => [w.week, w.total])).toEqual([['2026-W43', 0], ['2026-W44', 1], ['2026-W45', 1]]);
  });
});

// Phim GD: một job đã xuất vào claude_output/GD_Batch03, batch cũ EDL_Cuts/GD_Batch01, một job chỉ hook, một CSV hỏng
async function fixture() {
  const root = await tempDir();
  const video = path.join(root, 'GD', 'Video');
  const outRoot = path.join(root, 'claude_output');
  const cacheDir = path.join(video, '.dramacut');
  const legacy = path.join(video, 'EDL_Cuts', 'GD_Batch01', '_Docs');
  await fs.mkdir(legacy, { recursive: true });
  await fs.writeFile(path.join(legacy, 'GD_Report.csv'), `\uFEFF${LEGACY}`);
  await fs.mkdir(path.join(video, 'EDL_Cuts', '_archive_old_names', '_Docs'), { recursive: true });
  await fs.writeFile(path.join(video, 'EDL_Cuts', '_archive_old_names', '_Docs', 'GD_Report.csv'), LEGACY);
  // Batch tool đã xuất (thuộc job j1): không được đọc lần nữa như batch cũ
  await fs.mkdir(path.join(outRoot, 'GD_Batch03', '_Docs'), { recursive: true });
  await fs.writeFile(path.join(outRoot, 'GD_Batch03', '_Docs', 'GD_Report.csv'), LEGACY);
  await fs.mkdir(path.join(outRoot, 'GD_Batch02', '_Docs'), { recursive: true });
  await fs.writeFile(path.join(outRoot, 'GD_Batch02', '_Docs', 'GD_Report.csv'), 'Output,Type\n"broken,A\n');
  const jobs = {};
  const states = [];
  const addJob = async (jobId, { status = 'done', mode, exportsList, plan = PLAN, createdAt }) => {
    const dir = path.join(cacheDir, 'jobs', jobId);
    await fs.mkdir(dir, { recursive: true });
    if (plan) await fs.writeFile(path.join(dir, 'plan.json'), typeof plan === 'string' ? plan : JSON.stringify(plan));
    if (exportsList) await fs.writeFile(path.join(dir, 'exports.json'), JSON.stringify(exportsList));
    jobs[jobId] = { jobId, cacheDir, seriesId: 'gd', request: mode ? { mode } : {} };
    states.push({ jobId, status, title: 'Mistaken for a Gold Digger', show: 'GD', batch: jobId === 'j1' ? 'Batch03' : 'Hooks01', createdAt });
  };
  await addJob('j1', { exportsList: [{ dir: path.join(outRoot, 'GD_Batch03'), at: '2026-11-04T09:00:00.000Z', hooksOnly: false }], createdAt: '2026-11-03T06:00:00.000Z' });
  await addJob('j2', { mode: 'hooks', exportsList: [{ dir: path.join(outRoot, 'GD_Hooks01'), at: '2026-11-04T10:00:00.000Z', hooksOnly: false }], createdAt: '2026-11-04T06:00:00.000Z' });
  await addJob('j3', { status: 'review', createdAt: '2026-11-05T06:00:00.000Z' });
  await addJob('j4', { plan: '{bad', createdAt: '2026-11-05T07:00:00.000Z' });
  await addJob('j5', { status: 'running', createdAt: '2026-11-05T08:00:00.000Z' });
  const queue = { list: () => states, get: (id) => ({ job: jobs[id], state: states.find((s) => s.jobId === id) }) };
  const series = { list: async () => [{ id: 'gd', title: 'Mistaken for a Gold Digger', code: 'GD', videoDir: video, missing: false }] };
  const settings = { get: async () => ({ outputRoot: outRoot, quotas: [{ title: 'Mistaken for a Gold Digger', target: 6, seriesId: 'gd' }] }) };
  return { reports: createReports({ queue, series, settings, now: () => new Date('2026-11-05T12:00:00') }), outRoot, video };
}

describe('createReports', () => {
  it('gom job + batch cũ, không trùng batch đã thuộc job, bỏ _archive_old_names', async () => {
    const { reports, outRoot } = await fixture();
    const { rows, batches, quota, issues } = await reports.load();
    const byBatch = (b) => rows.filter((r) => r.batch === b);
    expect(byBatch('Batch03').map((r) => r.output)).toEqual(['GD_V7_E9-11', 'GD_V11_E8-11']);
    expect(byBatch('Batch03')[0]).toMatchObject({ source: 'job', jobId: 'j1', delivered: true, batchDir: path.join(outRoot, 'GD_Batch03'), week: '2026-W45' });
    expect(byBatch('Batch01').map((r) => r.output)).toEqual(['GD_V4_E3-7', 'GD_V5_E6-10']);
    expect(byBatch('Batch01')[0]).toMatchObject({ source: 'legacy', delivered: true, scenario: 'Pay Off E3 + Time + E3', timelineLen: '6:58.00' });
    expect(rows.filter((r) => r.jobId === 'j3').every((r) => !r.delivered)).toBe(true);
    expect(rows.filter((r) => r.jobId === 'j2').every((r) => r.hooksOnly)).toBe(true);
    expect(rows.some((r) => r.jobId === 'j5')).toBe(false);
    expect(batches.map((b) => b.key)).toContain('j1');
    // Batch03 (2) + Batch01 (2); j2 chỉ hook, j3 chưa xuất
    expect(quota).toEqual([expect.objectContaining({ seriesId: 'gd', done: 4, target: 6 })]);
    expect(issues.map((i) => i.code).sort()).toEqual(['csv-corrupt', 'plan-corrupt']);
  });

  it('F12: cùng Report.csv chép ở hai nơi chỉ đếm một lần; batch chỉ có CutPlan.md vẫn lên bảng', async () => {
    const { reports, outRoot, video } = await fixture();
    // Bản sao của GD_Batch01 trong claude_output (tên khác, cùng nội dung)
    await fs.mkdir(path.join(outRoot, 'GD_Batch01_copy', '_Docs'), { recursive: true });
    await fs.writeFile(path.join(outRoot, 'GD_Batch01_copy', '_Docs', 'GD_Report.csv'), LEGACY.replace(/\n/g, '\r\n'));
    // Batch làm tay chỉ có CutPlan.md (bản build_cuts.py)
    const cut = await fs.readFile(new URL('../../fixtures/expected/abc_b1_b2_single/_Docs/GD_CutPlan.md', import.meta.url), 'utf8');
    await fs.mkdir(path.join(video, 'EDL_Cuts', 'GD_Batch05', '_Docs'), { recursive: true });
    await fs.writeFile(path.join(video, 'EDL_Cuts', 'GD_Batch05', '_Docs', 'GD_CutPlan.md'), cut);
    // Bản thứ ba của Batch05 chỉ còn Report.csv (khác định dạng): vẫn là một batch
    const csv5 = await fs.readFile(new URL('../../fixtures/expected/abc_b1_b2_single/_Docs/GD_Report.csv', import.meta.url), 'utf8');
    await fs.mkdir(path.join(outRoot, 'GD_Batch05', '_Docs'), { recursive: true });
    await fs.writeFile(path.join(outRoot, 'GD_Batch05', '_Docs', 'GD_Report.csv'), csv5);
    const { rows } = await reports.load();
    expect(rows.filter((r) => r.output === 'GD_V4_E3-7')).toHaveLength(1);
    const b5 = rows.filter((r) => r.batch === 'Batch05');
    expect(b5.length).toBe(4);
    expect(b5.every((r) => r.source === 'legacy' && r.fromCutPlan)).toBe(true);
  });
});

describe('đọc CutPlan.md (batch không có Report.csv)', () => {
  it('ra đúng các cột như Report.csv build_cuts.py ghi cho cùng batch', async () => {
    for (const name of ['abc_b1_b2_single', 'gd_batch03', 'legacy_batch01']) {
      const dir = new URL(`../../fixtures/expected/${name}/_Docs/`, import.meta.url);
      const files = await fs.readdir(dir);
      const md = await fs.readFile(new URL(files.find((f) => f.endsWith('_CutPlan.md')), dir), 'utf8');
      const csv = await fs.readFile(new URL(files.find((f) => f.endsWith('_Report.csv')), dir), 'utf8');
      const cols = ['Output', 'Type', 'Scenario', 'Body', 'Hook', 'Hook ep', 'Body eps', 'Body length', 'Timeline length', 'Cliffhanger'];
      const pick = (r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? r['EDL length'] ?? '']).map(([c, v]) => [c, c === 'Timeline length' ? (r[c] ?? r['EDL length']) : v]));
      expect(readCutPlan(md).map(pick), name).toEqual(readReport(csv).map(pick));
    }
  });

  it('CutPlan chỉ-hook đọc ra đúng như Report.csv của cùng plan', async () => {
    const { hooksOnlyPlan } = await import('../src/services/export-hooks.js');
    const plan = JSON.parse(await fs.readFile(new URL('../../fixtures/plans/abc_b1_b2_single.json', import.meta.url), 'utf8'));
    const files = buildPlan(hooksOnlyPlan(plan), { formats: [], readFile: () => '' }).files;
    const md = String(files.find((f) => f.rel.endsWith('_CutPlan.md')).data);
    const csv = String(files.find((f) => f.rel.endsWith('_Report.csv')).data);
    const rows = readReport(csv);
    expect(rows.length).toBeGreaterThan(0);
    expect(readCutPlan(md)).toEqual(rows.map((r) => ({ ...r })));
  });
});

