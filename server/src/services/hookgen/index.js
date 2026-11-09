// Xưởng hook AI (F16): ghép session + chat + gen + ảnh ref nhân vật + xuất cho từng hook C.
// Trạng thái hook trong hooks.json tự đi theo: bắt đầu gen → "gen", xuất xong → "done" + đã dùng.
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { jobDir } from '../pipeline/job-state.js';
import { readHooks, normalizeHook, latestBatch } from '../hooks/index.js';
import { asciiSlug } from '../export-hooks.js';
import { createClaudeRunner } from '../claude-runner.js';
import { createConnectors } from './connectors.js';
import { createSessionStore } from './session-store.js';
import { createChat } from './chat.js';
import { createGenerator } from './generate.js';
import { createScorer } from './virality.js';
import { createPricing } from './pricing.js';
import { createProbe } from '../probe.js';
import { exportFiles } from './assets.js';
import { DEFAULT_TARGET, ensureWritable, normalizeTarget, pushRecent, targetInfo } from './export-target.js';
import { CATALOG, KINDS, normalizeParams } from './catalog.js';
import { MODELS, EFFORTS } from '../jobs/claude-tasks.js';

const STAGES = ['idea', 'options', 'image', 'video', 'score', 'export'];
const MAX_PROMPT = 6000;

export function createHookGen({ queue, hub, hookLab, cast, reveal = async () => {}, runner = createClaudeRunner(), connectors = createConnectors(), store = createSessionStore(), probe = createProbe(), dataDir = null, prewarm = false }) {
  // Kiểm Higgsfield sẵn lúc server chạy (`claude mcp list` mất 10–40s): bấm Gen lần đầu không phải chờ
  if (prewarm) connectors.higgsfield().catch(() => {});
  async function ctx(jobId, hookId) {
    const { job } = queue.get(jobId);
    const hook = (await readHooks(job)).map(normalizeHook).find((h) => h.hookId === hookId);
    if (!hook) throw new HttpError(404, 'NOT_FOUND', 'Hook not found');
    if (hook.type !== 'C') throw new HttpError(400, 'NOT_AI_HOOK', 'Only AI hooks (type C) have a studio');
    return { job, hook };
  }
  const cwdOf = (job) => jobDir(job);
  // Ảnh ref cho Claude đọc: đường dẫn tuyệt đối từng nhân vật
  const castOf = async (job, hook) => (await cast.list(job, hook)).map((c) => ({ who: c.who, files: c.shots.filter((s) => s.file).map((s) => cast.filePath(job, s.file)) }));
  const chat = createChat({ runner, store, hub, castOf, cwdOf });
  const gen = createGenerator({ runner, store, hub, connectors, cwdOf, castFile: async (job, name) => cast.filePath(job, name) });
  const pricing = createPricing({ runner, connectors, cwd: dataDir ?? process.cwd(), file: dataDir ? path.join(dataDir, 'hookgen-pricing.json') : null });
  const scorer = createScorer({ runner, store, hub, connectors, probe, cwdOf, assetPath: gen.assetPath });

  async function exportDir(job, hook) {
    return path.join((await latestBatch(job)) ?? job.outDir, hook.output, 'AI_Hook');
  }

  // Đánh dấu trạng thái hook (không làm hỏng lượt gen nếu job đang không sửa được)
  const markHook = (job, hook, body) => hookLab.patch(job.jobId, hook.hookId, body).catch(() => null);

  async function view({ job, hook }) {
    let session = await store.get(job, hook);
    // Server khởi động lại giữa lượt chat: tin của editor không có trả lời → ghi tin lỗi "bị ngắt" để gửi lại
    if (!chat.busy(job, hook) && session.messages.at(-1)?.role === 'user') {
      session = await store.update(job, hook, (st) => {
        if (st.messages.at(-1)?.role === 'user') st.messages.push({ id: `m${Date.now().toString(36)}`, role: 'assistant', text: '', error: 'interrupted', at: new Date().toISOString() });
      });
    }
    const defDir = await exportDir(job, hook);
    // exportDir: thư mục batch mặc định; exportTo: thư mục sẽ ghi thật theo lựa chọn (kèm cảnh báo ngoài ASCII)
    return { session, hook, cast: await cast.list(job, hook), chatBusy: chat.busy(job, hook), scoreBusy: scorer.busy(job, hook), exportDir: defDir, exportTo: targetInfo(session.exportTarget ?? DEFAULT_TARGET, defDir, hook) };
  }

  return {
    catalog: () => ({ models: CATALOG, claude: { models: MODELS, efforts: EFFORTS } }),
    // Bảng giá credit theo model + tham số (kéo thời lượng thấy giá ngay)
    async pricing(body = {}) {
      const kind = KINDS.includes(body.kind) ? body.kind : null;
      const norm = kind && normalizeParams(kind, body.params?.model, body.params ?? {});
      if (!norm) throw new HttpError(400, 'VALIDATION', 'Unknown model');
      return pricing.table(norm);
    },
    connectors: (opts) => connectors.higgsfield(opts),
    get: async (jobId, hookId) => view(await ctx(jobId, hookId)),

    async chat(jobId, hookId, body) {
      return chat.send(await ctx(jobId, hookId), body ?? {});
    },
    async cancelChat(jobId, hookId) {
      return chat.cancel(await ctx(jobId, hookId));
    },

    // Chọn phương án → prompt ảnh + video lấy từ phương án, sang chặng Ảnh khởi đầu
    async choose(jobId, hookId, optionId) {
      const c = await ctx(jobId, hookId);
      return store.update(c.job, c.hook, (s) => {
        const o = s.options.find((x) => x.id === optionId);
        if (!o) throw new HttpError(404, 'NOT_FOUND', 'Option not found');
        Object.assign(s, { chosen: o.id, prompts: { image: o.imagePrompt, video: o.videoPrompt || s.prompts.video }, stage: 'image' });
      });
    },

    // Sửa tay: chặng, prompt, cài đặt gen, ảnh/video đang chọn, model Claude
    async patch(jobId, hookId, body = {}) {
      const c = await ctx(jobId, hookId);
      return store.update(c.job, c.hook, (s) => {
        if (body.stage != null) {
          if (!STAGES.includes(body.stage)) throw new HttpError(400, 'VALIDATION', 'Unknown stage');
          s.stage = body.stage;
        }
        for (const k of KINDS) {
          if (typeof body.prompts?.[k] === 'string') s.prompts[k] = body.prompts[k].slice(0, MAX_PROMPT);
          if (body.gen?.[k]) {
            const norm = normalizeParams(k, body.gen[k].model, body.gen[k]);
            if (!norm) throw new HttpError(400, 'VALIDATION', `Unknown ${k} model`);
            s.gen[k] = norm;
          }
          if (body.picks && k in body.picks) {
            const file = body.picks[k];
            if (file !== null && !s.runs.some((r) => r.kind === k && r.assets.some((a) => a.file === file))) throw new HttpError(400, 'VALIDATION', 'Unknown asset');
            s.picks[k] = file;
          }
        }
        // Nơi xuất: batch (mặc định) hoặc thư mục khác user chọn; thư mục khác vào danh sách gần đây
        if (body.exportTarget) {
          s.exportTarget = normalizeTarget(body.exportTarget);
          if (s.exportTarget.mode === 'custom') s.recentDirs = pushRecent(s.recentDirs, s.exportTarget.dir);
        }
        if (body.claude) {
          if (!MODELS.includes(body.claude.model) || !EFFORTS.includes(body.claude.effort)) throw new HttpError(400, 'VALIDATION', 'Unknown model or effort');
          Object.assign(s.claude, { model: body.claude.model, effort: body.claude.effort });
        }
      });
    },

    async generate(jobId, hookId, body = {}) {
      const c = await ctx(jobId, hookId);
      const run = await gen.start(c, body);
      if (!body.quote && c.hook.status === 'idea') await markHook(c.job, c.hook, { status: 'gen' });
      return run;
    },
    async cancelRun(jobId, hookId) {
      return gen.cancel(await ctx(jobId, hookId));
    },

    // Chấm điểm video bằng Virality Predictor (F16 đợt 2)
    async score(jobId, hookId, body = {}) {
      return scorer.start(await ctx(jobId, hookId), body);
    },
    async cancelScore(jobId, hookId) {
      return scorer.cancel(await ctx(jobId, hookId));
    },

    // Ảnh nhân vật (chọn lại frame, dựng lại 3 ảnh)
    async recast(jobId, hookId, body = {}) {
      const c = await ctx(jobId, hookId);
      return cast.build(c.job, c.hook, body);
    },

    // Mở thư mục đã xuất gần nhất trong Finder (chỉ thư mục tool tự ghi, không nhận đường dẫn từ web)
    async reveal(jobId, hookId) {
      const c = await ctx(jobId, hookId);
      const last = (await store.get(c.job, c.hook)).exports.at(-1);
      if (!last) throw new HttpError(409, 'NOTHING_TO_EXPORT', 'Nothing exported yet');
      await reveal(last.dir);
      return { ok: true };
    },

    async castFile(jobId, hookId, file) {
      const c = await ctx(jobId, hookId);
      if (!/^[A-Za-z0-9_.-]+$/.test(file)) throw new HttpError(400, 'VALIDATION', 'Bad file name');
      return cast.filePath(c.job, file);
    },

    async assetFile(jobId, hookId, file) {
      const c = await ctx(jobId, hookId);
      if (!/^[A-Za-z0-9_.-]+$/.test(file)) throw new HttpError(400, 'VALIDATION', 'Bad file name');
      return gen.assetPath(c.job, c.hook, file);
    },

    // Chép ảnh khởi đầu + video đang chọn vào <batch>/<V>/AI_Hook/, tên ASCII, không ghi đè
    async export(jobId, hookId) {
      const c = await ctx(jobId, hookId);
      const s = await store.get(c.job, c.hook);
      if (!s.picks.video && !s.picks.image) throw new HttpError(409, 'NOTHING_TO_EXPORT', 'Generate and pick a result first');
      const base = asciiSlug(c.hook.output, 8, 'AI_Hook');
      const items = [];
      for (const k of ['image', 'video']) {
        const file = s.picks[k];
        if (file) items.push({ src: gen.assetPath(c.job, c.hook, file), name: `${base}_AI_Hook${k === 'image' ? '_start' : ''}${path.extname(file)}` });
      }
      const { dir } = targetInfo(s.exportTarget ?? DEFAULT_TARGET, await exportDir(c.job, c.hook), c.hook);
      await ensureWritable(dir);
      const files = await exportFiles(dir, items);
      const session = await store.update(c.job, c.hook, (st) => {
        st.exports.push({ at: new Date().toISOString(), dir, files });
        st.stage = 'export';
      });
      await markHook(c.job, c.hook, { status: 'done', used: true });
      hub.broadcast('hookgen:exported', { jobId, hookId, dir, files });
      return { dir, files, session };
    },
  };
}
