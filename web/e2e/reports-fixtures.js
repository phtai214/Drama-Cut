// Báo cáo giả cho e2e, dữ liệu thật của Trace:
// - GD Batch03: Report.csv dựng từ plan thật (fixtures/plans/gd_batch03.json) bằng chính builder, đã xuất 04/11/2026.
// - GD Batch01/02: batch làm tay trong EDL_Cuts (bảng "Output đã giao" của story bible), 29/10/2026.
// - JEM Batch02: Report.csv thật đã giao 03/11/2026.
// - Đặt tên: 6 video Output1…Output_6 của Gold Digger với thời lượng thật (story bible 30/10/2026).
// - Quét ngược: kết quả thật của 6 video GD (fixtures/gd/match-real.json, ghi bởi server/test/match-gd.real.test.js).
import fs from 'node:fs';
import { buildPlan } from '../../server/src/services/builder/index.js';
import { readReport } from '../../server/src/services/reports/csv-read.js';
import { buildStats, isoWeek } from '../../server/src/services/reports/stats.js';
import { exportName } from '../../server/src/services/export-rename.js';

const GD_PLAN = JSON.parse(fs.readFileSync('fixtures/plans/gd_batch03.json', 'utf8'));
const MATCH = JSON.parse(fs.readFileSync('fixtures/gd/match-real.json', 'utf8'));
export const OUTPUT_DIR = '/Users/trace/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Output';
const GD = { seriesId: 'gd', title: 'Mistaken for a Gold Digger', show: 'GD' };
const JEM = { seriesId: 'jem', title: "Jared's Estranged Mate", show: 'JEM' };

function row(base, r, i, key) {
  return {
    id: `${key}#${i}`, ...base, output: r.Output, type: r.Type, scenario: r.Scenario, body: r.Body, hook: r.Hook, hookEp: r['Hook ep'],
    bodyEps: r['Body eps'], bodyLen: r['Body length'], timelineLen: r['Timeline length'], cliff: r.Cliffhanger, week: isoWeek(base.date),
  };
}

const gdB03 = readReport(buildPlan(GD_PLAN, { formats: [], readFile: () => '' }).files.find((f) => f.rel.endsWith('_Report.csv')).data)
  .map((r, i) => row({ ...GD, batch: 'Batch03', source: 'job', jobId: '2026-11-03_GD_b03', status: 'done', delivered: true, hooksOnly: false, batchDir: '/Users/trace/Downloads/claude_output/GD_Batch03', date: '2026-11-04T09:12:00.000Z' }, r, i, 'gd3'));

const legacy = (batch, date, list) => list.map(([Output, Type, Scenario, Body, Hook, hookEp, bodyEps, bodyLen, len, cliff], i) => row(
  { ...GD, batch, source: 'legacy', jobId: null, status: 'done', delivered: true, hooksOnly: false, batchDir: `/Users/trace/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)/EDL_Cuts/GD_${batch}`, date },
  { Output, Type, Scenario, Body, Hook, 'Hook ep': hookEp, 'Body eps': bodyEps, 'Body length': bodyLen, 'Timeline length': len, Cliffhanger: cliff }, i, batch,
));

const gdB01 = legacy('Batch01', '2026-10-29T10:00:00.000Z', [
  ['GD_V1_E1-3', 'C', 'Hook AI + Time + E1', 'B1', 'Làm tình trong cabin 335, Victoria bắt gian', 'AI', 'E1–E3 (E1, E2, E2.1, E3)', '3:57.00', '3:57.00', 'E3@82.6 Victoria xuất hiện'],
  ['GD_V2_E2-3', 'C', 'Hook AI + Time + E2', 'B1', 'Làm tình ở lan can boong tàu đêm, camera CCTV đang ghi', 'AI', 'E2–E3 (E2, E2.1, E3)', '3:52.00', '3:52.00', 'E3@133 bị xé áo'],
  ['GD_V3_E2.1-4', 'C', 'Hook AI + Time + E2.1', 'B1', 'Làm tình áp kính suite lúc hoàng hôn, vest rơi, Marcus gõ cửa', 'AI', 'E2.1–E4 (E2.1, E3, E4)', '3:58.00', '3:58.00', 'E4@75 áo vest rơi'],
]);
const gdB02 = legacy('Batch02', '2026-10-29T18:00:00.000Z', [
  ['GD_V4_E3-7', 'A', 'Pay Off E3 + Time + E3', 'B2', 'Pay Off E3@112.8–126.3 xé áo', 'E3', 'E3–E7 (E3, E4, E5, E6, E7)', '6:47.50', '6:58.00', '7@92 chìm, "Victoria said"'],
  ['GD_V5_E6-10', 'C', 'Hook AI + Time + E6', 'B2', 'Sân khấu trống, trên grand piano, đèn bật', 'AI', 'E6–E10 (E6, E7, E8, E9, E10)', '6:40.00', '6:50.00', '10@108 bị đẩy lên sân khấu'],
  ['GD_V6_E5-9', 'C', 'Hook AI + Time + E5', 'B2', 'Giường phòng y tế, tàu chòng chành, Victoria mở cửa', 'AI', 'E5–E9 (E5, E6, E7, E8, E9)', '6:46.00', '6:56.00', '9@84.5 bình hoa rơi'],
]);

// Report.csv thật của JEM Batch02 đã giao (fixtures/reports/jem_b02_Report.csv)
const JEM_ROWS = readReport(fs.readFileSync('fixtures/reports/jem_b02_Report.csv', 'utf8')).map((r, i) => row(
  { ...JEM, batch: 'Batch02', source: 'job', jobId: '2026-11-03_JEM_b02', status: 'done', delivered: true, hooksOnly: false, batchDir: '/Users/trace/Downloads/claude_output/JEM_Batch02', date: '2026-11-03T15:40:00.000Z' }, r, i, 'jem2',
));

export const ROWS = [...gdB03, ...JEM_ROWS, ...gdB02, ...gdB01];

export function reportScene({ rows = ROWS } = {}) {
  const batches = [...new Map(rows.map((r) => [r.jobId ?? r.batchDir, { key: r.jobId ?? r.batchDir, seriesId: r.seriesId, title: r.title, show: r.show, batch: r.batch, source: r.source, jobId: r.jobId, delivered: r.delivered, hooksOnly: r.hooksOnly, batchDir: r.batchDir, date: r.date }])).values()];
  return { rows, batches, quota: [], stats: buildStats(rows, { now: new Date('2026-11-05T12:00:00') }), issues: [] };
}

// Thời lượng thật 6 video GD đã giao (ffprobe product/*.mp4; làm tròn = bảng story bible 30/10/2026)
const VIDEOS = [['Output1_Ep1-2-2A-3.mp4', 212.337], ['Output2_Ep1-2-2A-3.mp4', 251.46], ['Output3_GD_V2_E2-3.mp4', 223.792], ['Output4_GD_V4_E3-7.mp4', 413.667], ['Output5_GD_V5_E6-10.mp4', 397.583], ['Output_6_GD_V6_E5-9.mp4', 411.583]];

function preview(startId) {
  let id = startId;
  const items = VIDEOS.map(([file, dur]) => {
    const secs = Math.round(dur);
    const it = { file, status: 'ok', dur, secs, w: 1080, h: 1920, id, to: exportName({ id, secs, w: 1080, h: 1920, editor: 'trace', date: '051126', ext: '.mp4' }) };
    id++;
    return it;
  });
  items.push({ file: 'video90034_hypereels_en_198s_1080x1920_trace_281026.mp4', status: 'named' });
  return { dir: OUTPUT_DIR, editor: 'trace', date: '051126', startId, nextId: id, seriesId: 'gd', items, token: `t${startId}` };
}

const HISTORY = [{
  id: 'r1793760000000abc123', at: '2026-10-30T09:30:00.000Z', dir: '/Users/trace/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Output_v2', seriesId: 'gd', editor: 'trace',
  items: VIDEOS.map(([from, dur], i) => ({ id: 90035 + i, from, to: exportName({ id: 90035 + i, secs: Math.round(dur), w: 1080, h: 1920, editor: 'trace', date: '301026', ext: '.mp4' }), secs: Math.round(dur) })),
  failed: [], prevNextId: 90035, nextId: 90041, undoneAt: null,
}];

// /api/reports + /api/exports/* + chọn folder; ghi lại các lệnh ghi để test kiểm
export async function mockReports(page, { scene = reportScene(), matches = [MATCH], startId = 90041 } = {}) {
  const calls = [];
  const state = { startId, history: structuredClone(HISTORY), matches: structuredClone(matches) };
  await page.route('**/api/reports', (route) => route.fulfill({ json: scene }));
  await page.route('**/api/system/pick-folder', (route) => route.fulfill({ json: { path: OUTPUT_DIR } }));
  await page.route('**/api/exports/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace('/api/exports', '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    if (req.method() !== 'GET') calls.push({ method: req.method(), path: p, body });
    if (p === '/videos') return route.fulfill({ json: { dir: OUTPUT_DIR, videos: VIDEOS.map(([name], i) => ({ name, file: `${OUTPUT_DIR}/${name}`, size: 180e6 + i * 9e6 })) } });
    if (p === '/rename/preview') return route.fulfill({ json: preview(body?.startId ?? state.startId) });
    if (p === '/rename') {
      const pv = preview(body.startId ?? state.startId);
      const entry = { id: 'r1793865000000def456', at: '2026-11-05T09:00:00.000Z', dir: OUTPUT_DIR, seriesId: 'gd', editor: 'trace', items: pv.items.filter((i) => i.status === 'ok').map((i) => ({ id: i.id, from: i.file, to: i.to, secs: i.secs })), failed: [], prevNextId: state.startId, nextId: pv.nextId, undoneAt: null };
      state.startId = pv.nextId;
      state.history.unshift(entry);
      return route.fulfill({ json: { entry, failed: [], nextExportId: pv.nextId } });
    }
    if (p === '/renames') return route.fulfill({ json: { renames: state.history } });
    const undo = /^\/renames\/([^/]+)\/undo$/.exec(p);
    if (undo) {
      const e = state.history.find((x) => x.id === undo[1]);
      e.undoneAt = '2026-11-05T09:05:00.000Z';
      state.startId = e.prevNextId;
      return route.fulfill({ json: { entry: e, failed: [], nextExportId: state.startId } });
    }
    if (p === '/matches') return route.fulfill({ json: { matches: state.matches } });
    const one = /^\/match\/([^/]+)$/.exec(p);
    if (one && req.method() === 'GET') return route.fulfill({ json: state.matches.find((m) => m.id === one[1]) });
    const edit = /^\/match\/([^/]+)\/videos\/(\d+)$/.exec(p);
    if (edit) {
      const m = state.matches.find((x) => x.id === edit[1]);
      const v = m.videos[Number(edit[2])];
      if (body.roles) body.roles.forEach((r, i) => { v.segments[i].role = r; });
      if (typeof body.scenario === 'string') v.scenarioManual = body.scenario;
      v.edited = true;
      return route.fulfill({ json: m });
    }
    if (p === '/match') {
      const rec = { ...structuredClone(MATCH), id: 'm1793866000000ffffff', status: 'queued', pct: 0, videos: MATCH.videos.map((v) => ({ file: v.file, name: v.name, exportId: v.exportId, status: 'pending' })) };
      state.matches.unshift(rec);
      return route.fulfill({ json: rec });
    }
    return route.fulfill({ status: 404, json: { error: 'not mocked', code: 'NOT_FOUND' } });
  });
  return { calls, state };
}
