// F15: chia bước Claude của job thành các lượt theo model + effort user chọn cho từng việc (claude-tasks.js).
// Một lượt (mọi việc cùng cấu hình) = prompt JOB như F14. Nhiều lượt: prompt có `TASKS=…`; lượt chọn hook ghi
// hooks.pick.json, lượt body đọc lại file đó (`picks=`), lượt hook AI ghi hooks.ai.json rồi server gộp vào
// hooks.json + mô tả hook C trong plan.json (Claude không phải sửa plan lần nữa).
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';
import { activeTasks, normalizeTasks, passesFor } from '../jobs/claude-tasks.js';
import { digestFile, slimDigestFile } from '../jobs/digest.js';

export const picksFile = (dir) => path.join(dir, 'hooks.pick.json');
export const aiHooksFile = (dir) => path.join(dir, 'hooks.ai.json');

const aiOnly = (pass) => pass.tasks.length === 1 && pass.tasks[0] === 'ai';

// Không có JOB.md (gọi skill như trước F14) thì chỉ chạy được một lượt: dùng cấu hình của việc body
export function planPasses(request, settingsTasks, { hasJobPrompt = true } = {}) {
  const tasks = normalizeTasks(request.claude, normalizeTasks(settingsTasks));
  if (!hasJobPrompt) return [{ tasks: activeTasks(request), ...tasks.body }];
  return passesFor(request, tasks);
}

export const passKind = (pass, single) => (single ? 'job' : pass.tasks.join('+'));
export const needsSlimDigest = (passes) => passes.length > 1 && passes.some(aiOnly);

export function passPrompt({ pass, single, jobFile, dir, hasJobPrompt, hooksBefore }) {
  if (!hasJobPrompt) return `/drama-ua-cut JOB ${jobFile}`;
  const digest = !single && aiOnly(pass) ? slimDigestFile(dir) : digestFile(dir);
  const base = `JOB job=${jobFile} digest=${digest} jobDir=${dir}`;
  if (single) return base;
  const picks = pass.tasks.includes('body') && hooksBefore ? ` picks=${picksFile(dir)}` : '';
  return `${base} TASKS=${pass.tasks.join(',')}${picks}`;
}

// Prompt gốc cho lượt FIX: không có TASKS (FIX đọc errors.json + plan.json, sửa phần nào cũng được)
export const fixBasePrompt = ({ jobFile, dir, hasJobPrompt }) => (hasJobPrompt ? `JOB job=${jobFile} digest=${digestFile(dir)} jobDir=${dir}` : `/drama-ua-cut JOB ${jobFile}`);

// Kết quả cũ của lượt tách lần trước không được lẫn vào lần này
export async function clearPassFiles(dir) {
  await Promise.all([picksFile(dir), aiHooksFile(dir)].map((f) => fs.rm(f, { force: true })));
}

export async function hasPicks(dir) {
  const { data } = await readJson(picksFile(dir)).catch(() => ({ data: null }));
  return Array.isArray(data) && data.length > 0;
}

// Gộp brief hook C (hooks.ai.json) vào hooks.json: thay mục C cũ cùng output, giữ nguyên A/B; mô tả hook trong plan
// lấy theo tiêu đề brief để scenario/Studio đọc được. → số brief đã gộp
export async function mergeAiHooks(dir, planFile) {
  const { data: ai } = await readJson(aiHooksFile(dir)).catch(() => ({ data: null }));
  if (!Array.isArray(ai) || !ai.length) return 0;
  const briefs = ai.filter((h) => h && typeof h.output === 'string').map((h) => ({ ...h, type: 'C' }));
  const hooksFile = path.join(dir, 'hooks.json');
  const { data: hooks } = await readJson(hooksFile).catch(() => ({ data: null }));
  const outputs = new Set(briefs.map((h) => h.output));
  const kept = (Array.isArray(hooks) ? hooks : []).filter((h) => !(h?.type === 'C' && outputs.has(h.output)));
  await writeJsonAtomic(hooksFile, [...kept, ...briefs]);

  const { data: plan } = await readJson(planFile).catch(() => ({ data: null }));
  if (plan && Array.isArray(plan.outputs)) {
    const byOutput = new Map(briefs.map((h) => [h.output, h]));
    for (const o of plan.outputs) {
      const h = byOutput.get(o.name);
      if (o.type === 'C' && h?.title && o.hook) o.hook.desc = `AI hook: ${h.title}`;
    }
    await writeJsonAtomic(planFile, plan);
  }
  return briefs.length;
}
