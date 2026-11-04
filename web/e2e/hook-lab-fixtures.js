// Hook Lab giả cho e2e: hooks.json thật của JEM Batch02 (lần chạy Claude 03/11/2026) + Gold Digger Batch03
// (fixtures/hooks/). /api/hooks giữ trạng thái trong test (qua cả reload) để kiểm "mở lại vẫn còn".
// Ảnh frame = thumbnail tập thật của Gold Digger (fixtures/gd/thumbs) theo số tập; video A/B = preview thật 6s.
import fs from 'node:fs';
import { guessScene } from '../../server/src/services/hooks/scene.js';

const JEM = JSON.parse(fs.readFileSync('fixtures/hooks/jem_b02.json', 'utf8'));
const GD = JSON.parse(fs.readFileSync('fixtures/hooks/gd_b03.json', 'utf8'));
const THUMBS = 'fixtures/gd/thumbs';
const PREVIEW = 'fixtures/gd/studio/preview.mp4';

export const JEM_JOB = { jobId: '2026-11-03_JEM_b02', title: "Jared's Estranged Mate", show: 'JEM', batch: 'Batch02', seriesId: 'jem', createdAt: '2026-11-03T06:28:58.128Z', batchDir: '/Users/trace/Downloads/claude_output/JEM_Batch02' };
export const GD_JOB = { jobId: '2026-11-03_GD_b03', title: 'Mistaken for a Gold Digger', show: 'GD', batch: 'Batch03', seriesId: 'gd', createdAt: '2026-11-03T02:10:00.000Z', batchDir: null };
export const JEM_PROMPT = JEM.find((h) => h.hookId === 'c1').prompt;

// Bảng đang làm dở như ngày thường: vài thẻ đã sang Đang gen / Xong, một hook đã dùng, một vài ảnh ref đã xuất
const WORKING = { c1: { status: 'gen' }, b1: { status: 'done', used: true }, a2: { status: 'gen' } };

function normalize(hk, job, exportedRefs = 0) {
  const ab = hk.type !== 'C';
  return {
    ...hk,
    status: hk.status ?? 'idea',
    used: Boolean(hk.used),
    ...(ab ? { scene: hk.scene ?? guessScene(hk.why), sceneGuess: !hk.scene, media: { path: `/Users/trace/video/${hk.source.ep.slice(1)}.mp4`, fps: 24 } } : {}),
    refs: (hk.refs ?? []).map((r, i) => ({ ...r, file: i < exportedRefs ? `${r.who}.png` : null })),
    jobId: job.jobId,
  };
}

export function hookScene({ working = true } = {}) {
  const jem = JEM.map((hk) => normalize({ ...hk, ...(working ? WORKING[hk.hookId] : {}) }, JEM_JOB, hk.hookId === 'c1' && working ? 2 : 0));
  const gd = GD.map((hk) => normalize(hk, GD_JOB));
  return { jobs: [JEM_JOB, GD_JOB], hooks: [...jem, ...gd] };
}

// Số tập → thumbnail Gold Digger có sẵn (1–33), tập lớn hơn quay vòng
function thumbFor(ep) {
  const n = Math.floor(Number(String(ep).replace(/^E/, '')) || 1);
  const k = ((n - 1) % 33) + 1;
  return `${THUMBS}/${k === 2 ? '2_' : k}.jpg`;
}

export async function mockHooks(page, scene = hookScene()) {
  const data = structuredClone(scene);
  const calls = [];
  const find = (jobId, hookId) => data.hooks.find((hk) => hk.jobId === jobId && hk.hookId === hookId);
  await page.route('**/api/hooks**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const [jobId, sub] = url.pathname.split('/').slice(3).map(decodeURIComponent);
    if (!jobId) return route.fulfill({ json: data });
    if (sub === 'frame') return route.fulfill({ path: thumbFor(url.searchParams.get('ep')), contentType: 'image/jpeg' });
    const body = req.postDataJSON();
    calls.push({ method: req.method(), jobId, sub, body });
    if (req.method() === 'PUT') {
      const hk = find(jobId, sub);
      Object.assign(hk, body, body.scene ? { sceneGuess: false } : {});
      return route.fulfill({ json: { hook: hk } });
    }
    if (sub === 'refs') {
      const hk = find(jobId, body.hookId);
      const picks = body.index == null ? hk.refs.map((_, i) => i) : [body.index];
      if (body.t != null) Object.assign(hk.refs[body.index], { t0: hk.refs[body.index].t0 ?? hk.refs[body.index].t, t: body.t });
      for (const i of picks) hk.refs[i].file = `ref${i}.png`;
      const job = data.jobs.find((j) => j.jobId === jobId);
      return route.fulfill({ json: { hook: hk, files: picks.map((i) => `ref${i}.png`), batchDir: job.batchDir } });
    }
    if (sub === 'docs') return route.fulfill({ json: { dir: data.jobs.find((j) => j.jobId === jobId).batchDir, files: ['JEM_V3_E1-3/JEM_V3_E1-3_Hook.md', 'JEM_V6_E1-7/JEM_V6_E1-7_Hook.md', '_Docs/JEM_Hook_Ideas.md'] } });
    return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
  });
  // Video tập gốc cho player A/B
  await page.route('**/api/media?path=*.mp4*', (route) => route.fulfill({ path: PREVIEW, contentType: 'video/mp4' }));
  return { data, calls };
}
