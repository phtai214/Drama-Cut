// Session của Xưởng hook AI (F16): một file JSON mỗi hook C, ghi nguyên tử, mỗi hook một hàng đợi ghi.
// Lần đầu mở tạo từ brief Claude đã viết trong hooks.json (phương án "brief"). Server khởi động lại giữa lượt gen
// → lượt đó thành "interrupted" (Higgsfield vẫn có thể đã chạy: user bấm Kiểm tra lại theo jobId).
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { readJson, writeJsonAtomic, createQueue } from '../../store.js';
import { HttpError } from '../../http-error.js';
import { jobDir } from '../pipeline/job-state.js';
import { DEFAULT_TASKS } from '../jobs/claude-tasks.js';
import { DEFAULT_MODEL, defaultParams, modelOf } from './catalog.js';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(createRequire(import.meta.url)('../../schemas/hookgen.schema.json'));
const LIVE = ['quoting', 'uploading', 'generating', 'downloading'];

export const sessionDir = (job, hookId) => path.join(jobDir(job), 'hookgen', hookId);
export const sessionFile = (job, hookId) => path.join(sessionDir(job, hookId), 'session.json');
export const assetsDir = (job, hookId) => path.join(sessionDir(job, hookId), 'assets');

// Phương án đầu tiên = brief Claude viết lúc chạy job (idea + beats + prompt start frame)
export function briefOption(hook) {
  return {
    id: 'brief',
    title: hook.title ?? hook.output,
    idea: [hook.idea, hook.startFrame].filter(Boolean).join('\n'),
    beats: hook.beats ?? [],
    imagePrompt: hook.prompt ?? '',
    videoPrompt: (hook.beats ?? []).join(' '),
    from: 'brief',
  };
}

export function initialSession(job, hook) {
  const brief = briefOption(hook);
  return {
    version: 1,
    jobId: job.jobId,
    hookId: hook.hookId,
    stage: 'idea',
    claude: { sessionId: null, model: DEFAULT_TASKS.ai.model, effort: DEFAULT_TASKS.ai.effort },
    messages: [],
    options: [brief],
    chosen: 'brief',
    prompts: { image: brief.imagePrompt, video: brief.videoPrompt },
    gen: {
      image: { model: DEFAULT_MODEL.image, ...defaultParams(modelOf(DEFAULT_MODEL.image)) },
      video: { model: DEFAULT_MODEL.video, ...defaultParams(modelOf(DEFAULT_MODEL.video)) },
    },
    runs: [],
    picks: { image: null, video: null },
    uploads: {},
    exports: [],
  };
}

export function createSessionStore() {
  const queues = new Map();
  const queueOf = (key) => {
    if (!queues.has(key)) queues.set(key, createQueue());
    return queues.get(key);
  };
  // Lượt đang chạy trong tiến trình này (để nhận ra lượt mồ côi sau khi server khởi động lại)
  const live = new Set();

  async function read(job, hook) {
    const { data, corrupt } = await readJson(sessionFile(job, hook.hookId));
    if (corrupt) throw new HttpError(422, 'SESSION_CORRUPT', 'session.json is not valid JSON');
    const s = data ?? initialSession(job, hook);
    for (const r of s.runs) {
      if (LIVE.includes(r.status) && !live.has(r.id)) Object.assign(r, { status: 'interrupted', finishedAt: r.finishedAt ?? null });
    }
    return s;
  }

  async function write(job, s) {
    if (!validate(s)) throw new HttpError(500, 'SESSION_INVALID', 'Invalid session', { errors: validate.errors });
    await writeJsonAtomic(sessionFile(job, s.hookId), s);
    return s;
  }

  return {
    get: (job, hook) => read(job, hook),
    // fn(session) sửa tại chỗ (có thể async); ghi lại và trả session mới. Cùng hook thì xếp hàng.
    update: (job, hook, fn) => queueOf(`${job.jobId}/${hook.hookId}`)(async () => {
      const s = await read(job, hook);
      await fn(s);
      return write(job, s);
    }),
    markLive: (runId, on) => (on ? live.add(runId) : live.delete(runId)),
  };
}
