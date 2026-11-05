// Bước Claude của một job (F07): kiểm Claude đã cài + đăng nhập → chạy skill JOB → kiểm plan.json → sai thì gửi
// lỗi cho Claude sửa đúng 1 lần → đạt thì build nháp vào jobs/<id>/build/ (chưa ghi thư mục xuất) → result.json.
// Kết quả: outcome 'done' (plan đạt, đã build) hoặc 'review' (cần editor xem). Lỗi máy (chưa đăng nhập, timeout,
// không ra plan) ném ClaudeError để hàng đợi đánh dấu bước lỗi, bấm Chạy lại được.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';
import { validatePlan, formatErrors } from '../plan-validate.js';
import { buildPlan, writeBuild } from '../builder/index.js';
import { ClaudeError } from '../claude-runner.js';
import { jobDir } from './job-state.js';
import { readJobSeries } from '../series-store.js';

export const resultFile = (job) => path.join(jobDir(job), 'result.json');
const isBlocking = (e) => e.level !== 'warning';
// Phần trăm của bước: theo số tập Claude đã đụng tới, chừa phần cuối cho kiểm + build
const TOUCH_SHARE = 0.9;

async function readPlan(file) {
  const { data, exists, corrupt } = await readJson(file);
  if (!exists) return { plan: null, errors: null };
  if (corrupt) return { plan: null, errors: [{ rule: 'json', path: '/', params: {}, message: 'plan.json không phải JSON hợp lệ' }] };
  return { plan: data, errors: null };
}

export async function readResult(job) {
  const { data } = await readJson(resultFile(job)).catch(() => ({ data: null }));
  return data;
}

export function createPlanStep({ runner, envCheck, settings }) {
  async function ensureClaude() {
    const { whisperModel } = await settings.get();
    // refresh: user vừa đăng nhập xong bấm Chạy lại thì không bị cache 60s chặn
    const { tools } = await envCheck.check({ whisperModel, refresh: true });
    const c = tools.claude ?? {};
    if (!c.ok) throw new ClaudeError('CLAUDE_MISSING', `Chưa cài Claude Code (${c.hint ?? 'npm i -g @anthropic-ai/claude-code'})`);
    if (!c.loggedIn) throw new ClaudeError('CLAUDE_LOGIN', `Claude Code chưa đăng nhập (${c.hint ?? 'claude auth login'})`);
  }

  async function run(job, { signal, onPct = () => {}, onEvent = () => {} } = {}) {
    await ensureClaude();
    const dir = jobDir(job);
    const planFile = path.join(dir, 'plan.json');
    const errorsFile = path.join(dir, 'errors.json');
    const jobFile = path.join(dir, 'job.json');
    const { claudeTimeoutMin, claudeMaxTurns } = await settings.get();
    const request = job.request;
    const series = await readJobSeries(job);

    // Plan của lần chạy trước để sang bên: không bao giờ kiểm nhầm plan cũ khi Claude không ghi plan mới.
    // result.json cũ bỏ đi để lần này lỗi giữa chừng thì không hiện kết quả của lần trước
    await fs.rename(planFile, path.join(dir, 'plan.prev.json')).catch(() => {});
    await fs.rm(resultFile(job), { force: true });
    // Bản Claude Studio giữ (F09) thuộc plan cũ: "Về bản Claude" không được quay về plan trước lần chạy lại
    await fs.rm(path.join(dir, 'plan.claude.json'), { force: true });

    const total = new Set(job.episodesToRead).size || 1;
    const touched = new Set();
    const attempts = [];
    const relay = (ev) => {
      if ((ev.kind === 'read' || ev.kind === 'view') && ev.ep && !touched.has(ev.ep)) {
        touched.add(ev.ep);
        onPct(Math.min(TOUCH_SHARE, (touched.size / total) * TOUCH_SHARE));
      }
      onEvent(ev);
    };

    async function attempt(prompt, kind) {
      const { result } = await runner.run({ prompt, cacheDir: job.cacheDir, logFile: path.join(dir, 'claude.log.ndjson'), timeoutMs: claudeTimeoutMin * 60_000, maxTurns: claudeMaxTurns, signal, onEvent: relay });
      attempts.push({ kind, subtype: result.subtype, ok: result.ok, turns: result.turns, costUsd: result.costUsd, ms: result.ms, marker: result.marker, denials: result.denials });
      if (result.auth) throw new ClaudeError('CLAUDE_LOGIN', 'Claude Code chưa đăng nhập (claude auth login)');
      return result;
    }

    const finish = async (status, extra) => {
      const out = { version: 1, status, at: new Date().toISOString(), attempts, ...extra };
      await writeJsonAtomic(resultFile(job), out);
      return out;
    };

    // Lần 1: JOB
    let result = await attempt(`/drama-ua-cut JOB ${jobFile}`, 'job');
    if (result.marker?.ok === false) {
      const reason = result.marker.reason || 'PLAN_FAIL';
      await finish('review', { reason, errors: [] });
      return { cached: false, outcome: 'review', note: `PLAN_FAIL ${reason}` };
    }
    let { plan, errors } = await readPlan(planFile);
    if (!plan && !errors) throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi plan.json (${result.subtype ?? 'không rõ'})`);
    errors ??= validatePlan(plan, { request, series });

    // Lần 2: FIX đúng 1 lần, chỉ khi có lỗi chặn (mục level 'warning' chỉ là nhắc)
    if (errors.some(isBlocking)) {
      const blocking = errors.filter(isBlocking);
      await writeJsonAtomic(errorsFile, { errors: blocking, text: formatErrors(blocking) });
      onEvent({ kind: 'fix', count: blocking.length });
      result = await attempt(`/drama-ua-cut JOB ${jobFile} FIX ${errorsFile}`, 'fix');
      ({ plan, errors } = await readPlan(planFile));
      if (!plan && !errors) throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi plan.json khi sửa (${result.subtype ?? 'không rõ'})`);
      errors ??= validatePlan(plan, { request, series });
      if (errors.some(isBlocking)) {
        await finish('review', { errors });
        return { cached: false, outcome: 'review', note: `${errors.filter(isBlocking).length} lỗi sau khi sửa` };
      }
    }

    // Build nháp: thư mục build/ của tool, dựng lại từ đầu để không sót file của plan cũ
    let built;
    try {
      built = buildPlan(plan, { formats: request.formats });
    } catch (err) {
      await finish('review', { errors, buildError: err.message });
      return { cached: false, outcome: 'review', note: `build: ${err.message}` };
    }
    const buildDir = path.join(dir, 'build');
    await fs.rm(buildDir, { recursive: true, force: true });
    await writeBuild(buildDir, built.files);
    const clipped = built.summary.flatMap((s) => s.warnings.filter((w) => w.startsWith('CLIPPED')).map((w) => `${s.name}: ${w}`));
    await finish('done', { errors, summary: built.summary, warnings: built.warnings, clipped, files: built.files.map((f) => f.rel) });
    onPct(1);
    onEvent({ kind: 'built', files: built.files.length, clipped: clipped.length });
    return { cached: false, outcome: 'done', note: `${built.summary.filter((s) => s.kind === 'output').length} creative · ${built.files.length} file${clipped.length ? ` · ${clipped.length} CLIPPED` : ''}` };
  }

  return { run };
}
