// Hook Lab (F10): đọc hooks.json của mọi job đã có plan, lưu trạng thái Kanban / tag / đã dùng / loại cảnh vào
// đúng hooks.json đó, xuất ảnh ref (PNG full-res) và ghi tài liệu hook vào batch đã xuất.
// Ghi nối tiếp theo job; job đang chạy (Claude có thể ghi lại hooks.json) thì không cho sửa.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { readJson, writeJsonAtomic } from '../../store.js';
import { HttpError } from '../../http-error.js';
import { jobDir } from '../pipeline/job-state.js';
import { guessScene } from './scene.js';
import { REF_WINDOW, episodeSource, refName, refsDir } from './refs.js';
import { hookDocFiles } from './docs.js';
import { readEpisode } from '../analyze/episode-file.js';
import { writeBuild } from '../builder/index.js';

const EDITABLE = ['done', 'review'];
const ajv = new Ajv({ allErrors: true });
ajv.addSchema(createRequire(import.meta.url)('../../schemas/hooks.schema.json'));
const validatePatch = ajv.compile({ $ref: 'hooks#/definitions/patch' });

export const hooksFile = (job) => path.join(jobDir(job), 'hooks.json');
// Cùng file export.js ghi (không import để khỏi vòng phụ thuộc export.js ↔ hooks)
const exportsFile = (job) => path.join(jobDir(job), 'exports.json');
const exists = (p) => fs.access(p).then(() => true, () => false);

// Giá trị mặc định cho mục Claude không ghi (A/B không có status/tag)
export function normalizeHook(hook) {
  const ab = hook.type === 'A' || hook.type === 'B';
  return {
    ...hook,
    status: hook.status ?? 'idea',
    used: Boolean(hook.used),
    ...(ab ? { scene: hook.scene ?? guessScene(hook.why), sceneGuess: !hook.scene } : {}),
    refs: hook.refs ?? [],
  };
}

// Batch đầy đủ xuất gần nhất của job (chỉ xuất hook không có loại C) còn trên đĩa
export async function latestBatch(job) {
  const { data } = await readJson(exportsFile(job));
  const list = Array.isArray(data) ? data.filter((e) => !e.hooksOnly && !e.parts) : [];
  for (const e of list.reverse()) if (await exists(e.dir)) return e.dir;
  return null;
}

export async function readHooks(job) {
  const { data, corrupt } = await readJson(hooksFile(job));
  if (corrupt) throw new HttpError(422, 'HOOKS_CORRUPT', 'hooks.json is not valid JSON');
  return Array.isArray(data) ? data : [];
}

export function createHookLab({ queue, series, refs }) {
  const chains = new Map();
  const serial = (jobId, fn) => {
    const next = (chains.get(jobId) ?? Promise.resolve()).then(fn, fn);
    chains.set(jobId, next.catch(() => {}));
    return next;
  };

  function jobOf(jobId) {
    const { job, state } = queue.get(jobId);
    return { job, state };
  }

  function editable(jobId) {
    const { job, state } = jobOf(jobId);
    if (!EDITABLE.includes(state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${state.status}`);
    return job;
  }

  // Ảnh ref đã xuất (PNG trong jobs/<id>/refs/) để thẻ đánh dấu; A/B kèm file + fps tập nguồn để player phát thẳng.
  // Mỗi ref kèm fps + thời lượng tập: chọn lại frame đi đúng từng frame gốc (tập 50/60 fps, nợ F10)
  async function withRefFiles(job, hook) {
    const refsOut = await Promise.all(hook.refs.map(async (r) => {
      const src = await sourceOf(job, r.ep).catch(() => null);
      return { ...r, file: (await exists(path.join(refsDir(job), refName(r)))) ? refName(r) : null, fps: src?.fps ?? null, dur: src?.dur ?? null };
    }));
    let media = null;
    if (hook.source?.ep) {
      try {
        const src = await sourceOf(job, hook.source.ep);
        media = { path: src.file, fps: src.fps };
      } catch {
        media = null;
      }
    }
    return { ...hook, jobId: job.jobId, refs: refsOut, ...(hook.source ? { media } : {}) };
  }

  async function list() {
    const states = queue.list().filter((s) => EDITABLE.includes(s.status));
    const jobs = [];
    const hooks = [];
    for (const s of states) {
      const { job } = jobOf(s.jobId);
      let items;
      try {
        items = await readHooks(job);
      } catch {
        // hooks.json hỏng của một job không làm mất cả bảng
        jobs.push({ jobId: job.jobId, title: s.title, show: s.show, batch: s.batch, seriesId: job.seriesId, createdAt: s.createdAt, batchDir: null, corrupt: true });
        continue;
      }
      if (!items.length) continue;
      jobs.push({ jobId: job.jobId, title: s.title, show: s.show, batch: s.batch, seriesId: job.seriesId, createdAt: s.createdAt, batchDir: await latestBatch(job) });
      hooks.push(...(await Promise.all(items.map((h) => withRefFiles(job, normalizeHook(h))))));
    }
    return { jobs, hooks };
  }

  // Sửa một hook trong hooks.json, giữ nguyên mọi trường khác Claude đã ghi
  async function update(jobId, hookId, fn) {
    return serial(jobId, async () => {
      const job = editable(jobId);
      const items = await readHooks(job);
      const i = items.findIndex((h) => h.hookId === hookId);
      if (i < 0) throw new HttpError(404, 'HOOK_NOT_FOUND', `Unknown hook ${hookId}`);
      const extra = await fn(items[i], job);
      await writeJsonAtomic(hooksFile(job), items);
      return { hook: await withRefFiles(job, normalizeHook(items[i])), ...extra };
    });
  }

  async function patch(jobId, hookId, body) {
    if (!validatePatch(body)) throw new HttpError(400, 'VALIDATION', 'Invalid hook patch', { errors: validatePatch.errors });
    return update(jobId, hookId, async (hook) => {
      Object.assign(hook, body);
      if (hook.type !== 'C') delete hook.tag;
      if (hook.type === 'C') delete hook.scene;
    });
  }

  // scenes (nếu tập đã đo) để chọn frame nét cho ảnh ref không lấn sang shot khác
  async function sourceOf(job, label) {
    const src = episodeSource(await series.get(job.seriesId), label);
    const ep = job.cacheDir ? await readEpisode(job.cacheDir, label) : null;
    return { ...src, scenes: ep?.scenes ?? [] };
  }

  // Ảnh xem trước 270px của tập @ giây (thẻ, chọn lại frame)
  async function frame(jobId, label, t) {
    const { job } = jobOf(jobId);
    return refs.preview(job, await sourceOf(job, label), t);
  }

  // Xuất PNG của một ref (index) hoặc mọi ref của hook; t: chọn lại frame trong ±3s quanh thời điểm Claude chọn
  function exportRefs(jobId, hookId, { index, t } = {}) {
    return update(jobId, hookId, async (hook, job) => {
      const all = hook.refs ?? [];
      const picks = index == null ? all.map((_, k) => k) : [index];
      if (!picks.length || picks.some((k) => !Number.isInteger(k) || !all[k])) throw new HttpError(400, 'REF_NOT_FOUND', 'Unknown ref');
      if (t != null) {
        const ref = all[index];
        const base = ref.t0 ?? ref.t;
        if (index == null || !Number.isFinite(t) || Math.abs(t - base) > REF_WINDOW + 1e-6) throw new HttpError(400, 'BAD_TIME', `Pick within ±${REF_WINDOW}s`);
        ref.t0 = base;
        ref.t = Number(t.toFixed(3));
      }
      const batchDir = await latestBatch(job);
      const files = [];
      for (const k of picks) {
        const out = await refs.exportPng(job, await sourceOf(job, all[k].ep), all[k]);
        if (batchDir) {
          await fs.mkdir(path.join(batchDir, '_Refs'), { recursive: true });
          await fs.copyFile(out, path.join(batchDir, '_Refs', path.basename(out)));
        }
        files.push(path.basename(out));
      }
      return { files, batchDir };
    });
  }

  // Ghi <V>_Hook.md + _Docs/<SHOW>_Hook_Ideas.md vào batch đã xuất (Xuất ở Studio cũng tự ghi, xem export.js)
  async function writeDocs(jobId) {
    return serial(jobId, async () => {
      const { job, state } = jobOf(jobId);
      const batchDir = await latestBatch(job);
      if (!batchDir) throw new HttpError(409, 'NOT_EXPORTED', 'Export the batch in Studio first');
      const files = hookDocFiles({ show: job.show ?? state.show, batch: job.batch ?? state.batch, hooks: (await readHooks(job)).map(normalizeHook) });
      await writeBuild(batchDir, files);
      return { dir: batchDir, files: files.map((f) => f.rel) };
    });
  }

  return { list, patch, frame, exportRefs, writeDocs };
}

// Cho export.js: tài liệu hook + PNG ref đã xuất của job, chép vào batch lúc Xuất (không có hooks.json → không gì)
export async function hookExtras(job, { show, batch }) {
  const hooks = (await readHooks(job).catch(() => [])).map(normalizeHook);
  const docs = hookDocFiles({ show, batch, hooks });
  // Chỉ PNG của thời điểm đang chọn (ảnh của lần chọn cũ vẫn nằm trong jobs/<id>/refs/ nhưng không giao)
  const names = [...new Set(hooks.flatMap((h) => h.refs.map(refName)))];
  const files = names.map((n) => path.join(refsDir(job), n));
  return { docs, refs: (await Promise.all(files.map(async (f) => ((await exists(f)) ? f : null)))).filter(Boolean) };
}
