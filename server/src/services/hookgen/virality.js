// Chặng Chấm điểm (F16 đợt 2): đưa video hook đã gen cho Virality Predictor của Higgsfield qua Claude + connector.
// Mỗi video một lượt (kind "score") có tiến độ realtime như lượt gen; video gen trên Higgsfield chấm bằng job_id (không
// tải lại), video không có job_id thì tải lên (media_upload → server PUT → confirm). Tối đa 15s / video, 4 video / lần.
// Xong hết: video điểm cao nhất thành "Higgsfield gợi ý" (session.scoreBest). Giữ kết quả thô (cắt gọn) để soát dạng dữ liệu.
import { HttpError } from '../../http-error.js';
import { MCP_ENV, HIGGSFIELD_PREFIX } from './connectors.js';
import { createStreamTracker } from './higgsfield-stream.js';
import { viralityPrompt, uploadPrompt, SCORE_TOOLS, RELAY_SYSTEM_PROMPT } from './prompts.js';
import { extractJson } from './reply.js';
import { MAX_SCORE_SEC, normalizeScore, pickBest } from './virality-parse.js';
import { putUpload as putDefault, mimeOf } from './assets.js';

const MAX_FILES = 4;
const RAW_MAX = 20_000;
const TIMEOUT_MS = 15 * 60_000;
const ORCHESTRATOR = { model: 'sonnet', effort: 'low' };
let seq = 0;
const runId = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;

export function createScorer({ runner, store, hub, connectors, probe, cwdOf, assetPath, putUpload = putDefault }) {
  const running = new Map();
  const emit = (job, hook, run) => hub.broadcast('hookgen:run', { jobId: job.jobId, hookId: hook.hookId, run });
  async function patchRun(job, hook, id, fn) {
    let out = null;
    await store.update(job, hook, (s) => {
      const r = s.runs.find((x) => x.id === id);
      if (r) { fn(r, s); r.steps = r.steps.slice(-80); out = r; }
    });
    if (out) emit(job, hook, out);
    return out;
  }
  const claude = (job, extra) => runner.run({ cacheDir: cwdOf(job), systemPrompt: RELAY_SYSTEM_PROMPT, useMcp: true, env: MCP_ENV, ...ORCHESTRATOR, ...extra });

  async function scoreOne({ job, hook, run, asset, signal }) {
    const onStep = (st) => patchRun(job, hook, run.id, (r) => r.steps.push({ t: new Date().toISOString(), code: st.code, ...(st.jobs ? { jobs: st.jobs } : {}) }));
    try {
      let id = asset.jobId ?? null;
      let confirm = false;
      if (!id) {
        const up = createStreamTracker({ onStep });
        await claude(job, { prompt: uploadPrompt([{ filename: asset.file, content_type: mimeOf(asset.file) ?? 'video/mp4' }]), allowTools: ['ToolSearch', `${HIGGSFIELD_PREFIX}media_upload`], maxTurns: 6, timeoutMs: 3 * 60_000, signal, onMessage: up.onMessage });
        const u = up.state.uploads[0];
        if (!u) throw new HttpError(502, 'UPLOAD_FAILED', 'Higgsfield did not return an upload URL');
        await putUpload(u.uploadUrl, assetPath(job, hook, asset.file), { contentType: u.contentType ?? 'video/mp4' });
        id = u.mediaId;
        confirm = true;
      }
      await patchRun(job, hook, run.id, (r) => { r.status = 'generating'; r.steps.push({ t: new Date().toISOString(), code: 'score.analyzing' }); });
      const tracker = createStreamTracker({ onStep });
      const { result } = await claude(job, { prompt: viralityPrompt({ id, confirm }), allowTools: SCORE_TOOLS, maxTurns: 60, timeoutMs: TIMEOUT_MS, signal, onMessage: tracker.onMessage });
      const reply = extractJson(result.text) ?? {};
      // Số thô của tool trước (job_display có analysis thật; create / jobs_wait để bù), số Claude chép sau cùng chỉ để bù
      const raws = tracker.state.payloads.filter((p) => ['virality_predictor', 'jobs_wait', 'job_display'].includes(p.tool)).map((p) => p.payload);
      const score = normalizeScore([reply.metrics, ...raws]);
      if (!score) throw new HttpError(502, reply.error ? 'SCORE_FAILED' : 'SCORE_EMPTY', reply.error ?? 'Virality Predictor returned no score');
      await patchRun(job, hook, run.id, (r) => {
        Object.assign(r, { status: 'done', score, jobIds: [reply.job_id ?? tracker.jobs()[0]?.jobId].filter(Boolean), raw: JSON.stringify(raws.at(-1) ?? reply.metrics ?? null).slice(0, RAW_MAX), finishedAt: new Date().toISOString() });
        r.steps.push({ t: r.finishedAt, code: 'score.done' });
      });
    } catch (err) {
      const canceled = err.name === 'AbortError';
      await patchRun(job, hook, run.id, (r) => {
        Object.assign(r, { status: canceled ? 'canceled' : 'error', error: canceled ? null : err.code ?? 'SCORE_FAILED', finishedAt: new Date().toISOString() });
        r.steps.push({ t: r.finishedAt, code: canceled ? 'canceled' : 'error', detail: canceled ? null : String(err.message ?? '').slice(0, 200) });
      }).catch(() => {});
    }
  }

  // files: tên file video trong kết quả gen của hook (assets kind video)
  async function start({ job, hook }, { files = [] } = {}) {
    const key = `${job.jobId}/${hook.hookId}`;
    const list = [...new Set(files)].slice(0, MAX_FILES + 1);
    if (!list.length) throw new HttpError(400, 'VALIDATION', 'Pick at least one video');
    if (list.length > MAX_FILES) throw new HttpError(400, 'SCORE_TOO_MANY', `At most ${MAX_FILES} videos at a time`);
    if (running.has(key)) throw new HttpError(409, 'GEN_BUSY', 'Scoring is already running for this hook');
    const hf = await connectors.higgsfield();
    if (!hf.connected) throw new HttpError(409, 'HIGGSFIELD_OFF', 'Higgsfield is not connected in Claude');
    const session = await store.get(job, hook);
    const videos = new Map(session.runs.filter((r) => r.kind === 'video').flatMap((r) => r.assets).map((a) => [a.file, a]));
    const assets = list.map((f) => {
      if (!videos.has(f)) throw new HttpError(400, 'VALIDATION', `Unknown video ${f}`);
      return videos.get(f);
    });
    // Virality Predictor nhận clip tối đa 15s: đo bằng ffprobe trước khi gửi (dư 0,5s cho sai số container)
    const durs = await Promise.all(assets.map(async (a) => (await probe(assetPath(job, hook, a.file)).catch(() => ({ dur: null }))).dur));
    const tooLong = assets.find((_, i) => durs[i] != null && durs[i] > MAX_SCORE_SEC + 0.5);
    if (tooLong) throw new HttpError(400, 'SCORE_TOO_LONG', `${tooLong.file} is longer than ${MAX_SCORE_SEC}s`);

    const ctl = new AbortController();
    running.set(key, ctl);
    const runs = assets.map((a, i) => ({ id: runId(), kind: 'score', status: a.jobId ? 'generating' : 'uploading', params: { file: a.file, dur: durs[i] }, prompt: '', inputs: [`asset:${a.file}`], jobIds: [], assets: [], cost: null, error: null, steps: [{ t: new Date().toISOString(), code: 'start' }], startedAt: new Date().toISOString(), finishedAt: null }));
    runs.forEach((r) => store.markLive(r.id, true));
    await store.update(job, hook, (s) => { s.runs.push(...runs); s.scoreBest = null; });
    runs.forEach((r) => emit(job, hook, r));
    (async () => {
      try {
        // Lần lượt từng video: mỗi thẻ có tiến độ riêng, không chiếm 2 lượt Claude cùng lúc
        for (const [i, run] of runs.entries()) {
          if (ctl.signal.aborted) {
            await patchRun(job, hook, run.id, (r) => Object.assign(r, { status: 'canceled', finishedAt: new Date().toISOString() }));
            continue;
          }
          await scoreOne({ job, hook, run, asset: assets[i], signal: ctl.signal });
        }
        const s = await store.update(job, hook, (st) => {
          const latest = new Map();
          for (const r of st.runs.filter((x) => x.kind === 'score' && x.status === 'done')) latest.set(r.params.file, { file: r.params.file, score: r.score });
          st.scoreBest = pickBest([...latest.values()]);
        });
        hub.broadcast('hookgen:scored', { jobId: job.jobId, hookId: hook.hookId, best: s.scoreBest });
      } finally {
        running.delete(key);
        runs.forEach((r) => store.markLive(r.id, false));
      }
    })();
    return runs;
  }

  function cancel({ job, hook }) {
    running.get(`${job.jobId}/${hook.hookId}`)?.abort();
    return { ok: true };
  }

  return { start, cancel, busy: (job, hook) => running.has(`${job.jobId}/${hook.hookId}`) };
}
