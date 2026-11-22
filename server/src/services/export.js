// Xuất từ Studio (F09): plan.json hiện tại → <outputRoot>/<SHOW>_BatchNN/ (XML + SRT theo Cài đặt, _All.xml, _Docs/).
// Mọi file ra từ MỘT lần buildPlan nên SRT luôn khớp XML. Không bao giờ ghi đè: folder đã có thì hỏi, chọn "folder mới"
// thì ghi vào <tên>_2, _3… Cập nhật nextV/nextBatch (chỉ tăng), ghi thêm mục "Output đã giao" vào story bible.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeFileAtomic, writeJsonAtomic } from '../store.js';
import { HttpError } from '../http-error.js';
import { buildPlan, writeBuild } from './builder/index.js';
import { validatePlan } from './plan-validate.js';
import { readJobSeries } from './series-store.js';
import { hasNonAscii } from './path-ascii.js';
import { jobDir } from './pipeline/job-state.js';
import { hooksOnlyPlan } from './export-hooks.js';
import { deliveredSection, insertDelivered } from './export-bible.js';
import { hookExtras } from './hooks/index.js';
import { filesOf, partErrors, pickParts, planParts } from './export-parts.js';
import { createExportSubs } from './export-subs.js';

const EDITABLE_STATUS = ['done', 'review'];
const pad2 = (n) => String(n).padStart(2, '0');
const exists = (p) => fs.access(p).then(() => true, () => false);
export const exportsFile = (job) => path.join(jobDir(job), 'exports.json');

// prefix gồm mã phim (schema series: chỉ chữ/số) nên dựng RegExp trực tiếp được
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

// subs (F18): dịch vụ dịch sub; hub: đẩy tiến độ dịch về hộp Xuất
export function createExporter({ results, settings, series, subs = null, hub = null, now = () => new Date() }) {
  const subsOf = createExportSubs({ subs, settings });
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
    const all = validatePlan(plan, { request: job.request, series: await readJobSeries(job) }).filter((e) => e.level !== 'warning');
    // Định dạng chọn ở Wizard cho job này, không có thì mặc định ở Cài đặt
    const formats = job.request?.formats ?? (await settings.get()).exportFormats ?? ['xml', 'srt'];
    const sub = await subsOf.load(job, plan, body.subLangs);
    if (Array.isArray(body.parts) && body.parts.length) return { ...(await preparePart({ job, plan, all, formats }, body)), sub };
    const hooksOnly = Boolean(body.hooksOnly) && job.request?.mode !== 'hooks';
    let errors = all;
    // Chỉ xuất hook: lỗi body không liên quan
    if (hooksOnly) errors = errors.filter((e) => e.rule === 'schema' || /^outputs\[\d+\]\.hook/.test(e.path ?? ''));
    const out = hooksOnly ? hooksOnlyPlan(plan) : plan;
    if (hooksOnly && !out.outputs.length) throw new HttpError(422, 'NO_HOOKS', 'No A/B hooks to export');
    const { dir, counter } = await target(job, plan, body);
    return { job, plan: out, hooksOnly, errors, dir, counter, formats, sub, exists: await exists(dir) };
  }

  // Xuất từng phần: mỗi phần một thư mục <gốc>/<tên phần>/ (có rồi thì _2, _3…). Gốc mặc định = thư mục batch
  async function preparePart({ job, plan, all, formats }, body) {
    if (body.outRoot && !path.isAbsolute(body.outRoot)) throw new HttpError(400, 'VALIDATION', 'outRoot must be absolute');
    const parts = pickParts(plan, body.parts);
    if (!parts.length) throw new HttpError(400, 'VALIDATION', 'Unknown parts');
    const dir = body.outRoot || job.outDir;
    const targets = await Promise.all(parts.map(async (p) => {
      const want = path.join(dir, p.name);
      return { ...p, target: (await exists(want)) ? await freeDir(want) : want };
    }));
    return { job, plan, parts: targets, errors: partErrors(all, parts), dir, formats, exists: false };
  }

  async function check(jobId, body) {
    const p = await prepare(jobId, body);
    const listed = planParts(p.plan).map(({ name, kind, type, of, len }) => ({ name, kind, type, of, len }));
    const subLangs = { langs: p.sub.langs, missing: p.sub.missing, total: p.sub.total, source: p.sub.source };
    if (p.parts) return { dir: p.dir, parts: p.parts.map(({ name, target }) => ({ name, target })), all: listed, errors: p.errors, formats: p.formats, subLangs, warnings: hasNonAscii(p.dir) ? ['non-ascii-path'] : [] };
    return { all: listed, dir: p.dir, exists: p.exists, suggestion: p.exists ? await freeDir(p.dir) : null, errors: p.errors, formats: p.formats, subLangs, hooksOnly: p.hooksOnly, warnings: hasNonAscii(p.dir) ? ['non-ascii-path'] : [] };
  }

  // Giữ chỗ thư mục: mkdir không recursive là thao tác nguyên tử, hai lần xuất cùng lúc không bao giờ ghi chung một folder
  async function claim(dir, newFolder) {
    await fs.mkdir(path.dirname(dir), { recursive: true });
    for (let target = dir; ; target = await freeDir(dir)) {
      try {
        await fs.mkdir(target);
        return target;
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
        if (!newFolder) throw new HttpError(409, 'EXPORT_EXISTS', 'Output folder already exists', { dir, suggestion: await freeDir(dir) });
      }
    }
  }

  // Mỗi job xuất lần lượt (bấm hai lần, hai tab)
  const chains = new Map();
  function run(jobId, body = {}) {
    const next = (chains.get(jobId) ?? Promise.resolve()).then(() => runOnce(jobId, body), () => runOnce(jobId, body));
    chains.set(jobId, next.catch(() => {}));
    return next;
  }

  async function runOnce(jobId, body) {
    const p = await prepare(jobId, body);
    if (p.errors.length) throw new HttpError(422, 'EXPORT_BLOCKED', 'Plan has blocking errors', { errors: p.errors });
    // Thiếu bản dịch: không xuất sub dịch dở dang (hộp Xuất dịch nốt trước)
    if (Object.keys(p.sub.missing).length) throw new HttpError(422, 'SUBS_MISSING', 'Some episodes are not translated yet', { missing: p.sub.missing });
    if (p.parts) return runParts(p);
    const built = buildPlan(p.plan, { formats: p.formats, subs: p.sub.sets });
    // F10: batch đầy đủ kèm tài liệu hook (<V>_Hook.md, _Docs/<SHOW>_Hook_Ideas.md) + ảnh ref đã xuất ở Hook Lab
    const extras = p.hooksOnly ? { docs: [], refs: [] } : await hookExtras(p.job, { show: p.plan.show, batch: p.job.batch });
    const dir = await claim(p.dir, Boolean(body.newFolder));
    await writeBuild(dir, [...built.files, ...extras.docs]);
    if (extras.refs.length) await fs.mkdir(path.join(dir, '_Refs'));
    for (const f of extras.refs) await fs.copyFile(f, path.join(dir, '_Refs', path.basename(f)));

    // Bộ đếm + story bible ghi trong hàng đợi của folder phim (cùng hàng với job khác của phim)
    const at = now();
    await series.update(p.job.seriesId, async (s) => {
      const bible = path.join(p.job.cacheDir, 'story-bible.md');
      // Chỉ "chưa có file" mới coi là trống; lỗi đọc khác thì dừng, không bao giờ ghi đè story bible bằng bản rỗng
      const old = await fs.readFile(bible, 'utf8').catch((err) => {
        if (err.code === 'ENOENT') return '';
        throw err;
      });
      await writeFileAtomic(bible, insertDelivered(old, deliveredSection({ dir, at, summary: built.summary, hooksOnly: p.hooksOnly })));
      return { ...s, ...Object.fromEntries(Object.entries(p.counter).map(([k, v]) => [k, Math.max(s[k] ?? 1, v)])) };
    });
    const { data: list } = await readJson(exportsFile(p.job));
    const files = [...built.files, ...extras.docs].map((f) => f.rel).concat(extras.refs.map((f) => `_Refs/${path.basename(f)}`));
    const entry = { dir, at: at.toISOString(), hooksOnly: p.hooksOnly, files };
    await writeJsonAtomic(exportsFile(p.job), [...(Array.isArray(list) ? list : []), entry]);
    const clipped = built.summary.reduce((n, s) => n + s.warnings.filter((w) => w.startsWith('CLIPPED')).length, 0);
    return { ...entry, clipped, warnings: [...built.warnings, ...(hasNonAscii(dir) ? ['non-ascii-path'] : [])] };
  }

  // Từng phần: không đổi bộ đếm V/Batch, không ghi story bible (xuất lại thứ đã có), chỉ ghi lịch sử xuất
  async function runParts(p) {
    // Hook riêng dựng từ plan chỉ-hook (cùng builder) rồi gộp file với bản đầy đủ: tên timeline không trùng nhau
    const full = buildPlan(p.plan, { formats: p.formats, subs: p.sub.sets });
    const built = p.parts.some((x) => x.kind === 'hook') ? { files: [...full.files, ...buildPlan(hooksOnlyPlan(p.plan), { formats: p.formats, subs: p.sub.sets }).files] } : full;
    await fs.mkdir(p.dir, { recursive: true });
    const done = [];
    for (const part of p.parts) {
      const dir = await claim(path.join(p.dir, part.name), true);
      const files = filesOf(built.files, part.name);
      await writeBuild(dir, files);
      done.push({ name: part.name, dir, files: files.map((f) => path.relative(p.dir, path.join(dir, f.rel))) });
    }
    const { data: list } = await readJson(exportsFile(p.job));
    const entry = { dir: p.dir, at: now().toISOString(), parts: done.map((d) => d.name), files: done.flatMap((d) => d.files) };
    await writeJsonAtomic(exportsFile(p.job), [...(Array.isArray(list) ? list : []), entry]);
    return { ...entry, done, warnings: hasNonAscii(p.dir) ? ['non-ascii-path'] : [] };
  }

  // Chỉ mở đúng thư mục job này đã xuất
  async function exportedDir(jobId, dir) {
    const { job } = await results.source(jobId);
    const { data: list } = await readJson(exportsFile(job));
    if (!Array.isArray(list) || !list.some((e) => e.dir === dir)) throw new HttpError(404, 'NOT_EXPORTED', 'Folder was not exported by this job');
    return dir;
  }

  // F18: dịch nốt các tập còn thiếu của ngôn ngữ đang chọn ở hộp Xuất; tiến độ qua SSE 'subs-progress'
  async function translate(jobId, body = {}) {
    const { job, plan } = await results.source(jobId);
    if (!plan) throw new HttpError(404, 'PLAN_NOT_FOUND', 'Plan missing or corrupt');
    const onPct = (pct) => hub?.broadcast('subs-progress', { jobId, pct });
    const r = await subsOf.translate(job, plan, body.subLangs, { onPct });
    return { cues: r.cues, calls: r.calls, ...(await subsOf.load(job, plan, body.subLangs)) };
  }

  return { check, run, exportedDir, translate };
}
