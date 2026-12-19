// Dữ liệu cho Studio (F08): plan + result.json + timeline đã dựng (đoạn, câu sub re-time) + số đo từng tập.
// Dựng lại từ plan.json mỗi lần đọc (vài ms) để Studio luôn khớp đúng thứ builder sẽ ghi ra.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson } from '../../store.js';
import { HttpError } from '../../http-error.js';
import { buildPlan } from '../builder/index.js';
import { jobDir } from '../pipeline/job-state.js';
import { readResult } from '../pipeline/plan-step.js';
import { validatePlan } from '../plan-validate.js';
import { cutChecks } from '../cuts/cut-checks.js';
import { readJobSeries } from '../series-store.js';

export const planFile = (job) => path.join(jobDir(job), 'plan.json');
// Bản Claude giữ nguyên khi Studio sửa lần đầu (F09), để "Về bản Claude"
export const originalPlanFile = (job) => path.join(jobDir(job), 'plan.claude.json');
// Phiên bản plan: web gửi kèm khi lưu, server từ chối nếu plan đã đổi ở chỗ khác (hai tab, Claude chạy lại)
export const planRev = (plan) => crypto.createHash('sha1').update(JSON.stringify(plan)).digest('hex').slice(0, 12);

// Phần của episodes/Ex.json Studio cần; cues gốc để kéo mép không cắt ngang câu (F09)
const EP_KEYS = ['label', 'file', 'dur', 'fps', 'frames', 'scenes', 'edges', 'sheets', 'summary', 'beats', 'cues'];

// Tập Studio cần số đo: tập trong plan + tập job đã xem (thêm đoạn, đổi hook)
const jobLabels = (job) => [...new Set([...(job.episodesToView ?? []), ...(job.hookScan?.episodes ?? [])])];

// Cảnh báo CLIPPED của builder (cắt ngang câu) thành mục validator để Studio hiện chung một chỗ; chỉ nhắc, không chặn
const clippedErrors = (summary) => summary.flatMap((s) => s.warnings.filter((w) => w.startsWith('CLIPPED')).map((w) => ({
  rule: 'cut-dialogue', path: s.name, params: { name: s.name }, message: `${s.name}: ${w}`, level: 'warning',
})));

async function readEpisode(job, label) {
  const { data } = await readJson(path.join(job.cacheDir, 'episodes', `${label}.json`)).catch(() => ({ data: null }));
  if (!data) return null;
  const ep = Object.fromEntries(EP_KEYS.filter((k) => k in data).map((k) => [k, data[k]]));
  // sheets lưu tương đối với .dramacut: đổi sang tuyệt đối để web gọi /api/media
  ep.sheets = (data.sheets ?? []).map((s) => path.join(job.cacheDir, s));
  return ep;
}

function outputInfo(o) {
  const hook = o.hook && typeof o.hook === 'object' ? o.hook : { desc: o.hook ?? '' };
  return { name: o.name, type: o.type ?? '', body: o.body ?? null, hookDesc: hook.desc ?? '', aiLen: hook.ai_len ?? null, cliff: o.cliff ?? '', notes: o.notes ?? [] };
}

// File video của clip: srcdir của plan, không có thì folder phim (cha của .dramacut)
const clipFile = (job, plan, clip) => path.join(plan.srcdir || path.dirname(job.cacheDir), clip);

export function createResults({ queue }) {
  // Job + plan đã đọc; plan thiếu/hỏng thì null (Studio hiện lỗi thay vì timeline)
  async function source(jobId) {
    const { job, state } = queue.get(jobId);
    const { data: plan, exists, corrupt } = await readJson(planFile(job)).catch(() => ({ data: null, exists: false }));
    return { job, state, plan: exists && !corrupt ? plan : null };
  }

  async function load(jobId) {
    const { job, state, plan } = await source(jobId);
    const result = await readResult(job);
    const base = {
      // subSource (F20): Studio không vẽ sub đè lên phim sub cứng
      job: { jobId: job.jobId, title: job.title ?? state.title, batch: job.batch ?? state.batch, status: state.status, seriesId: job.seriesId, ...(job.subSource ? { subSource: job.subSource } : {}) },
      result,
      plan: null,
      timelines: [],
      episodes: {},
      buildError: result?.buildError ?? null,
      rev: plan ? planRev(plan) : null,
      errors: [],
      edit: null,
    };
    if (!plan) return base;

    let built;
    try {
      // formats [] : chỉ cần timeline trong bộ nhớ, không cần srcdir/XML
      built = buildPlan(plan, { formats: [] });
    } catch (err) {
      return { ...base, buildError: err.message };
    }
    const byName = new Map(built.summary.map((s) => [s.name, s]));
    const outputs = (plan.outputs ?? []).map(outputInfo);
    const timelines = [
      ...Object.keys(plan.bodies ?? {}).map((b) => ({ name: `${plan.show}_${b}`, kind: 'body', body: b })),
      ...outputs.map((o) => ({ name: o.name, kind: 'output', type: o.type, body: o.body })),
    ].map((t) => ({ ...t, ...built.timelines[t.name], summary: byName.get(t.name) ?? null }));

    const labels = [...new Set([...Object.values(plan.clips).map((c) => c.label).filter(Boolean), ...jobLabels(job)])];
    const episodes = Object.fromEntries((await Promise.all(labels.map(async (l) => [l, await readEpisode(job, l)]))).filter(([, ep]) => ep));

    return {
      ...base,
      plan: {
        show: plan.show, fps: plan.fps, sub: plan.sub ?? null, outputs,
        // path: file gốc để player phát thẳng qua /api/media (preview tức thì khi sửa)
        clips: Object.fromEntries(Object.entries(plan.clips).map(([c, v]) => [c, { label: v.label ?? null, dur: v.dur ?? null, fps: v.fps ?? plan.fps, realtime: Boolean(v.realtime), path: clipFile(job, plan, c) }])),
        assumptions: plan.assumptions ?? [], edgeTrims: plan.edgeTrims ?? {},
      },
      timelines,
      episodes,
      errors: [...validatePlan(plan, { request: job.request, series: await readJobSeries(job) }), ...clippedErrors(built.summary), ...cutChecks(plan, episodes)],
      // Phần plan Studio sửa được (F09): web sửa bản này rồi PUT lại cùng rev
      edit: {
        bodies: plan.bodies ?? {}, outputs: plan.outputs ?? [], sub: plan.sub ?? {},
        request: { bodyRange: job.request?.bodyRange ?? null, hookRange: job.request?.hookRange ?? null, bodies: job.request?.bodies ?? [], mode: job.request?.mode ?? 'full' },
        hasOriginal: await fs.access(originalPlanFile(job)).then(() => true, () => false),
      },
    };
  }

  // Đường dẫn tuyệt đối của một clip trong plan; clip lạ → 404 (web không gửi đường dẫn tùy ý)
  async function clipPath(jobId, clip) {
    const { job, plan } = await source(jobId);
    if (!plan?.clips?.[clip]) throw new HttpError(404, 'CLIP_NOT_FOUND', 'Clip not in plan');
    const file = clipFile(job, plan, clip);
    await fs.access(file).catch(() => { throw new HttpError(404, 'NOT_FOUND', 'Video file missing'); });
    return { job, plan, file };
  }

  return { load, source, clipPath };
}
