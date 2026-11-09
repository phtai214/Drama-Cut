// F16 Xưởng hook AI: danh mục model, trạng thái connector, đọc JSON của Claude, đọc stream tool Higgsfield, khung cắt
// ảnh ref, tải/xuất file an toàn, cờ CLI mới, và cả dịch vụ với runner giả (chat → chọn → gen ảnh → gen video → xuất).
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { clampDuration, normalizeParams, toHiggsfield, modelOf, modelsOf } from '../src/services/hookgen/catalog.js';
import { parseMcpList, higgsfieldStatus, createConnectors } from '../src/services/hookgen/connectors.js';
import { extractJson, parseChatReply, parseGenReply } from '../src/services/hookgen/reply.js';
import { createStreamTracker, jobsIn, uploadsIn, resultPayload } from '../src/services/hookgen/higgsfield-stream.js';
import { cropBoxes, pickFrame, clampBox } from '../src/services/hookgen/cast-crop.js';
import { download, exportFiles, freeName } from '../src/services/hookgen/assets.js';
import { deltaOf } from '../src/services/hookgen/chat.js';
import { normalizeScore, pickBest } from '../src/services/hookgen/virality-parse.js';
import { createPricing, estimate, samplesFor } from '../src/services/hookgen/pricing.js';
import { claudeArgs } from '../src/services/claude-runner.js';
import { createHookGen } from '../src/services/hookgen/index.js';
import { createHookLab, hooksFile } from '../src/services/hooks/index.js';
import { sessionFile } from '../src/services/hookgen/session-store.js';
import sharp from 'sharp';
import { createCast } from '../src/services/hookgen/cast.js';
import { tempDir, hasFfmpeg, makeClip } from './helpers.js';

const JEM = JSON.parse(await fs.readFile(new URL('../../fixtures/hooks/jem_b02.json', import.meta.url), 'utf8'));
const HF = 'mcp__claude_ai_Higgsfield__';
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';

describe('catalog', () => {
  it('kiểm tham số theo model thật: tỉ lệ lạ → mặc định, thời lượng kẹp/khớp danh sách, count 1–4', () => {
    expect(normalizeParams('video', 'kling3_0', { ratio: '4:5', duration: 40, res: 'pro', count: 9 })).toEqual({ model: 'kling3_0', ratio: '9:16', res: 'pro', quality: null, count: 4, duration: 15 });
    expect(normalizeParams('video', 'kling3_0', {}).duration).toBe(10);
    expect(normalizeParams('video', 'grok_video_v15', {})).toMatchObject({ ratio: null, res: '1080p' });
    expect(clampDuration(modelOf('veo3_1'), 5)).toBe(4);
    expect(clampDuration(modelOf('veo3_1'), 7)).toBe(6);
    expect(normalizeParams('image', 'seedance_2_5', {})).toBeNull();
    expect(normalizeParams('image', 'nope', {})).toBeNull();
  });
  it('đủ model Higgsfield (32 ảnh + 32 video), nhãn độ phân giải rõ, Kling std/pro/4k = 720p/1080p/4K', () => {
    expect(modelsOf('image').length).toBeGreaterThanOrEqual(30);
    expect(modelsOf('video').length).toBeGreaterThanOrEqual(30);
    expect(modelOf('kling3_0').res.options.map((o) => o.label)).toEqual(['720p', '1080p', '4K']);
    expect(modelOf('seedance_2_5').res.options.map((o) => o.label)).toEqual(['480p', '720p', '1080p']);
    expect(modelOf('wan3_0').durations.min).toBe(1);
    expect(modelsOf('video').every((m) => m.startRole)).toBe(true);
    expect(modelsOf('image')[0].recommended).toBe(true);
  });
  it('Grok Image 2.0: 9:16 2k mặc định, gửi kèm quality cố định', () => {
    const n = normalizeParams('image', 'grok_image_2_0', { res: '4k' });
    expect(n).toMatchObject({ model: 'grok_image_2_0', ratio: '9:16', res: '2k' });
    expect(toHiggsfield(n, { prompt: 'x' })).toMatchObject({ model: 'grok_image_2_0', resolution: '2k', quality: 'medium', aspect_ratio: '9:16' });
  });
  it('đổi sang params Higgsfield đúng tên tham số độ phân giải của từng model', () => {
    const p = toHiggsfield(normalizeParams('image', 'soul_2', { res: '1.5k' }), { prompt: 'x', medias: [{ role: 'image', value: U1 }] });
    expect(p).toEqual({ model: 'soul_2', prompt: 'x', aspect_ratio: '9:16', quality: '1.5k', count: 2, medias: [{ role: 'image', value: U1 }] });
    // Model không có tỉ lệ / thời lượng thì không gửi
    expect(toHiggsfield(normalizeParams('video', 'grok_video_v15', {}), { prompt: 'y' })).not.toHaveProperty('aspect_ratio');
    expect(toHiggsfield(normalizeParams('video', 'seedance_2_5', { duration: 10 }), { prompt: 'y' })).toMatchObject({ resolution: '1080p', duration: 10 });
  });
});

describe('connectors', () => {
  const LIST = 'Checking MCP server health…\n\nclaude.ai Higgsfield AI: https://claude-mcp.higgsfield.ai/mcp - ✔ Connected\nclaude.ai Higgsfield: https://mcp.higgsfield.ai/mcp - ! Needs authentication\ncodegraph: codegraph serve --mcp - ✔ Connected';
  it('đọc `claude mcp list`, chỉ connector có tool gen mới tính', () => {
    expect(parseMcpList(LIST)).toHaveLength(3);
    expect(higgsfieldStatus(parseMcpList(LIST))).toEqual({ connected: false, status: 'needs-auth', server: 'claude.ai Higgsfield' });
    expect(higgsfieldStatus(parseMcpList(LIST.replace('! Needs authentication', '✔ Connected'))).connected).toBe(true);
    expect(higgsfieldStatus([]).status).toBe('missing');
  });
  it('cache 60s, refresh bỏ cache, thiếu claude → no-claude', async () => {
    let n = 0;
    let t = 0;
    const c = createConnectors({ list: async () => { n++; return LIST; }, now: () => t });
    await c.higgsfield();
    await c.higgsfield();
    expect(n).toBe(1);
    t = 61_000;
    await c.higgsfield();
    await c.higgsfield({ refresh: true });
    expect(n).toBe(3);
    const off = createConnectors({ list: async () => { throw Object.assign(new Error('x'), { code: 'ENOENT' }); } });
    expect((await off.higgsfield()).status).toBe('no-claude');
  });
});

describe('reply', () => {
  it('lấy khối ```json cuối, không có thì object cuối bài', () => {
    expect(extractJson('a ```json\n{"a":1}\n``` b ```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('xong rồi {"reply": "ok", "x": {"y": 1}}')).toEqual({ reply: 'ok', x: { y: 1 } });
    expect(extractJson('không có')).toBeNull();
  });
  it('phương án: id nối tiếp, bỏ mục thiếu prompt, tối đa 4', () => {
    const text = '```json\n{"reply":"Đây","options":[{"title":"A","imagePrompt":"p1","videoPrompt":"v1"},{"title":"B"},{"title":"C","videoPrompt":"v3"}]}\n```';
    const r = parseChatReply(text, { nextIndex: 3 });
    expect(r.reply).toBe('Đây');
    expect(r.options.map((o) => [o.id, o.title])).toEqual([['o3', 'A'], ['o4', 'C']]);
    expect(() => parseChatReply('xin chào')).toThrow(/expected JSON/);
  });
  it('kết quả gen: chỉ URL https, cost null khi không có', () => {
    const r = parseGenReply('```json\n{"jobs":[{"job_id":"j","status":"completed","urls":["https://a/x.png","http://b/y.png"]}],"cost":null}\n```');
    expect(r).toEqual({ jobs: [{ jobId: 'j', status: 'completed', urls: ['https://a/x.png'] }], cost: null, error: null, uploads: [] });
  });
});

describe('bảng giá credit', () => {
  it('mốc hỏi giá: danh sách cố định lấy mọi mốc, khoảng lấy hai đầu, ảnh một mốc', () => {
    expect(samplesFor(modelOf('veo3_1'))).toEqual([4, 6, 8]);
    expect(samplesFor(modelOf('kling3_0'))).toEqual([3, 15]);
    expect(samplesFor(modelOf('gpt_image_2_6'))).toEqual([null]);
  });
  it('nội suy tuyến tính giữa hai mốc, đúng mốc thì lấy đúng, ảnh nhân theo số ảnh', () => {
    const pts = [{ duration: 3, credits: 9 }, { duration: 15, credits: 45 }];
    expect(estimate(pts, { duration: 3 })).toBe(9);
    expect(estimate(pts, { duration: 10 })).toBe(30);
    expect(estimate([{ duration: null, credits: 1.5 }], { count: 4 })).toBe(6);
    expect(estimate([], {})).toBeNull();
  });
  it('một lượt Claude hỏi giá mọi mốc, đọc giá thô theo thứ tự, cache theo khóa', async () => {
    let n = 0;
    const runner = { run: async (o) => {
      n++;
      ['a', 'b'].forEach((id, i) => { o.onMessage(toolUse(id, 'generate_video')); o.onMessage(toolResult(id, { cost: { credits: [9, 45][i] } })); });
      return { result: { ok: true, text: '' } };
    } };
    const p = createPricing({ runner, connectors: { higgsfield: async () => ({ connected: true }) }, cwd: '/tmp' });
    const norm = normalizeParams('video', 'kling3_0', {});
    const t = await p.table(norm);
    expect(t.points).toEqual([{ duration: 3, credits: 9 }, { duration: 15, credits: 45 }]);
    await p.table({ ...norm, duration: 8 });
    expect(n).toBe(1);
  });
});

describe('Virality Predictor: đọc điểm', () => {
  it('tìm theo tên trường ở mọi độ sâu, 0–1 thành 0–100, "82%" đọc được, não 5 vùng', () => {
    const s = normalizeScore({ result: { engagement_score: 0.82, virality: '67%', hold_rate: { value: 0.71 }, peak_hook_sec: 2.4, brain: { visual: 0.9, auditory: 0.4, default_mode: 55, attention: 0.88, language: 0.3 } } });
    expect(s).toMatchObject({ engagement: 82, virality: 67, holdRate: 71, peakSec: 2.4, brain: { vision: 90, sound: 40, idle: 55, attention: 88, language: 30 } });
  });
  it('đường điểm theo giây → timeline; thiếu giây đỉnh thì lấy giây cao nhất; không có điểm chính → null', () => {
    const s = normalizeScore([{ engagement: 70 }, { attention_curve: [0.2, 0.9, 0.5, 0.4] }]);
    expect(s.timeline).toEqual([{ t: 0, v: 20 }, { t: 1, v: 90 }, { t: 2, v: 50 }, { t: 3, v: 40 }]);
    expect(s.peakSec).toBe(1);
    expect(normalizeScore({ foo: 1 })).toBeNull();
  });
  it('dạng thật của job_display (analysis): điểm chính, 5 vùng não theo id, đường điểm theo giây', () => {
    const real = { results: [{ id: 'x', status: 'completed', analysis: {
      scores: { sustain: 98, hook_score: 28, peak_second: 7, overall_score: 44, viral_potential: 44, brain_engagement: 33 },
      regions: [{ id: 'visual_occipital', mean_score: 0.458749 }, { id: 'auditory_temporal', mean_score: 0.277 }, { id: 'language_frontotemporal', mean_score: 0.2637 }, { id: 'frontoparietal_attention', mean_score: 0.373 }, { id: 'default_mode', mean_score: 0.7125 }],
      timeline: { time_seconds: [0, 1, 2, 3] }, global_scores_by_frame: [0.276, 0.282, 0.292, 0.3227],
    } }] };
    const s = normalizeScore([{ job_id: 'x', model: 'virality_predictor' }, real]);
    expect(s).toMatchObject({ engagement: 33, virality: 44, holdRate: 98, hookStrength: 28, peakSec: 7, brain: { vision: 45.9, sound: 27.7, language: 26.4, attention: 37.3, idle: 71.3 } });
    expect(s.timeline).toEqual([{ t: 0, v: 27.6 }, { t: 1, v: 28.2 }, { t: 2, v: 29.2 }, { t: 3, v: 32.3 }]);
  });
  it('video gợi ý: Engagement cao nhất, hòa thì Virality', () => {
    expect(pickBest([{ file: 'a', score: { engagement: 70, virality: 50 } }, { file: 'b', score: { engagement: 70, virality: 60 } }, { file: 'c', score: null }])).toBe('b');
    expect(pickBest([])).toBeNull();
  });
});

const toolUse = (id, name, input = {}) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: `${HF}${name}`, input }] } });
const toolResult = (id, payload) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: JSON.stringify(payload) }] }] } });

describe('higgsfield stream', () => {
  it('đọc upload_url (dạng thật của media_upload), job id + trạng thái + URL kết quả', () => {
    const up = { uploads: [{ upload_url: 'https://upload.higgsfield.ai/u/x.jpg?sig=1', media_id: U1, content_type: 'image/jpeg', url: 'https://cdn/x.jpg' }] };
    expect(uploadsIn(up)).toEqual([{ mediaId: U1, uploadUrl: 'https://upload.higgsfield.ai/u/x.jpg?sig=1', contentType: 'image/jpeg' }]);
    expect(jobsIn({ jobs: [{ index: 0, job_id: U2, status: 'completed', result: { url: 'https://cdn.higgsfield.ai/a/out.mp4' } }] }))
      .toEqual([{ jobId: U2, status: 'completed', urls: ['https://cdn.higgsfield.ai/a/out.mp4'] }]);
    expect(resultPayload('not json')).toBeNull();
  });
  it('tracker: ghép tool_use ↔ tool_result, gom job qua nhiều lần jobs_wait, bắt unlim_choice', () => {
    const steps = [];
    const t = createStreamTracker({ onStep: (s) => steps.push(s.code) });
    t.onMessage(toolUse('a', 'generate_video', { params: { model: 'kling3_0' } }));
    t.onMessage(toolResult('a', { job_id: U2, status: 'queued' }));
    t.onMessage(toolUse('b', 'jobs_wait'));
    t.onMessage(toolResult('b', { jobs: [{ job_id: U2, status: 'in_progress' }] }));
    t.onMessage(toolResult('b', { jobs: [{ job_id: U2, status: 'completed', video: 'https://cdn/x.mp4' }] }));
    expect(t.jobs()).toEqual([{ jobId: U2, status: 'completed', urls: ['https://cdn/x.mp4'] }]);
    expect(steps).toEqual(['call.generate_video', 'done.generate_video', 'call.jobs_wait', 'done.jobs_wait', 'done.jobs_wait']);
    t.onMessage(toolUse('c', 'generate_image'));
    t.onMessage(toolResult('c', { unlim_choice: { question: '?' } }));
    expect(t.state.unlimChoice).toBe(true);
  });
  it('chữ chạy dần chỉ từ text_delta', () => {
    expect(deltaOf({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Xin' } } })).toBe('Xin');
    expect(deltaOf({ type: 'assistant' })).toBeNull();
  });
});

describe('cast crop', () => {
  const W = 1080;
  const H = 1920;
  const det = (face, person) => ({ w: W, h: H, faces: face ? [face] : [], people: person ? [person] : [] });
  it('chọn frame thấy mặt to + người cao; không mặt = bỏ', () => {
    const small = det([500, 300, 60, 60, 0.9], [400, 250, 300, 900, 0.8]);
    const big = det([450, 300, 200, 200, 0.9], [300, 200, 500, 1600, 0.9]);
    expect(pickFrame([det(null, null), small, big])).toBe(2);
    expect(pickFrame([det(null, null)])).toBe(-1);
  });
  it('3 khung trong ảnh, số chẵn; mặt cận vuông quanh mặt; outfit = phần trên khung toàn thân', () => {
    const b = cropBoxes(det([450, 301, 201, 199, 0.9], [300, 200, 500, 1600, 0.9]));
    for (const box of [b.full, b.outfit, b.face]) {
      expect(box.x % 2 + box.y % 2 + box.w % 2 + box.h % 2).toBe(0);
      expect(box.x + box.w).toBeLessThanOrEqual(W);
      expect(box.y + box.h).toBeLessThanOrEqual(H);
    }
    expect(b.face.w).toBe(b.face.h);
    expect(b.outfit).toMatchObject({ x: b.full.x, y: b.full.y, w: b.full.w });
    expect(b.vision).toBe(true);
    expect(cropBoxes(det(null, null)).vision).toBe(false);
    expect(clampBox([-50, -50, 5000, 5000], W, H)).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
  });
});

const res = (body, type, status = 200) => new Response(body, { status, headers: { 'content-type': type } });

describe('assets', () => {
  it('tải đúng loại; chặn http, sai content-type, quá dung lượng', async () => {
    const dir = await tempDir();
    const got = await download('https://cdn/x', dir, 'image_r1_1', { kind: 'image', fetchImpl: async () => res('PNGDATA', 'image/png') });
    expect(got).toMatchObject({ file: 'image_r1_1.png', bytes: 7 });
    await expect(download('http://cdn/x', dir, 'a', { kind: 'image', fetchImpl: async () => res('x', 'image/png') })).rejects.toThrow(/https/);
    await expect(download('https://cdn/x', dir, 'a', { kind: 'video', fetchImpl: async () => res('x', 'image/png') })).rejects.toThrow(/content type/);
    const big = new Response('x', { headers: { 'content-type': 'image/png', 'content-length': String(1e9) } });
    await expect(download('https://cdn/x', dir, 'a', { kind: 'image', fetchImpl: async () => big })).rejects.toThrow(/too large/);
    expect((await fs.readdir(dir)).filter((f) => f.endsWith('.part'))).toEqual([]);
  });
  it('xuất không ghi đè: thêm _2, _3', async () => {
    const dir = await tempDir();
    const src = path.join(dir, 's.mp4');
    await fs.writeFile(src, 'v');
    const out = path.join(dir, 'out');
    expect(await exportFiles(out, [{ src, name: 'GD_V11_AI_Hook.mp4' }])).toEqual(['GD_V11_AI_Hook.mp4']);
    expect(await exportFiles(out, [{ src, name: 'GD_V11_AI_Hook.mp4' }, { src, name: 'GD_V11_AI_Hook.mp4' }])).toEqual(['GD_V11_AI_Hook_2.mp4', 'GD_V11_AI_Hook_3.mp4']);
    expect(await freeName(out, 'new.png')).toBe('new.png');
  });
});

describe('claudeArgs (F16)', () => {
  const flags = new Set(['--resume', '--include-partial-messages', '--strict-mcp-config', '--model', '--effort', '--disallowedTools', '--settings']);
  it('job phân tích giữ nguyên: strict MCP, không resume', () => {
    const a = claudeArgs({ prompt: 'p', cacheDir: '/c', flags });
    expect(a).toContain('--strict-mcp-config');
    expect(a).not.toContain('--resume');
  });
  it('Hook Lab: resume, chữ chạy, nạp connector, thêm tool được phép', () => {
    const a = claudeArgs({ prompt: 'p', cacheDir: '/c', flags, resume: 'sess', partial: true, useMcp: true, allowTools: ['ToolSearch', `${HF}jobs_wait`] });
    expect(a).not.toContain('--strict-mcp-config');
    expect(a.slice(a.indexOf('--resume'), a.indexOf('--resume') + 2)).toEqual(['--resume', 'sess']);
    expect(a).toContain('--include-partial-messages');
    expect(a.slice(a.indexOf('--allowedTools') + 1, a.indexOf('--allowedTools') + 4)).toEqual(['Read', 'ToolSearch', `${HF}jobs_wait`]);
  });
});

// Dịch vụ đầy đủ với runner giả: mỗi lần gọi trả theo kịch bản (message stream + câu trả lời cuối)
async function studio(script, deps = {}) {
  const root = await tempDir();
  const cacheDir = path.join(root, 'video', '.dramacut');
  const jdir = path.join(cacheDir, 'jobs', 'j1');
  await fs.mkdir(jdir, { recursive: true });
  await fs.writeFile(path.join(jdir, 'hooks.json'), JSON.stringify(JEM));
  const job = { jobId: 'j1', cacheDir, seriesId: 'jem', show: 'JEM', batch: 'Batch02', outDir: path.join(root, 'out', 'JEM_Batch02') };
  const state = { jobId: 'j1', status: 'done', title: 'JEM', show: 'JEM', batch: 'Batch02', createdAt: '2026-11-03T06:28:58.128Z' };
  const queue = { list: () => [state], get: () => ({ job, state }) };
  const events = [];
  const hub = { broadcast: (type, data) => events.push({ type, data }) };
  const castDirPath = path.join(jdir, 'refs', 'cast');
  await fs.mkdir(castDirPath, { recursive: true });
  await fs.writeFile(path.join(castDirPath, 'Jared_full.png'), 'png');
  const cast = { list: async () => [{ who: 'Jared', shots: [{ kind: 'full', file: 'Jared_full.png' }] }], build: async () => [], filePath: (_j, f) => path.join(castDirPath, f) };
  const calls = [];
  const runner = {
    run: async (opts) => {
      calls.push(opts);
      const step = script.shift();
      for (const m of step.messages ?? []) opts.onMessage?.(m);
      return { result: { ok: true, text: step.text }, sessionId: step.sessionId ?? null };
    },
  };
  const puts = [];
  const hookLab = createHookLab({ queue, series: { get: async () => null }, refs: {} });
  const hookgen = createHookGen({
    queue, hub, hookLab, cast, runner,
    connectors: { higgsfield: async () => ({ connected: true }) },
    ...deps,
  });
  return { root, job, hookgen, calls, events, puts, jdir };
}
// Chờ lượt chạy nền (chat / gen) xong thật thay vì đoán thời gian: máy bận vẫn ổn định
async function until(fn, ms = 3000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error('timeout waiting for background run');
}
const runsDone = (hookgen, n) => until(async () => {
  const runs = (await hookgen.get('j1', 'c1')).session.runs;
  return runs.length >= n && runs.slice(0, n).every((r) => ['done', 'error', 'quoted', 'canceled'].includes(r.status));
});

describe('Xưởng hook AI (service)', () => {
  it('mở lần đầu: phương án brief từ hooks.json, chặng Ý tưởng', async () => {
    const { hookgen } = await studio([]);
    const v = await hookgen.get('j1', 'c1');
    expect(v.session.stage).toBe('idea');
    expect(v.session.options).toEqual([expect.objectContaining({ id: 'brief', from: 'brief' })]);
    expect(v.session.prompts.image).toBe(JEM.find((h) => h.hookId === 'c1').prompt);
    expect(v.exportDir).toMatch(/JEM_Batch02\/JEM_V3_E1-3\/AI_Hook$/);
    await expect(hookgen.get('j1', 'a1')).rejects.toThrow(/type C/);
  });

  it('chat: lượt đầu đủ bối cảnh, lượt sau resume; phương án thành thẻ; JSON sai thành tin lỗi', async () => {
    const reply = (t) => `ok\n\`\`\`json\n${JSON.stringify(t)}\n\`\`\``;
    const { hookgen, calls, events } = await studio([
      { text: reply({ reply: 'Hai hướng', options: [{ title: 'Ban công', imagePrompt: 'p', videoPrompt: 'v' }] }), sessionId: 'S1' },
      { text: 'không có json' },
    ]);
    await hookgen.chat('j1', 'c1', { text: 'Cho anh 2 hướng khác', model: 'opus', effort: 'high' });
    await until(() => events.some((e) => e.type === 'hookgen:chat' && e.data.state === 'done'));
    let s = (await hookgen.get('j1', 'c1')).session;
    expect(calls[0]).toMatchObject({ model: 'opus', effort: 'high', partial: true, resume: null });
    expect(calls[0].prompt).toContain('Ý tưởng brief');
    expect(calls[0].prompt).toContain('Jared_full.png');
    expect(s.options.map((o) => o.id)).toEqual(['brief', 'o1']);
    expect(s).toMatchObject({ stage: 'options', claude: { sessionId: 'S1', model: 'opus' } });
    await hookgen.chat('j1', 'c1', { text: 'Sửa', model: 'opus', effort: 'high' });
    await until(() => events.some((e) => e.type === 'hookgen:chat' && e.data.state === 'error'));
    expect(calls[1]).toMatchObject({ resume: 'S1' });
    expect(calls[1].prompt).not.toContain('Ý tưởng brief');
    s = (await hookgen.get('j1', 'c1')).session;
    expect(s.messages.at(-1)).toMatchObject({ role: 'assistant', error: 'BAD_REPLY' });
    expect(events.filter((e) => e.type === 'hookgen:chat').map((e) => e.data.state)).toEqual(['thinking', 'done', 'thinking', 'error']);
    await expect(hookgen.chat('j1', 'c1', { text: 'x', model: 'gpt', effort: 'high' })).rejects.toThrow(/Unknown model/);
  });

  it('gen ảnh: tải ref máy lên (server PUT) → confirm → generate → jobs_wait → tải về; rồi video từ job ảnh; xuất vào batch', async () => {
    const IMG = 'https://cdn.higgsfield.ai/r/start.png';
    const VID = 'https://cdn.higgsfield.ai/r/hook.mp4';
    const { hookgen, calls, jdir, job } = await studio([
      { messages: [toolUse('u', 'media_upload'), toolResult('u', { uploads: [{ upload_url: 'https://upload.higgsfield.ai/x?sig', media_id: U1, content_type: 'image/png' }] })], text: '```json\n{"uploads":[]}\n```' },
      { messages: [toolUse('g', 'generate_image', { params: { model: 'gpt_image_2_6' } }), toolResult('g', { job_id: U2, status: 'queued' }), toolUse('w', 'jobs_wait'), toolResult('w', { jobs: [{ job_id: U2, status: 'completed', url: IMG }] })], text: '```json\n{"jobs":[],"cost":4}\n```' },
      { messages: [toolUse('v', 'generate_video'), toolResult('v', { jobs: [{ job_id: U1, status: 'completed', url: VID }] })], text: '```json\n{"jobs":[]}\n```' },
    ]);
    const fetched = [];
    // fetch toàn cục giả: PUT ảnh ref + tải kết quả
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init = {}) => {
      fetched.push([init.method ?? 'GET', String(url)]);
      if (init.method === 'PUT') return new Response('', { status: 200 });
      return res(String(url).endsWith('.mp4') ? 'MP4' : 'PNG', String(url).endsWith('.mp4') ? 'video/mp4' : 'image/png');
    };
    try {
      const run = await hookgen.generate('j1', 'c1', { kind: 'image', params: { model: 'gpt_image_2_6', count: 1 }, prompt: 'start frame', inputs: ['cast:Jared_full.png'] });
      expect(run.status).toBe('uploading');
      await runsDone(hookgen, 1);
      let s = (await hookgen.get('j1', 'c1')).session;
      const r1 = s.runs[0];
      expect(r1).toMatchObject({ status: 'done', jobIds: [U2], cost: 4 });
      expect(s.uploads).toEqual({ 'Jared_full.png': U1 });
      expect(s.picks.image).toBe(r1.assets[0].file);
      expect(fetched[0]).toEqual(['PUT', 'https://upload.higgsfield.ai/x?sig']);
      expect(calls[1].prompt).toContain(`media_ids ["${U1}"]`);
      expect(calls[1].env).toMatchObject({ MCP_CONNECTION_NONBLOCKING: 'false' });
      expect(calls[1]).toMatchObject({ useMcp: true, model: 'sonnet', effort: 'low' });
      expect(JSON.parse(await fs.readFile(hooksFile(job), 'utf8')).find((h) => h.hookId === 'c1').status).toBe('gen');

      await hookgen.generate('j1', 'c1', { kind: 'video', params: { model: 'kling3_0', duration: 10 }, prompt: 'push in', inputs: [`asset:${r1.assets[0].file}`] });
      await runsDone(hookgen, 2);
      expect(calls[2].prompt).toContain(`"start_image","value":"${U2}"`);
      s = (await hookgen.get('j1', 'c1')).session;
      expect(s.runs[1]).toMatchObject({ status: 'done', kind: 'video' });

      const out = await hookgen.export('j1', 'c1');
      expect(out.files).toEqual(['JEM_V3_E1_3_AI_Hook_start.png', 'JEM_V3_E1_3_AI_Hook.mp4']);
      expect(out.dir).toMatch(/out\/JEM_Batch02\/JEM_V3_E1-3\/AI_Hook$/);
      // Thư mục khác (tạo thư mục con theo creative) → ghi vào đó, nhớ vào danh sách gần đây
      const custom = path.join(jdir, 'my out');
      const patched = await hookgen.patch('j1', 'c1', { exportTarget: { mode: 'custom', dir: custom, sub: true } });
      expect(patched.recentDirs).toEqual([custom]);
      const toCustom = await hookgen.export('j1', 'c1');
      expect(toCustom.dir).toBe(path.join(custom, 'JEM_V3_E1-3'));
      expect(await fs.readdir(toCustom.dir)).toEqual(['JEM_V3_E1_3_AI_Hook.mp4', 'JEM_V3_E1_3_AI_Hook_start.png']);
      await expect(hookgen.patch('j1', 'c1', { exportTarget: { mode: 'custom', dir: 'relative/x' } })).rejects.toThrow(/absolute/);
      await hookgen.patch('j1', 'c1', { exportTarget: { mode: 'batch' } });
      const again = await hookgen.export('j1', 'c1');
      expect(again.files).toEqual(['JEM_V3_E1_3_AI_Hook_start_2.png', 'JEM_V3_E1_3_AI_Hook_2.mp4']);
      expect(JSON.parse(await fs.readFile(hooksFile(job), 'utf8')).find((h) => h.hookId === 'c1')).toMatchObject({ status: 'done', used: true });
      expect(jdir).toBeTruthy();
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('chấm điểm: chấm bằng job_id video Higgsfield, điểm lấy từ kết quả thô, gợi ý video tốt nhất; >15s bị chặn', async () => {
    const durs = { 'video_r1_1.mp4': 10, 'video_r1_2.mp4': 9.8, 'video_r2_1.mp4': 22 };
    const { hookgen, calls, job } = await studio([
      { messages: [toolUse('a', 'virality_predictor'), toolResult('a', { job_id: U1, status: 'completed', metrics: { engagement_score: 0.64, virality: 0.5 } })], text: '```json\n{"job_id":"x","metrics":{}}\n```' },
      { messages: [toolUse('b', 'virality_predictor'), toolResult('b', { job_id: U2, status: 'completed', metrics: { engagement_score: 0.81, virality: 0.7, peak_sec: 1.5 } })], text: '```json\n{"job_id":"y","metrics":{}}\n```' },
    ], { probe: async (f) => ({ dur: durs[path.basename(f)] ?? null }) });
    // Hai video đã gen (có job_id Higgsfield) + một video 22s
    const s0 = (await hookgen.get('j1', 'c1')).session;
    const video = (id, files) => ({ id, kind: 'video', status: 'done', params: {}, prompt: 'x', inputs: [], jobIds: [], assets: files.map(([file, jobId]) => ({ file, kind: 'video', jobId })), cost: null, error: null, steps: [], startedAt: 't', finishedAt: 't' });
    await fs.mkdir(path.dirname(sessionFile(job, 'c1')), { recursive: true });
    await fs.writeFile(sessionFile(job, 'c1'), JSON.stringify({ ...s0, runs: [video('r1', [['video_r1_1.mp4', U1], ['video_r1_2.mp4', U2]]), video('r2', [['video_r2_1.mp4', U1]])] }));

    await expect(hookgen.score('j1', 'c1', { files: ['video_r2_1.mp4'] })).rejects.toThrow(/longer than 15s/);
    await expect(hookgen.score('j1', 'c1', { files: ['nope.mp4'] })).rejects.toThrow(/Unknown video/);
    const runs = await hookgen.score('j1', 'c1', { files: ['video_r1_1.mp4', 'video_r1_2.mp4'] });
    expect(runs.map((r) => [r.kind, r.status])).toEqual([['score', 'generating'], ['score', 'generating']]);
    await until(async () => (await hookgen.get('j1', 'c1')).session.scoreBest != null);
    const s = (await hookgen.get('j1', 'c1')).session;
    const scored = s.runs.filter((r) => r.kind === 'score');
    expect(scored.map((r) => r.score.engagement)).toEqual([64, 81]);
    expect(scored[1].score.peakSec).toBe(1.5);
    expect(s.scoreBest).toBe('video_r1_2.mp4');
    expect(calls[0].prompt).toContain(`"medias":[{"role":"video","id":"${U1}"}]`);
    expect(calls[0].allowTools).toContain(`${HF}virality_predictor`);
    expect(calls).toHaveLength(2);
  });

  it('gen lỗi nsfw → lượt lỗi có mã; video thiếu ảnh khởi đầu → 400; Higgsfield chưa nối → 409', async () => {
    const { hookgen } = await studio([
      { messages: [toolUse('g', 'generate_image'), toolResult('g', { job_id: U2, status: 'nsfw' })], text: '```json\n{"jobs":[],"error":"nsfw"}\n```' },
    ]);
    await hookgen.generate('j1', 'c1', { kind: 'image', params: { model: 'nano_banana_pro' }, prompt: 'x' });
    await runsDone(hookgen, 1);
    expect((await hookgen.get('j1', 'c1')).session.runs[0]).toMatchObject({ status: 'error', error: 'GEN_NSFW' });
    await expect(hookgen.generate('j1', 'c1', { kind: 'video', params: { model: 'kling3_0' }, prompt: 'x' })).rejects.toThrow(/start image/);
    const { job } = await studio([]);
    const off = createHookGen({ queue: { get: () => ({ job }) }, hub: { broadcast() {} }, hookLab: { patch: async () => null }, cast: { list: async () => [] }, runner: {}, connectors: { higgsfield: async () => ({ connected: false }) } });
    await expect(off.generate('j1', 'c1', { kind: 'image', params: { model: 'nano_banana_pro' }, prompt: 'x' })).rejects.toThrow(/not connected/);
  });

  it('Claude từ chối gửi prompt (không gọi tool) → lỗi GEN_REFUSED kèm lý do; báo giá không có giá → QUOTE_EMPTY', async () => {
    const { hookgen } = await studio([
      { text: 'Không gửi.\n```json\n{"cost":null,"jobs":[],"error":"Prompt vượt luật an toàn hook C"}\n```' },
      { messages: [toolUse('q', 'generate_image'), toolResult('q', { ok: true })], text: '```json\n{"cost":null,"jobs":[],"error":null}\n```' },
    ]);
    await hookgen.generate('j1', 'c1', { kind: 'image', params: { model: 'nano_banana_pro' }, prompt: 'x', quote: true });
    await runsDone(hookgen, 1);
    const [r1] = (await hookgen.get('j1', 'c1')).session.runs;
    expect(r1).toMatchObject({ status: 'error', error: 'GEN_REFUSED' });
    expect(r1.steps.at(-1).detail).toMatch(/luật an toàn/);
    await hookgen.generate('j1', 'c1', { kind: 'image', params: { model: 'nano_banana_pro' }, prompt: 'x', quote: true });
    await runsDone(hookgen, 2);
    expect((await hookgen.get('j1', 'c1')).session.runs[1]).toMatchObject({ status: 'error', error: 'QUOTE_EMPTY' });
  });
});

describe.runIf(hasFfmpeg)('ảnh ref nhân vật (ffmpeg thật, Vision giả)', () => {
  it('9 frame quanh ref, chọn frame Vision chấm cao nhất, cắt 3 ảnh đúng khung; chọn lại frame t thì lấy đúng 1 frame', async () => {
    const root = await tempDir();
    const video = path.join(root, 'video');
    await fs.mkdir(video, { recursive: true });
    await fs.rename(makeClip(root), path.join(video, '2.mp4'));
    const job = { jobId: 'j1', cacheDir: path.join(video, '.dramacut') };
    const series = { get: async () => ({ videoDir: video, episodes: [{ label: 'E2', file: '2.mp4', fps: [24, 1], dur: 4.2 }] }) };
    const seen = [];
    // Frame thứ 3 có mặt + người rõ nhất
    const detect = async (files) => {
      seen.push(files.length);
      return files.map((_f, i) => ({ w: 144, h: 256, faces: i === 2 ? [[50, 40, 40, 40, 0.9]] : [], people: i === 2 ? [[30, 20, 80, 220, 0.9]] : [] }));
    };
    const cast = createCast({ series, detect });
    const hook = { refs: [{ who: 'Jared (mặt nạ bạc)', ep: 'E2', t: 2 }, { who: 'Jared (mặt nạ bạc)', ep: 'E2', t: 3 }] };
    const list = await cast.build(job, hook);
    expect(seen).toEqual([8]);
    expect(list).toEqual([expect.objectContaining({ who: 'Jared (mặt nạ bạc)', slug: 'Jared_mat_na_bac', vision: true, built: true, t: 1 })]);
    const dims = async (f) => (await sharp(cast.filePath(job, f)).metadata());
    expect(await dims('Jared_mat_na_bac_face.png')).toMatchObject({ width: 768, height: 768 });
    expect((await dims('Jared_mat_na_bac_full.png')).height).toBeGreaterThan((await dims('Jared_mat_na_bac_outfit.png')).height);
    const again = await cast.build(job, hook, { who: 'Jared (mặt nạ bạc)', t: 3.5 });
    expect(seen).toEqual([8, 1]);
    expect(again[0].t).toBe(3.5);
    await expect(cast.build(job, hook, { who: 'Ai đó' })).rejects.toThrow(/Unknown character/);
  });
});
