// Studio giả cho e2e, dựng bằng đúng service của server (createResults) trên plan Gold Digger Batch03 thật
// (fixtures/plans/gd_batch03.json + SRT thật). Sheet, sóng âm cắt từ lần chạy thật (fixtures/gd/studio); player phát
// thẳng file gốc qua /api/media, e2e trả mọi .mp4 bằng một đoạn 6s cắt từ preview thật (fixtures/gd/studio/preview.mp4).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createResults } from '../../server/src/services/results/index.js';

const STUDIO = 'fixtures/gd/studio';
export const JOB_ID = '2026-11-03_GD_b03';

const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dramacut-studio-e2e-'));
const plan = JSON.parse(fs.readFileSync('fixtures/plans/gd_batch03.json', 'utf8'));
plan.assumptions = ['B1 mở bằng E9 (Marcus tìm Sophia), kết ở cliff E11; B2 dài hơn, mở từ E8.', 'Hook C chừa 8s cho AI, ảnh tham chiếu lấy từ E8.'];
plan.edgeTrims = { E11: { tailOut: 92.4, why: 'freeze 92.4–92.46' } };
fs.mkdirSync(path.join(cacheDir, 'jobs', JOB_ID), { recursive: true });
fs.writeFileSync(path.join(cacheDir, 'jobs', JOB_ID, 'plan.json'), JSON.stringify(plan));
fs.mkdirSync(path.join(cacheDir, 'episodes'));
const BEATS = { E9: [{ t: 20, end: 61, kind: 'payoff', score: 8, desc: 'Marcus kéo Sophia khỏi hồ bơi, hô hấp cho cô' }] };
for (const [file, c] of Object.entries(plan.clips)) {
  const sheets = fs.readdirSync(`${STUDIO}/sheets`).filter((f) => f.startsWith(`${c.label}_`)).sort().map((f) => `sheets/${f}`);
  fs.writeFileSync(path.join(cacheDir, 'episodes', `${c.label}.json`), JSON.stringify({ label: c.label, file, dur: c.dur, fps: [24, 1], scenes: [], sheets, beats: BEATS[c.label] ?? [], summary: '' }));
}

const job = { jobId: JOB_ID, cacheDir, seriesId: 'gd', batch: 'Batch03' };
const state = { status: 'done', title: 'Mistaken for a Gold Digger', batch: 'Batch03' };
const results = createResults({ queue: { get: () => ({ job, state }) } });
const base = await results.load(JOB_ID);
fs.rmSync(cacheDir, { recursive: true, force: true });

export function studioModel({ result = { status: 'done', errors: [] } } = {}) {
  const m = structuredClone(base);
  m.result = result;
  return m;
}

// Video cần trả 206 theo Range thì Chrome mới tua (seek) được, như res.sendFile của server
function fulfillRange(route, file) {
  const buf = fs.readFileSync(file);
  const m = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '');
  if (!m) return route.fulfill({ body: buf, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' } });
  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : buf.length - 1;
  return route.fulfill({
    status: 206,
    body: buf.subarray(start, end + 1),
    headers: { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${buf.length}`, 'Content-Length': String(end - start + 1) },
  });
}

// /api/results/** + ảnh sheet/frame + video (mọi file .mp4 của clip → đoạn 6s mẫu)
export async function mockStudio(page, { model = studioModel() } = {}) {
  await page.route('**/api/results/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const parts = url.pathname.split('/').slice(3).map(decodeURIComponent);
    if (parts[0] !== JOB_ID) return route.fulfill({ status: 404, json: { error: 'Job not found', code: 'JOB_NOT_FOUND' } });
    if (parts.length === 1) return route.fulfill({ json: model });
    if (parts[1] === 'peaks') return route.fulfill({ path: `${STUDIO}/peaks/${parts[2]}.json`, contentType: 'application/json' });
    if (parts[1] === 'frame') return route.fulfill({ path: `fixtures/gd/thumbs/${url.searchParams.get('clip').replace('.mp4', '.jpg')}`, contentType: 'image/jpeg' });
    // F12 Bản kiểm: có sẵn file 540p (preview thật của fixture)
    if (parts[1] === 'preview') return route.fulfill({ json: { status: 'ready', file: `/fixtures/previews/${parts[2]}.mp4`, key: 'k' } });
    return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
  });
  // Đăng ký sau mockApi nên được ưu tiên: sheet + mp4 của Studio, còn lại (thumbnail Thư viện) chuyển tiếp
  await page.route('**/api/media*', (route) => {
    const p = new URL(route.request().url()).searchParams.get('path');
    if (p.endsWith('.mp4')) return fulfillRange(route, `${STUDIO}/preview.mp4`);
    if (p.includes('/sheets/')) return route.fulfill({ path: `${STUDIO}/sheets/${path.basename(p)}`, contentType: 'image/jpeg' });
    return route.fallback();
  });
}
