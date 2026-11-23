// Studio sửa được cho e2e (F09): mỗi test một thư mục tạm có plan Gold Digger Batch03 thật + số đo tập (điểm đổi shot
// đo thật bằng scene detect của tool trên video gốc: fixtures/gd/studio/scenes.json; câu thoại từ SRT thật).
// Route /api/results/** chạy đúng service của server (createResults, createPlanEdit, createExporter) nên lưu plan,
// validator, dựng lại timeline, xuất đều là code thật; chỉ QA ảnh frame là giả (không cần ffmpeg).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createResults } from '../../server/src/services/results/index.js';
import { createPlanEdit } from '../../server/src/services/results/plan-edit.js';
import { createExporter } from '../../server/src/services/export.js';
import { createQa } from '../../server/src/services/qa.js';
import { parseSrt } from '../../server/src/services/builder/srt.js';
import { createSubsService } from '../../server/src/services/subs/index.js';
import { JOB_ID, mockStudio } from './studio-fixtures.js';

// F18: runner Claude giả cho dịch sub (đủ chữ viết đúng từng ngôn ngữ để qua bước kiểm)
const FAKE_SUB = { ja: (t) => `これは${t}`, ko: (t) => `번역 ${t}`, zh: (t) => `中文${t}`, en: (t) => t };
const fakeSubsRunner = {
  async run({ prompt }) {
    const lines = prompt.split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.replace(/^\d+\|/, ''));
    const langs = [...prompt.matchAll(/"(ja|ko|zh|en)":\[/g)].map((m) => m[1]);
    return { result: { ok: true, text: JSON.stringify(Object.fromEntries(langs.map((l) => [l, lines.map(FAKE_SUB[l])]))), usage: {} } };
  },
};

const STUDIO = 'fixtures/gd/studio';
const SCENES = JSON.parse(fs.readFileSync(`${STUDIO}/scenes.json`, 'utf8'));
// Beats như Claude ghi cho Batch03 (payoff/hook để đổi hook loại A)
const BEATS = {
  E8: [{ t: 9.09, end: 24.74, kind: 'payoff', score: 9, desc: 'Alexander nhảy xuống hồ cứu Sophia' }, { t: 88.4, end: 108.2, kind: 'hook', score: 7, desc: 'Victoria tát Sophia trước mặt khách' }],
  E9: [{ t: 20, end: 61, kind: 'payoff', score: 8, desc: 'Marcus kéo Sophia khỏi hồ bơi, hô hấp cho cô' }],
};

// subLangs (F18): job có chọn sub dịch; pretranslate = các tập đã dịch sẵn (tập còn lại hiện "thiếu" ở hộp Xuất)
export async function createEditableStudio({ subLangs = null, pretranslate = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dramacut-studio-edit-'));
  const cacheDir = path.join(root, '.dramacut');
  const outRoot = path.join(root, 'claude_output');
  const plan = JSON.parse(fs.readFileSync('fixtures/plans/gd_batch03.json', 'utf8'));
  fs.mkdirSync(path.join(cacheDir, 'jobs', JOB_ID), { recursive: true });
  fs.mkdirSync(path.join(cacheDir, 'episodes'));
  fs.writeFileSync(path.join(cacheDir, 'jobs', JOB_ID, 'plan.json'), JSON.stringify(plan));
  for (const [file, c] of Object.entries(plan.clips)) {
    const sheets = fs.readdirSync(`${STUDIO}/sheets`).filter((f) => f.startsWith(`${c.label}_`)).sort().map((f) => `sheets/${f}`);
    const cues = parseSrt(fs.readFileSync(c.srt, 'utf8')).map(([s, e, t]) => ({ s, e, t }));
    fs.writeFileSync(path.join(cacheDir, 'episodes', `${c.label}.json`), JSON.stringify({
      label: c.label, file, dur: c.dur, frames: c.frames, fps: [24, 1], scenes: SCENES[c.label] ?? [], cues, sheets, beats: BEATS[c.label] ?? [], summary: '', edges: { headIn: 0, freeze: [] },
    }));
  }
  const job = {
    jobId: JOB_ID, cacheDir, seriesId: 'gd', batch: 'Batch03', outDir: path.join(outRoot, 'GD_Batch03'),
    episodesToView: ['E8', 'E9', 'E10', 'E11'], hookScan: { episodes: ['E8', 'E9', 'E10', 'E11'] },
    request: { mode: 'full', bodyRange: ['E8', 'E11'], hookRange: ['E20', 'E25'], formats: ['xml', 'srt'], bodies: [{ name: 'B1', min: 180, max: 375, outputs: 1 }, { name: 'B2', min: 180, max: 600, outputs: 1 }], ...(subLangs ? { subLangs } : {}) },
  };
  const queue = { get: () => ({ job, state: { status: 'done', title: 'Mistaken for a Gold Digger', batch: 'Batch03' } }) };
  const store = { nextBatch: 4, nextV: 11, nextHooks: 1, episodes: Object.entries(plan.clips).map(([file, c]) => ({ label: c.label, file })) };
  const series = { get: async () => store, update: async (_id, fn) => Object.assign(store, await fn(store)) };
  const settings = { get: async () => ({ outputRoot: outRoot, exportFormats: ['xml', 'srt'] }) };
  const results = createResults({ queue });
  const subs = createSubsService({ settings, runner: fakeSubsRunner });
  if (subLangs && pretranslate.length) await subs.ensure(job, { langs: subLangs, labels: pretranslate });
  const qa = createQa({ results, frames: { get: async (_c, _l, _f, f) => f }, luma: async () => 120 });
  return {
    root, outRoot, cacheDir, job, results,
    planEdit: createPlanEdit({ results, series }),
    exporter: createExporter({ results, settings, series, subs }),
    qa,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

// Như mockStudio (sheet, sóng âm, frame, mp4) nhưng GET/PUT/xuất đi qua service thật
export async function mockEditableStudio(page, opts = {}) {
  const s = await createEditableStudio(opts);
  await mockStudio(page);
  const saves = [];
  await page.route('**/api/results/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const parts = url.pathname.split('/').slice(3).map(decodeURIComponent);
    const send = async (fn) => {
      try {
        route.fulfill({ json: await fn() });
      } catch (err) {
        route.fulfill({ status: err.status ?? 500, json: { error: err.message, code: err.code ?? 'INTERNAL', ...err.extra } });
      }
    };
    if (parts.length === 1) return send(async () => s.results.load(JOB_ID));
    if (parts[1] === 'plan' && parts[2] === 'restore') return send(async () => s.planEdit.restore(JOB_ID, req.postDataJSON()));
    if (parts[1] === 'plan') {
      saves.push(req.postDataJSON());
      return send(async () => s.planEdit.save(JOB_ID, req.postDataJSON()));
    }
    if (parts[1] === 'qa') return send(() => s.qa.check(JOB_ID, parts[2]).catch(() => ({ name: parts[2], points: [] })));
    if (parts[1] === 'export' && parts[2] === 'check') return send(() => s.exporter.check(JOB_ID, req.postDataJSON()));
    if (parts[1] === 'export' && parts[2] === 'reveal') return send(async () => ({ ok: true }));
    if (parts[1] === 'export' && parts[2] === 'subs') return send(() => s.exporter.translate(JOB_ID, req.postDataJSON()));
    if (parts[1] === 'export') return send(() => s.exporter.run(JOB_ID, req.postDataJSON()));
    return route.fallback();
  });
  return { ...s, saves, plan: () => JSON.parse(fs.readFileSync(path.join(s.cacheDir, 'jobs', JOB_ID, 'plan.json'), 'utf8')) };
}
