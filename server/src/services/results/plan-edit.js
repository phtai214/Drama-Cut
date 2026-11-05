// Studio sửa plan (F09): web gửi phần sửa được (bodies, outputs, sub) kèm rev đang cầm; server ghép vào plan.json,
// tự thêm clip của tập mới chèn vào, kiểm cấu trúc rồi ghi nguyên tử. Lần sửa đầu giữ bản Claude ở plan.claude.json.
// Lỗi nghiệp vụ (body ngắn, tập đi lùi…) không chặn lưu (editor đang sửa dở), chỉ chặn lúc Xuất.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';
import { HttpError } from '../../http-error.js';
import { validatePlan } from '../plan-validate.js';
import { originalPlanFile, planFile, planRev } from './index.js';

const EDITABLE_STATUS = ['done', 'review'];
const sameFps = (a, b) => a && b && a[0] * b[1] === b[0] * a[1];

const segsOf = (bodies, outputs) => [
  ...Object.values(bodies ?? {}).flat(),
  ...(outputs ?? []).flatMap((o) => [...(o.hook?.segments ?? []), ...(o.segments ?? [])]),
];

// hub: báo tab khác đang mở cùng job (SSE plan-saved) để tự tải lại thay vì sửa trên bản cũ (nợ F09)
export function createPlanEdit({ results, series, hub = null }) {
  // Mỗi job một hàng đợi ghi: hai lần lưu sát nhau không đè lẫn nhau
  const chains = new Map();
  const serial = (jobId, fn) => {
    const next = (chains.get(jobId) ?? Promise.resolve()).then(fn, fn);
    chains.set(jobId, next.catch(() => {}));
    return next;
  };

  const announce = (jobId, model) => {
    hub?.broadcast('plan-saved', { jobId, rev: model.rev });
    return model;
  };

  async function editable(jobId) {
    const { job, state, plan } = await results.source(jobId);
    if (!EDITABLE_STATUS.includes(state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${state.status}`);
    if (!plan) throw new HttpError(404, 'PLAN_NOT_FOUND', 'Plan missing or corrupt');
    return { job, plan };
  }

  // Clip của tập chưa có trong plan: lấy từ episodes/Ex.json (srt, frames) + series.json (realtime)
  async function addClips(job, plan) {
    const missing = [...new Set(segsOf(plan.bodies, plan.outputs).map(([c]) => c))].filter((c) => !plan.clips[c]);
    if (!missing.length) return;
    const s = await series.get(job.seriesId);
    for (const file of missing) {
      const sep = s.episodes?.find((e) => e.file === file && e.label && !e.branch);
      if (!sep) throw new HttpError(400, 'CLIP_UNKNOWN', `Unknown episode file ${file}`, { clip: file });
      const { data: ep } = await readJson(path.join(job.cacheDir, 'episodes', `${sep.label}.json`));
      if (!ep?.frames) throw new HttpError(400, 'EPISODE_NOT_ANALYZED', `${sep.label} has not been analyzed`, { clip: file });
      // Whisper ghi srtFile tương đối với .dramacut, SRT gốc là đường dẫn tuyệt đối
      const srt = ep.srtFile && (path.isAbsolute(ep.srtFile) ? ep.srtFile : path.join(job.cacheDir, ep.srtFile));
      plan.clips[file] = {
        ...(srt ? { srt } : {}),
        dur: ep.dur, frames: ep.frames, label: sep.label,
        ...(ep.fps && !sameFps(ep.fps, plan.fps) ? { fps: ep.fps } : {}),
        ...(sep.realtime ? { realtime: true } : {}),
      };
    }
  }

  async function writePlan(job, plan) {
    const orig = originalPlanFile(job);
    if (!(await fs.access(orig).then(() => true, () => false))) await fs.copyFile(planFile(job), orig);
    await writeJsonAtomic(planFile(job), plan);
  }

  async function save(jobId, body) {
    return serial(jobId, async () => {
      const { job, plan } = await editable(jobId);
      if (body?.rev !== planRev(plan)) throw new HttpError(409, 'PLAN_CHANGED', 'Plan changed since it was loaded');
      const next = { ...plan, clips: { ...plan.clips }, bodies: body.bodies ?? plan.bodies, outputs: body.outputs ?? plan.outputs };
      if (body.sub) next.sub = { ...plan.sub, ...body.sub };
      await addClips(job, next);
      const broken = validatePlan(next).filter((e) => e.rule === 'schema');
      if (broken.length) throw new HttpError(400, 'VALIDATION', 'Plan structure is invalid', { errors: broken });
      await writePlan(job, next);
      return announce(jobId, await results.load(jobId));
    });
  }

  // Về bản Claude: chép plan.claude.json đè lên plan.json (plan.json là bản tool tự ghi, bản Claude vẫn giữ)
  async function restore(jobId, body) {
    return serial(jobId, async () => {
      const { job, plan } = await editable(jobId);
      if (body?.rev !== planRev(plan)) throw new HttpError(409, 'PLAN_CHANGED', 'Plan changed since it was loaded');
      const { data } = await readJson(originalPlanFile(job));
      if (!data) throw new HttpError(404, 'NO_ORIGINAL', 'No original plan saved');
      await writeJsonAtomic(planFile(job), data);
      return announce(jobId, await results.load(jobId));
    });
  }

  return { save, restore };
}
