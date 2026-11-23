// Bước Claude của một job (F07): kiểm Claude đã cài + đăng nhập → chạy skill JOB → kiểm plan.json → sai thì gửi
// lỗi cho Claude sửa đúng 1 lần → đạt thì build nháp vào jobs/<id>/build/ (chưa ghi thư mục xuất) → result.json.
// Kết quả: outcome 'done' (plan đạt, đã build) hoặc 'review' (cần editor xem). Lỗi máy (chưa đăng nhập, timeout,
// không ra plan) ném ClaudeError để hàng đợi đánh dấu bước lỗi, bấm Chạy lại được.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';
import { validatePlan, formatErrors } from '../plan-validate.js';
import { buildPlan, writeBuild } from '../builder/index.js';
import { ClaudeError, REPO_ROOT } from '../claude-runner.js';
import { mergeSummaries, writeDigest } from '../jobs/digest.js';
import { aiHooksFile, clearPassFiles, fixBasePrompt, hasPicks, mergeAiHooks, needsSlimDigest, passKind, passPrompt, planPasses } from './plan-passes.js';
import { jobDir } from './job-state.js';
import { readJobSeries } from '../series-store.js';
import { readEpisode } from '../analyze/episode-file.js';
import { snapPlan } from '../cuts/snap-plan.js';

export const resultFile = (job) => path.join(jobDir(job), 'result.json');
const isBlocking = (e) => e.level !== 'warning';
// F14: luật JOB gọn nạp làm system prompt (thay cho cả SKILL.md 44 KB); thiếu file thì gọi skill như cũ
export const JOB_PROMPT_FILE = path.join(REPO_ROOT, '.claude/skills/drama-ua-cut/JOB.md');
const readJobPrompt = () => fs.readFile(JOB_PROMPT_FILE, 'utf8').catch(() => null);
// Lượt FIX chỉ sửa theo errors.json: không cần model đắt; effort thấp hơn lượt JOB
const FIX_MODEL = 'sonnet';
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
    const { claudeTimeoutMin, claudeMaxTurns, claudeTasks } = await settings.get();
    const request = job.request;
    const series = await readJobSeries(job);
    const systemPrompt = await readJobPrompt();
    const hasJobPrompt = Boolean(systemPrompt);
    // F15: model + effort theo từng việc (job chọn ở Wizard, thiếu thì lấy mặc định trong Cài đặt)
    const passes = planPasses(request, claudeTasks, { hasJobPrompt });
    const single = passes.length === 1;
    // Digest: dữ liệu đúng các tập của job trong một file (Claude không phải đọc từng episodes/*.json)
    const digest = hasJobPrompt ? await writeDigest(job, dir, series) : null;
    if (digest) onEvent({ kind: 'digest', ...digest, passes: passes.map((p) => passKind(p, single)) });
    if (hasJobPrompt && needsSlimDigest(passes)) await writeDigest(job, dir, series, { slim: true });
    await clearPassFiles(dir);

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

    async function attempt(prompt, kind, { model, effort }) {
      const { result } = await runner.run({ prompt, cacheDir: job.cacheDir, logFile: path.join(dir, 'claude.log.ndjson'), timeoutMs: claudeTimeoutMin * 60_000, maxTurns: claudeMaxTurns, model, effort, systemPrompt, signal, onEvent: relay });
      attempts.push({ kind, model, effort, subtype: result.subtype, ok: result.ok, turns: result.turns, costUsd: result.costUsd, usage: result.usage ?? null, ms: result.ms, marker: result.marker, denials: result.denials });
      if (result.auth) throw new ClaudeError('CLAUDE_LOGIN', 'Claude Code chưa đăng nhập (claude auth login)');
      return result;
    }

    // F17: căn IN/OUT về đúng frame đổi shot rồi mới kiểm + build (plan hỏng cấu trúc thì để validator báo)
    async function snapped(plan) {
      if (!plan) return plan;
      try {
        const labels = [...new Set(Object.values(plan.clips ?? {}).map((c) => c?.label).filter(Boolean))];
        const episodes = Object.fromEntries((await Promise.all(labels.map(async (l) => [l, await readEpisode(job.cacheDir, l)]))).filter(([, e]) => e));
        const { plan: next, moved } = snapPlan(plan, episodes);
        if (!moved.length) return plan;
        await writeJsonAtomic(planFile, next);
        onEvent({ kind: 'snap', count: moved.length });
        return next;
      } catch {
        return plan;
      }
    }

    const finish = async (status, extra) => {
      const out = { version: 1, status, at: new Date().toISOString(), attempts, ...extra };
      await writeJsonAtomic(resultFile(job), out);
      return out;
    };

    // Lần 1: JOB, một hoặc nhiều lượt (hooks → body → ai). Có JOB.md: prompt trỏ thẳng tới job.json + digest.md
    let result;
    let hooksBefore = false;
    for (const pass of passes) {
      const prompt = passPrompt({ pass, single, jobFile, dir, hasJobPrompt, hooksBefore });
      result = await attempt(prompt, passKind(pass, single), pass);
      if (hasJobPrompt) await mergeSummaries(job, dir);
      if (result.marker?.ok === false) {
        const reason = result.marker.reason || 'PLAN_FAIL';
        await finish('review', { reason, errors: [] });
        return { cached: false, outcome: 'review', note: `PLAN_FAIL ${reason}` };
      }
      if (!single && pass.tasks.length === 1 && pass.tasks[0] === 'hooks' && !(await hasPicks(dir))) {
        throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi hooks.pick.json (${result.subtype ?? 'không rõ'})`);
      }
      if (!single && pass.tasks.includes('ai') && !pass.tasks.includes('body')) {
        const n = await mergeAiHooks(dir, planFile);
        if (!n) throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi ${path.basename(aiHooksFile(dir))} (${result.subtype ?? 'không rõ'})`);
        onEvent({ kind: 'ai-hooks', count: n });
      }
      hooksBefore ||= pass.tasks.includes('hooks');
    }
    let { plan, errors } = await readPlan(planFile);
    if (!plan && !errors) throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi plan.json (${result.subtype ?? 'không rõ'})`);
    plan = await snapped(plan);
    errors ??= validatePlan(plan, { request, series });

    // Lần 2: FIX đúng 1 lần, chỉ khi có lỗi chặn (mục level 'warning' chỉ là nhắc)
    if (errors.some(isBlocking)) {
      const blocking = errors.filter(isBlocking);
      await writeJsonAtomic(errorsFile, { errors: blocking, text: formatErrors(blocking) });
      onEvent({ kind: 'fix', count: blocking.length });
      result = await attempt(`${fixBasePrompt({ jobFile, dir, hasJobPrompt })} FIX ${errorsFile}`, 'fix', { model: FIX_MODEL, effort: 'low' });
      ({ plan, errors } = await readPlan(planFile));
      if (!plan && !errors) throw new ClaudeError('CLAUDE_NO_PLAN', `Claude không ghi plan.json khi sửa (${result.subtype ?? 'không rõ'})`);
      plan = await snapped(plan);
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
