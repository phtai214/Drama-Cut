// Xuất từ Studio (F09): plan.json hiện tại → <outputRoot>/<SHOW>_BatchNN/ (XML + SRT theo Cài đặt, _All.xml, _Docs/).
// Mọi file ra từ MỘT lần buildPlan nên SRT luôn khớp XML. Không bao giờ ghi đè: folder đã có thì hỏi, chọn "folder mới"
// thì ghi vào <tên>_2, _3… Cập nhật nextV/nextBatch (chỉ tăng), ghi thêm mục "Output đã giao" vào story bible.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeFileAtomic, writeJsonAtomic } from '../store.js';
import { HttpError } from '../http-error.js';
import { buildPlan, writeBuild } from './builder/index.js';
import { validatePlan } from './plan-validate.js';
import { hasNonAscii } from './path-ascii.js';
import { jobDir } from './pipeline/job-state.js';
import { hooksOnlyPlan } from './export-hooks.js';
import { deliveredSection, insertDelivered } from './export-bible.js';

const EDITABLE_STATUS = ['done', 'review'];
const pad2 = (n) => String(n).padStart(2, '0');
const exists = (p) => fs.access(p).then(() => true, () => false);
export const exportsFile = (job) => path.join(jobDir(job), 'exports.json');

async function highestExisting(root, prefix) {
  const re = new RegExp(`^${prefix}(\\d+)(?:_\\d+)?$`);
  const names = await fs.readdir(root).catch(() => []);
  return names.reduce((max, n) => Math.max(max, Number(re.exec(n)?.[1] ?? 0)), 0);
}

// <dir>_2, _3… chưa có
async function freeDir(dir) {
  for (let k = 2; ; k++) if (!(await exists(`${dir}_${k}`))) return `${dir}_${k}`;
}

const maxV = (plan) => plan.outputs.reduce((m, o) => Math.max(m, Number(/_V(\d+)_/.exec(o.name)?.[1] ?? 0)), 0);

export function createExporter({ results, settings, series, now = () => new Date() }) {
  // Thư mục đích + bộ đếm của series cần giữ. Gốc: thư mục user đổi trong hộp thoại, không thì gốc job chọn ở Wizard
  async function target(job, plan, { outRoot, hooksOnly }) {
    if (outRoot && !path.isAbsolute(outRoot)) throw new HttpError(400, 'VALIDATION', 'outRoot must be absolute');
    const root = outRoot || path.dirname(job.outDir);
    if (hooksOnly) {
      const s = await series.get(job.seriesId);
      const n = Math.max(s.nextHooks ?? 1, (await highestExisting(root, `${plan.show}_Hooks`)) + 1);
      return { dir: path.join(root, `${plan.show}_Hooks${pad2(n)}`), counter: { nextHooks: n + 1 } };
    }
    const n = Number(/(\d+)$/.exec(job.batch ?? '')?.[1] ?? 0);
    const kind = job.request?.mode === 'hooks' ? 'nextHooks' : 'nextBatch';
    return { dir: path.join(root, path.basename(job.outDir)), counter: { [kind]: n + 1, ...(kind === 'nextBatch' ? { nextV: maxV(plan) + 1 } : {}) } };
  }

  // Thử trước: thư mục sẽ ghi, đã có chưa, lỗi chặn — hộp thoại Xuất hiện trước khi bấm
  async function prepare(jobId, body = {}) {
    const { job, state, plan } = await results.source(jobId);
    if (!EDITABLE_STATUS.includes(state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${state.status}`);
    if (!plan) throw new HttpError(404, 'PLAN_NOT_FOUND', 'Plan missing or corrupt');
    const hooksOnly = Boolean(body.hooksOnly) && job.request?.mode !== 'hooks';
    let errors = validatePlan(plan, { request: job.request }).filter((e) => e.level !== 'warning');
    // Chỉ xuất hook: lỗi body không liên quan
    if (hooksOnly) errors = errors.filter((e) => e.rule === 'schema' || /^outputs\[\d+\]\.hook/.test(e.path ?? ''));
    const out = hooksOnly ? hooksOnlyPlan(plan) : plan;
    if (hooksOnly && !out.outputs.length) throw new HttpError(422, 'NO_HOOKS', 'No A/B hooks to export');
    const { dir, counter } = await target(job, plan, body);
    // Định dạng chọn ở Wizard cho job này, không có thì mặc định ở Cài đặt
    const formats = job.request?.formats ?? (await settings.get()).exportFormats ?? ['xml', 'srt'];
    return { job, plan: out, hooksOnly, errors, dir, counter, formats, exists: await exists(dir) };
  }

  async function check(jobId, body) {
    const p = await prepare(jobId, body);
    return { dir: p.dir, exists: p.exists, suggestion: p.exists ? await freeDir(p.dir) : null, errors: p.errors, formats: p.formats, hooksOnly: p.hooksOnly, warnings: hasNonAscii(p.dir) ? ['non-ascii-path'] : [] };
  }

  async function run(jobId, body = {}) {
    const p = await prepare(jobId, body);
    if (p.errors.length) throw new HttpError(422, 'EXPORT_BLOCKED', 'Plan has blocking errors', { errors: p.errors });
    if (p.exists && !body.newFolder) throw new HttpError(409, 'EXPORT_EXISTS', 'Output folder already exists', { dir: p.dir, suggestion: await freeDir(p.dir) });
    const dir = p.exists ? await freeDir(p.dir) : p.dir;
    const built = buildPlan(p.plan, { formats: p.formats });
    await fs.mkdir(dir, { recursive: true });
    await writeBuild(dir, built.files);

    await series.update(p.job.seriesId, (s) => ({ ...s, ...Object.fromEntries(Object.entries(p.counter).map(([k, v]) => [k, Math.max(s[k] ?? 1, v)])) }));
    const at = now();
    const bible = path.join(p.job.cacheDir, 'story-bible.md');
    const { data: old } = await fs.readFile(bible, 'utf8').then((data) => ({ data }), () => ({ data: '' }));
    await writeFileAtomic(bible, insertDelivered(old, deliveredSection({ dir, at, summary: built.summary, hooksOnly: p.hooksOnly })));
    const { data: list } = await readJson(exportsFile(p.job));
    const entry = { dir, at: at.toISOString(), hooksOnly: p.hooksOnly, files: built.files.map((f) => f.rel) };
    await writeJsonAtomic(exportsFile(p.job), [...(Array.isArray(list) ? list : []), entry]);
    const clipped = built.summary.reduce((n, s) => n + s.warnings.filter((w) => w.startsWith('CLIPPED')).length, 0);
    return { ...entry, clipped, warnings: [...built.warnings, ...(hasNonAscii(dir) ? ['non-ascii-path'] : [])] };
  }

  // Chỉ mở đúng thư mục job này đã xuất
  async function exportedDir(jobId, dir) {
    const { job } = await results.source(jobId);
    const { data: list } = await readJson(exportsFile(job));
    if (!Array.isArray(list) || !list.some((e) => e.dir === dir)) throw new HttpError(404, 'NOT_EXPORTED', 'Folder was not exported by this job');
    return dir;
  }

  return { check, run, exportedDir };
}
