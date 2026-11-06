// F07: bước Claude với Claude giả: đạt ngay, sửa 1 lần, vẫn sai → cần xem, PLAN_FAIL, chưa đăng nhập, không ra plan.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createPlanStep } from '../src/services/pipeline/plan-step.js';
import { createClaudeRunner, REPO_ROOT } from '../src/services/claude-runner.js';
import { FAKE_CLAUDE, fakeJob } from './helpers.js';

// Plan B1/B2 thật của Gold Digger (body E5–E9, hook B ở E10), SRT đổi sang đường dẫn tuyệt đối như Claude ghi
async function goodPlan() {
  const plan = JSON.parse(await fs.readFile(path.join(REPO_ROOT, 'fixtures/plans/abc_b1_b2_single.json'), 'utf8'));
  for (const c of Object.values(plan.clips)) c.srt = path.join(REPO_ROOT, c.srt);
  return plan;
}
const REQUEST = {
  mode: 'full', count: 4, ratio: { A: 2, B: 1, C: 1 }, bodyRange: ['E5', 'E9'], hookRange: ['E10', 'E12'], formats: ['xml', 'srt'],
  bodies: [{ name: 'B1', min: 300, max: 340, outputs: 2 }, { name: 'B2', min: 300, max: 340, outputs: 2 }],
};
const ENV_OK = { tools: { claude: { ok: true, loggedIn: true } } };

async function setup(attempts, { env = ENV_OK } = {}) {
  const fj = await fakeJob(attempts);
  const job = { jobId: 'j1', cacheDir: fj.cacheDir, request: REQUEST, episodesToRead: ['E5', 'E6', 'E7', 'E8', 'E9', 'E10'] };
  await fs.writeFile(fj.jobFile, JSON.stringify(job));
  const envCalls = [];
  const step = createPlanStep({
    runner: createClaudeRunner({ bin: FAKE_CLAUDE }),
    envCheck: { check: async (o) => { envCalls.push(o); return env; } },
    settings: { get: async () => ({ claudeTimeoutMin: 1, whisperModel: '/m.bin' }) },
  });
  const events = [];
  const pcts = [];
  const run = () => step.run(job, { onEvent: (e) => events.push(e), onPct: (p) => pcts.push(p) });
  const result = async () => JSON.parse(await fs.readFile(path.join(fj.dir, 'result.json'), 'utf8'));
  const prompts = async () => JSON.parse(await fs.readFile(path.join(fj.dir, 'fake-args.json'), 'utf8')).map((c) => c.args[1]);
  return { ...fj, job, run, events, pcts, result, prompts, envCalls };
}

describe('plan-step', () => {
  it('plan đạt ngay: build nháp vào jobs/<id>/build, result.json done', async () => {
    const s = await setup([{ read: ['E5', 'E6'], view: ['E5'], plan: await goodPlan() }]);
    const r = await s.run();
    expect(r).toMatchObject({ outcome: 'done', note: expect.stringContaining('4 creative') });
    expect(s.envCalls[0]).toMatchObject({ refresh: true });
    // F14: prompt trỏ tới job.json + digest.md, luật JOB.md đi qua --append-system-prompt, Sonnet mặc định
    expect(await s.prompts()).toEqual([`JOB job=${s.jobFile} digest=${path.join(s.dir, 'digest.md')} jobDir=${s.dir}`]);
    const res = await s.result();
    expect(res).toMatchObject({ status: 'done', clipped: [], attempts: [{ kind: 'job', ok: true, turns: 12 }] });
    expect(res.files).toContain('GD_B1/GD_B1.xml');
    await expect(fs.access(path.join(s.dir, 'build', 'GD_B1', 'GD_B1.xml'))).resolves.toBeUndefined();
    expect(s.events.at(-1)).toMatchObject({ kind: 'built' });
    expect(s.pcts.at(-1)).toBe(1);
    expect(s.pcts[0]).toBeCloseTo(0.15);
  });

  it('plan sai → gửi errors.json cho Claude sửa đúng 1 lần → đạt', async () => {
    const bad = await goodPlan();
    bad.bodies.B2.push(['8.mp4', 108.0, 110.0]);
    const s = await setup([{ plan: bad }, { plan: await goodPlan() }]);
    expect(await s.run()).toMatchObject({ outcome: 'done' });
    const errorsFile = path.join(s.dir, 'errors.json');
    const base = `JOB job=${s.jobFile} digest=${path.join(s.dir, 'digest.md')} jobDir=${s.dir}`;
    expect(await s.prompts()).toEqual([base, `${base} FIX ${errorsFile}`]);
    const errs = JSON.parse(await fs.readFile(errorsFile, 'utf8'));
    expect(errs.errors.map((e) => e.rule)).toContain('ep-backward');
    expect(errs.errors.every((e) => e.level !== 'warning')).toBe(true);
    expect(s.events.find((e) => e.kind === 'fix')).toMatchObject({ count: errs.errors.length });
    expect((await s.result()).attempts.map((a) => a.kind)).toEqual(['job', 'fix']);
  });

  it('sửa rồi vẫn sai → cần xem, không chạy lần 3, không build', async () => {
    const bad = await goodPlan();
    bad.bodies.B2.push(['8.mp4', 108.0, 110.0]);
    const s = await setup([{ plan: bad }, { plan: bad }, { plan: await goodPlan() }]);
    expect(await s.run()).toMatchObject({ outcome: 'review' });
    expect(await s.prompts()).toHaveLength(2);
    expect((await s.result()).errors.map((e) => e.rule)).toContain('ep-backward');
    await expect(fs.access(path.join(s.dir, 'build'))).rejects.toThrow();
  });

  it('plan.json hỏng JSON → coi là lỗi, gửi sửa', async () => {
    const s = await setup([{ plan: '{ hỏng' }, { plan: await goodPlan() }]);
    expect(await s.run()).toMatchObject({ outcome: 'done' });
    expect(JSON.parse(await fs.readFile(path.join(s.dir, 'errors.json'), 'utf8')).errors[0].rule).toBe('json');
  });

  it('PLAN_FAIL → cần xem kèm lý do, không sửa', async () => {
    const s = await setup([{ marker: 'fail', reason: 'khoảng body quá ngắn' }]);
    expect(await s.run()).toMatchObject({ outcome: 'review' });
    expect(await s.result()).toMatchObject({ status: 'review', reason: 'khoảng body quá ngắn' });
    expect(await s.prompts()).toHaveLength(1);
  });

  it('chưa cài / chưa đăng nhập: lỗi trước khi gọi Claude', async () => {
    const miss = await setup([{}], { env: { tools: { claude: { ok: false, hint: 'npm i -g @anthropic-ai/claude-code' } } } });
    await expect(miss.run()).rejects.toMatchObject({ code: 'CLAUDE_MISSING' });
    await expect(fs.access(path.join(miss.dir, 'fake-args.json'))).rejects.toThrow();
    const out = await setup([{}], { env: { tools: { claude: { ok: true, loggedIn: false } } } });
    await expect(out.run()).rejects.toMatchObject({ code: 'CLAUDE_LOGIN' });
  });

  it('đăng nhập hết hạn giữa chừng (result báo /login) → CLAUDE_LOGIN', async () => {
    const s = await setup([{ auth: true }]);
    await expect(s.run()).rejects.toMatchObject({ code: 'CLAUDE_LOGIN' });
  });

  it('không ghi plan (vd. hết lượt) → CLAUDE_NO_PLAN; plan cũ để sang plan.prev.json, không kiểm nhầm', async () => {
    const s = await setup([{ marker: 'none', subtype: 'error_max_turns' }]);
    await fs.writeFile(path.join(s.dir, 'plan.json'), JSON.stringify(await goodPlan()));
    // Bản Claude Studio giữ (F09) thuộc plan cũ: chạy lại thì bỏ để "Về bản Claude" không quay về plan cũ
    await fs.writeFile(path.join(s.dir, 'plan.claude.json'), '{}');
    await expect(s.run()).rejects.toMatchObject({ code: 'CLAUDE_NO_PLAN', message: expect.stringContaining('error_max_turns') });
    await expect(fs.access(path.join(s.dir, 'plan.prev.json'))).resolves.toBeUndefined();
    await expect(fs.access(path.join(s.dir, 'plan.claude.json'))).rejects.toThrow();
  });
});
