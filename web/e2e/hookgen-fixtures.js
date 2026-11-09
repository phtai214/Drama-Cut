// Xưởng hook AI giả cho e2e (F16): /api/hookgen giữ session trong test (qua cả reload), SSE theo kịch bản (chữ Claude
// chạy dần, tiến độ lượt gen) bằng cách giữ request /api/events chờ tới khi test đẩy sự kiện. Dữ liệu: hooks.json thật
// JEM Batch02, ảnh nhân vật / kết quả gen = thumbnail Gold Digger thật, video = preview thật.
import fs from 'node:fs';
import { initialSession } from '../../server/src/services/hookgen/session-store.js';
import { CATALOG, normalizeParams } from '../../server/src/services/hookgen/catalog.js';
import { MODELS, EFFORTS } from '../../server/src/services/jobs/claude-tasks.js';
import { JEM_JOB } from './hook-lab-fixtures.js';

const JEM = JSON.parse(fs.readFileSync('fixtures/hooks/jem_b02.json', 'utf8'));
const THUMB = (n) => `fixtures/gd/thumbs/${n === 2 ? '2_' : n}.jpg`;
const PREVIEW = 'fixtures/gd/studio/preview.mp4';
const isPlace = (who) => /^location\b/i.test(who);
const slug = (who) => who.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^A-Za-z0-9]+/g, '_').split('_').filter(Boolean).slice(0, 4).join('_');

export const OPTIONS_REPLY = {
  reply: 'Đây là 2 hướng khác: ban công trong bão và đại sảnh dạ tiệc. Cả hai mở bằng cao trào và giữ đúng trang phục.',
  options: [
    { id: 'o1', title: 'Ban công bão: Jared kéo Brandon lên', idea: 'Brandon trượt khỏi lan can đá, Jared chộp cổ tay.', beats: ['0–2s: Brandon trượt', '2–6s: Jared kéo lên'], imagePrompt: '@Image1 Jared grips @Image2 Brandon over a stone balcony in a storm, cinematic', videoPrompt: 'Rain lashes, slow push in, Jared pulls him up', from: 'claude' },
    { id: 'o2', title: 'Đại sảnh dạ tiệc: cú vả và mặt nạ rơi', idea: 'Giữa đại sảnh, Brandon vả Jared, mặt nạ rơi.', beats: ['0–3s: cú vả'], imagePrompt: '@Image1 Jared in a grand ballroom, mask falling', videoPrompt: 'Mask falls in slow motion', from: 'claude' },
  ],
};

function castList(hook) {
  const seen = new Set();
  return hook.refs.filter((r) => !seen.has(r.who) && seen.add(r.who)).map((r, i) => {
    const place = isPlace(r.who);
    return {
      who: r.who, slug: slug(r.who), place, ep: r.ep, t: r.t, vision: place ? null : true, built: true,
      shots: (place ? ['full'] : ['full', 'outfit', 'face']).map((kind) => ({ kind, file: `${slug(r.who)}_${kind}_${(i % 9) + 1}.png` })),
    };
  });
}

export async function mockHookgen(page, { connected = true, seed = null } = {}) {
  const hook = { ...JEM.find((h) => h.hookId === 'c1'), status: 'gen', used: false, jobId: JEM_JOB.jobId };
  const job = { jobId: JEM_JOB.jobId };
  let session = initialSession(job, hook);
  // seed 'videos': đã có ảnh khởi đầu + 2 video gen xong (vào thẳng chặng Chấm điểm)
  if (seed === 'videos') {
    const done = (id, kind, files) => ({ id, kind, status: 'done', params: normalizeParams(kind, session.gen[kind].model, session.gen[kind]), prompt: 'x', inputs: [], jobIds: [], assets: files.map((file, i) => ({ file, kind, jobId: `cccccccc-0000-4000-8000-00000000000${i}` })), cost: 2, error: null, steps: [], startedAt: '2026-11-09T03:00:00.000Z', finishedAt: '2026-11-09T03:01:00.000Z' });
    session = { ...session, stage: 'score', runs: [done('r1', 'image', ['image_r1_1.png']), done('r2', 'video', ['video_r2_1.mp4', 'video_r2_2.mp4'])], picks: { image: 'image_r1_1.png', video: 'video_r2_1.mp4' } };
  }
  const cast = castList(hook);
  let chatBusy = false;
  const calls = [];
  // SSE theo kịch bản: mỗi request /api/events chờ lô sự kiện kế tiếp
  const waiters = [];
  const batches = [];
  const flush = () => {
    while (waiters.length && batches.length) waiters.shift()(batches.shift());
  };
  const push = (...events) => {
    batches.push(`retry: 300\n\n${events.map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify({ jobId: job.jobId, hookId: 'c1', ...data })}\n\n`).join('')}`);
    flush();
  };
  await page.route('**/api/events', async (route) => {
    const body = await new Promise((resolve) => { waiters.push(resolve); flush(); });
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body }).catch(() => {});
  });

  const run = (kind, status, extra = {}) => ({ id: `r${session.runs.length + 1}`, kind, status, params: normalizeParams(kind, session.gen[kind].model, session.gen[kind]), prompt: session.prompts[kind], inputs: [], jobIds: [], assets: [], cost: null, error: null, steps: [{ t: new Date().toISOString(), code: 'start' }], startedAt: new Date().toISOString(), finishedAt: null, ...extra });

  // Hộp chọn folder macOS giả (không mở hộp thật trong e2e)
  await page.route('**/api/system/pick-folder', (route) => route.fulfill({ json: { path: '/Users/trace/Desktop/Hook giao lead' } }));
  await page.route('**/api/hookgen/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const parts = url.pathname.split('/').slice(3).map(decodeURIComponent);
    const body = req.postDataJSON?.() ?? null;
    calls.push({ method: req.method(), path: parts.join('/'), body });
    if (parts[0] === 'catalog') return route.fulfill({ json: { models: CATALOG, claude: { models: MODELS, efforts: EFFORTS } } });
    // Bảng giá giả: video 3s = 9, 15s = 45 credit (tuyến tính); ảnh 1 credit / ảnh
    if (parts[0] === 'pricing') return route.fulfill({ json: { key: 'k', at: 0, points: body.kind === 'video' ? [{ duration: 3, credits: 9 }, { duration: 15, credits: 45 }] : [{ duration: null, credits: 1 }] } });
    if (parts[0] === 'connectors') return route.fulfill({ json: { connected, status: connected ? 'connected' : 'needs-auth', server: 'claude.ai Higgsfield', checkedAt: '2026-11-09T02:30:00.000Z' } });
    const sub = parts.slice(2).join('/');
    if (sub.startsWith('cast/')) return route.fulfill({ path: THUMB(Number(sub.match(/_(\d)\.png$/)?.[1] ?? 1)), contentType: 'image/jpeg' });
    if (sub.startsWith('assets/')) return sub.endsWith('.mp4') ? route.fulfill({ path: PREVIEW, contentType: 'video/mp4' }) : route.fulfill({ path: THUMB(sub.endsWith('_2.png') ? 12 : 8), contentType: 'image/jpeg' });
    if (!sub && req.method() === 'GET') return route.fulfill({ json: { session, hook, cast, chatBusy, exportDir: '/Users/trace/Downloads/claude_output/JEM_Batch02/JEM_V3_E1-3/AI_Hook' } });
    if (!sub && req.method() === 'PATCH') {
      if (body.stage) session.stage = body.stage;
      for (const k of ['image', 'video']) {
        if (body.prompts?.[k] != null) session.prompts[k] = body.prompts[k];
        if (body.gen?.[k]) session.gen[k] = normalizeParams(k, body.gen[k].model, body.gen[k]);
        if (body.picks && k in body.picks) session.picks[k] = body.picks[k];
      }
      if (body.claude) session.claude = { ...session.claude, ...body.claude };
      if (body.exportTarget) {
        session.exportTarget = body.exportTarget.mode === 'custom' ? { mode: 'custom', dir: body.exportTarget.dir, sub: body.exportTarget.sub !== false } : { mode: 'batch', dir: null, sub: true };
        if (body.exportTarget.mode === 'custom') session.recentDirs = [body.exportTarget.dir, ...(session.recentDirs ?? []).filter((d) => d !== body.exportTarget.dir)].slice(0, 4);
      }
      return route.fulfill({ json: session });
    }
    if (sub === 'chat') {
      session.messages.push({ id: `m${session.messages.length + 1}`, role: 'user', text: body.text, at: new Date().toISOString() });
      chatBusy = true;
      await route.fulfill({ status: 202, json: { replyId: 'rp1', session } });
      setTimeout(() => {
        push(['hookgen:chat', { state: 'thinking', replyId: 'rp1' }], ['hookgen:delta', { replyId: 'rp1', text: 'Đây là 2 hướng khác: ' }]);
        setTimeout(() => {
          session = { ...session, stage: 'options', options: [...session.options, ...OPTIONS_REPLY.options], messages: [...session.messages, { id: 'rp1', role: 'assistant', text: OPTIONS_REPLY.reply, at: new Date().toISOString(), options: ['o1', 'o2'], model: body.model, effort: body.effort }] };
          chatBusy = false;
          push(['hookgen:delta', { replyId: 'rp1', text: 'ban công trong bão…' }], ['hookgen:chat', { state: 'done', replyId: 'rp1', session }]);
        }, 1200);
      }, 100);
      return undefined;
    }
    if (sub === 'choose') {
      const o = session.options.find((x) => x.id === body.optionId);
      session = { ...session, chosen: o.id, prompts: { image: o.imagePrompt, video: o.videoPrompt }, stage: 'image' };
      return route.fulfill({ json: session });
    }
    if (sub === 'generate') {
      const kind = body.kind;
      session.gen[kind] = normalizeParams(kind, body.params.model, body.params);
      session.prompts[kind] = body.prompt;
      const r = run(kind, body.quote ? 'quoting' : 'generating', { inputs: body.inputs });
      session.runs.push(r);
      await route.fulfill({ status: 202, json: r });
      const done = (patch) => {
        Object.assign(r, patch, { finishedAt: new Date().toISOString() });
        push(['hookgen:run', { run: { ...r } }]);
      };
      if (body.quote) setTimeout(() => done({ status: 'quoted', cost: kind === 'image' ? 2 : 25 }), 150);
      else {
        setTimeout(() => { r.steps.push({ t: new Date().toISOString(), code: `call.generate_${kind}` }, { t: new Date().toISOString(), code: 'call.jobs_wait', jobs: [{ jobId: 'aaaaaaaa-0000-4000-8000-000000000001', status: 'in_progress' }] }); push(['hookgen:run', { run: { ...r } }]); }, 150);
        const assets = kind === 'image'
          ? [{ file: `image_${r.id}_1.png`, kind, jobId: 'aaaaaaaa-0000-4000-8000-000000000001' }, { file: `image_${r.id}_2.png`, kind, jobId: 'aaaaaaaa-0000-4000-8000-000000000002' }]
          : [{ file: `video_${r.id}_1.mp4`, kind, jobId: 'bbbbbbbb-0000-4000-8000-000000000001' }];
        setTimeout(() => {
          session.picks[kind] ??= assets[0].file;
          done({ status: 'done', assets, cost: kind === 'image' ? 2 : 25, steps: [...r.steps, { t: new Date().toISOString(), code: 'done', n: assets.length }] });
        }, 1500);
      }
      return undefined;
    }
    if (sub === 'score') {
      const runs = body.files.map((file, i) => ({ id: `s${i + 1}`, kind: 'score', status: 'generating', params: { file, dur: 6 }, prompt: '', inputs: [`asset:${file}`], jobIds: [], assets: [], cost: null, error: null, steps: [{ t: new Date().toISOString(), code: 'start' }], startedAt: new Date().toISOString(), finishedAt: null }));
      session.runs.push(...runs);
      session.scoreBest = null;
      await route.fulfill({ status: 202, json: runs });
      const SCORES = [
        { engagement: 64, virality: 52, holdRate: 58, peakSec: 3.2, hookStrength: 61, brain: { vision: 72, sound: 41, memory: 48, attention: 66, language: 35 }, timeline: [0, 1, 2, 3, 4, 5].map((t) => ({ t, v: [40, 55, 62, 70, 58, 50][t] })) },
        { engagement: 83, virality: 71, holdRate: 76, peakSec: 1.4, hookStrength: 80, brain: { vision: 88, sound: 63, memory: 57, attention: 91, language: 44 }, timeline: [0, 1, 2, 3, 4, 5].map((t) => ({ t, v: [62, 88, 80, 74, 69, 65][t] })) },
      ];
      setTimeout(() => { runs.forEach((r) => r.steps.push({ t: new Date().toISOString(), code: 'call.virality_predictor' }, { t: new Date().toISOString(), code: 'call.jobs_wait', jobs: [{ jobId: 'dddddddd-0000-4000-8000-000000000001', status: 'in_progress' }] })); push(...runs.map((r) => ['hookgen:run', { run: { ...r } }])); }, 200);
      setTimeout(() => {
        // Video đầu (mới nhất, chưa dùng) điểm cao nhất → Higgsfield gợi ý
        runs.forEach((r, i) => Object.assign(r, { status: 'done', score: SCORES[(i + 1) % 2], finishedAt: new Date().toISOString() }));
        session.scoreBest = runs[0].params.file;
        push(...runs.map((r) => ['hookgen:run', { run: { ...r } }]), ['hookgen:scored', { best: session.scoreBest }]);
      }, 1500);
      return undefined;
    }
    if (sub === 'generate/cancel' || sub === 'chat/cancel' || sub === 'score/cancel') return route.fulfill({ json: { ok: true } });
    if (sub === 'export') {
      const files = ['JEM_V3_E1_3_AI_Hook_start.png', 'JEM_V3_E1_3_AI_Hook.mp4'];
      const tg = session.exportTarget;
      const dir = tg?.mode === 'custom' ? (tg.sub ? `${tg.dir}/JEM_V3_E1-3` : tg.dir) : '/Users/trace/Downloads/claude_output/JEM_Batch02/JEM_V3_E1-3/AI_Hook';
      session = { ...session, stage: 'export', exports: [...session.exports, { at: new Date().toISOString(), dir, files }] };
      return route.fulfill({ json: { dir: session.exports.at(-1).dir, files, session } });
    }
    if (sub === 'reveal') return route.fulfill({ json: { ok: true } });
    if (sub === 'cast') return route.fulfill({ json: cast });
    return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
  });
  return { calls, push, get session() { return session; } };
}
