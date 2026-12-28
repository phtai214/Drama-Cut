// Hàng đợi phân tích: bền (state.json trong từng job folder, khởi động lại server thì chạy tiếp), chạy đúng
// 1 bước máy (ffmpeg / Whisper) một lúc trên toàn máy, job cũ trước. Bước Claude chạy ở làn riêng (một Claude một
// lúc): job A đang chờ Claude thì bước máy của job B vẫn chạy (nợ F07; Claude không giải mã video). Tạm dừng / hủy dừng ngay tiến trình ffmpeg/whisper đang chạy;
// bước đó quay về chờ (kết quả ghi nguyên tử nên không có file dở). SSE: job, job-progress, job-log, job-done.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, createQueue } from './store.js';
import { cacheDir } from './services/series-store.js';
import { HttpError } from './http-error.js';
import { initialState, recoverState, readState, writeState, logFile, nextTask, stepOf, hasHardErrors, resetErrors, markClaudeEp, settleClaudeEps } from './services/pipeline/job-state.js';
import { createRates, estimateRemaining } from './services/pipeline/eta.js';

const LOG_KEEP = 500;
const ACTIVE = ['queued', 'running'];
// Bước gọi Claude chạy ở làn riêng (một lượt Claude một lúc), không giữ khe nặng của ffmpeg
const LANE_STEPS = ['claude', 'subs'];

export function createJobQueue({ settings, series, pipeline, hub, notify = async () => {}, now = () => Date.now(), progressMs = 250, heavy = null }) {
  const entries = new Map();
  const rates = createRates();
  // jobId → AbortController của bước đang chạy (mỗi job một bước một lúc; bước máy và Claude của hai job khác nhau có thể cùng chạy)
  const active = new Map();
  // Làn Claude: promise của bước Claude đang chạy (null = rảnh)
  let claudeRun = null;
  let loop = null;
  let again = false;
  // Việc chạy sau khi job kết thúc (tự xuất…), đăng ký sau vì cần dịch vụ tạo sau hàng đợi
  const finishedHooks = [];

  const iso = () => new Date(now()).toISOString();
  const publish = (e) => hub.broadcast('job', e.state);
  const persist = (e) => e.save(() => writeState(e.job, e.state));
  const eta = (e) => { e.state.eta = estimateRemaining(e.state, rates); };

  // code: queued | start | done | cached | error | stopped | paused | resumed | canceled | retry | finished
  //       + bước Claude: claude-read | claude-view | claude-write | claude-say | claude-fix | built
  function log(e, task, code, note = null) {
    const entry = { t: iso(), ep: task?.ep ?? null, step: task?.step ?? null, code, note };
    e.logs.push(entry);
    if (e.logs.length > LOG_KEEP) e.logs.shift();
    fs.appendFile(logFile(e.job), `${JSON.stringify(entry)}\n`).catch(() => {});
    hub.broadcast('job-log', { jobId: e.job.jobId, entry });
  }

  function find(id) {
    const e = entries.get(id);
    if (!e) throw new HttpError(404, 'JOB_NOT_FOUND', 'Job not found');
    return e;
  }

  const track = (job, state, logs = []) => {
    const e = { job, state, logs, save: createQueue() };
    entries.set(job.jobId, e);
    return e;
  };

  async function readLogs(job) {
    const text = await fs.readFile(logFile(job), 'utf8').catch(() => '');
    return text.split('\n').filter(Boolean).slice(-LOG_KEEP).flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });
  }

  // Lúc khởi động: đọc mọi job của các phim trong Thư viện
  async function load() {
    for (const videoDir of (await settings.get()).knownSeries) {
      const dir = path.join(cacheDir(videoDir), 'jobs');
      for (const id of await fs.readdir(dir).catch(() => [])) {
        if (entries.has(id)) continue;
        const { data: job } = await readJson(path.join(dir, id, 'job.json')).catch(() => ({ data: null }));
        if (!job?.jobId) continue;
        let state = await readState(job);
        if (state) recoverState(state);
        else {
          // Job tạo trước khi có hàng đợi: hiện ra nhưng chờ user bấm Tiếp tục, không tự chạy việc nặng
          const s = await series.get(job.seriesId).catch(() => null);
          if (!s) continue;
          state = initialState(job, s, { status: 'paused' });
        }
        await persist(track(job, state, await readLogs(job)));
      }
    }
    kick();
  }

  async function add(job) {
    const s = await series.get(job.seriesId);
    const e = track(job, initialState(job, s));
    eta(e);
    await persist(e);
    log(e, null, 'queued');
    publish(e);
    kick();
    return e.state;
  }

  // error: có bước lỗi · review: plan cần editor xem · done: plan đạt, đã build · analyzed: job cũ chưa chạy Claude
  function finalStatus(state) {
    if (hasHardErrors(state)) return 'error';
    if (state.claude.status !== 'done') return 'analyzed';
    return state.claude.outcome === 'review' ? 'review' : 'done';
  }

  async function finalize(e) {
    Object.assign(e.state, { status: finalStatus(e.state), finishedAt: iso(), eta: 0 });
    await persist(e);
    log(e, null, 'finished', e.state.status);
    publish(e);
    hub.broadcast('job-done', { jobId: e.job.jobId, status: e.state.status });
    await notify(e.state).catch(() => {});
    for (const fn of finishedHooks) await Promise.resolve(fn(e.state)).catch((err) => console.warn('[queue] sau job lỗi:', err.message));
  }

  // Sự kiện stream của Claude → log + chấm từng tập (chỉ gửi state khi chấm đổi)
  function claudeEvent(e, ev) {
    const task = { ep: ev.ep ?? null, step: 'claude' };
    if ((ev.kind === 'read' || ev.kind === 'view') && ev.ep) {
      log(e, task, `claude-${ev.kind}`, path.basename(ev.file));
      if (markClaudeEp(e.state, ev.ep)) publish(e);
    } else if (ev.kind === 'write') log(e, task, 'claude-write', path.relative(e.job.cacheDir.normalize('NFC'), ev.file.normalize('NFC')));
    else if (ev.kind === 'say') log(e, task, 'claude-say', ev.text);
    else if (ev.kind === 'fix') log(e, task, 'claude-fix', String(ev.count));
    else if (ev.kind === 'snap') log(e, task, 'snap', String(ev.count));
    else if (ev.kind === 'built') log(e, task, 'built', `${ev.files} file${ev.clipped ? ` · ${ev.clipped} CLIPPED` : ''}`);
  }

  async function runOne(e, task) {
    const s = stepOf(e.state, task);
    const ep = e.state.episodes.find((x) => x.label === task.ep);
    const isClaude = task.step === 'claude';
    if (e.state.status !== 'running') Object.assign(e.state, { status: 'running', startedAt: e.state.startedAt ?? iso() });
    Object.assign(s, { status: 'running', pct: 0, error: null });
    const controller = new AbortController();
    active.set(e.job.jobId, controller);
    // Đổi thành lúc vào khe nặng: thời gian chờ preview / quét ngược không tính vào tốc độ học ETA
    let started = now();
    eta(e);
    await persist(e);
    publish(e);
    log(e, task, 'start');

    let last = 0;
    const onPct = (p) => {
      s.pct = Math.max(0, Math.min(1, p));
      if (now() - last < progressMs) return;
      last = now();
      eta(e);
      hub.broadcast('job-progress', { jobId: e.job.jobId, ep: task.ep, step: task.step, pct: s.pct, eta: e.state.eta });
    };
    try {
      const onEvent = isClaude ? (ev) => claudeEvent(e, ev) : undefined;
      const exec = () => {
        started = now();
        return pipeline.runTask(e.job, task, { signal: controller.signal, onPct, onEvent });
      };
      // Bước máy (ffmpeg, Whisper) vào khe nặng chung với preview / quét ngược; bước Claude không giải mã video
      const r = heavy && !LANE_STEPS.includes(task.step) ? await heavy.run(exec, { signal: controller.signal }) : await exec();
      const ms = now() - started;
      Object.assign(s, { status: r.cached ? 'cached' : 'done', pct: 1, ms });
      if (isClaude) {
        s.outcome = r.outcome ?? 'done';
        settleClaudeEps(e.state, 'done');
      } else if (!r.cached) rates.learn(task.step, ep, ms);
      log(e, task, r.cached ? 'cached' : 'done', r.note ?? null);
    } catch (err) {
      if (controller.signal.aborted) {
        Object.assign(s, { status: 'pending', pct: 0 });
        if (isClaude) settleClaudeEps(e.state, 'pending');
        log(e, task, 'stopped');
      } else {
        // code: CLAUDE_LOGIN, CLAUDE_MISSING… để màn Hàng đợi chỉ đường sang Cài đặt
        Object.assign(s, { status: 'error', pct: 0, error: err.message, code: err.code ?? null, ms: now() - started });
        if (isClaude) settleClaudeEps(e.state, 'error');
        log(e, task, 'error', err.message);
      }
    } finally {
      active.delete(e.job.jobId);
    }
    eta(e);
    await persist(e);
    publish(e);
  }

  // Bước Claude chạy nền ở làn riêng; xong thì kick để chốt job và cho Claude của job kế tiếp vào
  function startClaude(e, task) {
    claudeRun = runOne(e, task)
      .catch((err) => console.error('[queue] claude', err))
      .finally(() => {
        claudeRun = null;
        kick();
      });
  }

  async function drain() {
    for (;;) {
      const jobs = [...entries.values()].filter((x) => ACTIVE.includes(x.state.status)).sort((p, q) => p.state.createdAt.localeCompare(q.state.createdAt));
      let ran = false;
      for (const e of jobs) {
        // Job đang chạy bước Claude ở làn riêng: chưa chốt, xét job sau
        if (active.has(e.job.jobId)) continue;
        const task = nextTask(e.state);
        if (!task) {
          await finalize(e);
          ran = true;
          break;
        }
        if (LANE_STEPS.includes(task.step)) {
          if (claudeRun) continue; // làn Claude đang bận: thử bước máy của job sau
          startClaude(e, task);
          ran = true;
          break;
        }
        await runOne(e, task);
        ran = true;
        break;
      }
      if (!ran) return;
    }
  }

  // Một vòng chạy duy nhất; gọi lúc đang chạy thì vòng đó xét lại hàng đợi trước khi dừng
  function kick() {
    if (loop) {
      again = true;
      return loop;
    }
    loop = (async () => {
      do {
        again = false;
        await drain();
      } while (again);
    })()
      // Lỗi ngoài dự kiến (vd. không ghi được state.json): ghi log, vòng sau vẫn chạy được
      .catch((err) => console.error('[queue]', err))
      .finally(() => { loop = null; });
    return loop;
  }

  async function transition(id, allowed, status, code) {
    const e = find(id);
    if (!allowed.includes(e.state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${e.state.status}`);
    e.state.status = status;
    if (!ACTIVE.includes(status)) active.get(id)?.abort();
    eta(e);
    await persist(e);
    log(e, null, code);
    publish(e);
    kick();
    return e.state;
  }

  return {
    load,
    add,
    list: () => [...entries.values()].map((e) => e.state).sort((p, q) => q.createdAt.localeCompare(p.createdAt)),
    get(id) {
      const e = find(id);
      return { state: e.state, job: e.job, logs: e.logs };
    },
    onFinished: (fn) => finishedHooks.push(fn),
    // Thư mục xuất gần nhất (tự xuất hoặc bấm Xuất): Hàng đợi hiện nút Mở folder. error: tự xuất không được
    async setExported(id, exported) {
      const e = find(id);
      e.state.exported = exported;
      await persist(e);
      publish(e);
    },
    pause: (id) => transition(id, ACTIVE, 'paused', 'paused'),
    resume: (id) => transition(id, ['paused'], 'queued', 'resumed'),
    cancel: (id) => transition(id, [...ACTIVE, 'paused'], 'canceled', 'canceled'),
    async retry(id) {
      const e = find(id);
      if (!['error', 'canceled', 'analyzed', 'review'].includes(e.state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${e.state.status}`);
      // analyzed (job trước F07) / review (plan cần xem): chạy lại Claude từ đầu
      resetErrors(e.state, { withClaude: ['analyzed', 'review'].includes(e.state.status) });
      // Chạy lại ra plan mới: xong thì tự xuất lại (folder mới, không ghi đè bản đã xuất)
      Object.assign(e.state, { finishedAt: null, exported: null });
      return transition(id, [e.state.status], 'queued', 'retry');
    },
    // Ẩn job đã xong / hủy / lỗi khỏi danh sách Hàng đợi (nợ F06). Không xóa gì: job vẫn ở .dramacut/jobs,
    // Báo cáo / Studio / Hook Lab vẫn đọc được; web chỉ lọc theo cờ hidden
    async hide(id) {
      const e = find(id);
      if ([...ACTIVE, 'paused'].includes(e.state.status)) throw new HttpError(409, 'JOB_STATE', `Job is ${e.state.status}`);
      e.state.hidden = true;
      await persist(e);
      log(e, null, 'hidden');
      publish(e);
      return e.state;
    },
    // Phim đang có job chạy/xếp hàng (chặn xóa cache giữa chừng)
    busy: (seriesId) => [...entries.values()].some((e) => e.state.seriesId === seriesId && ACTIVE.includes(e.state.status)),
    // Chờ cả vòng bước máy lẫn làn Claude yên (test, tắt server)
    async whenIdle() {
      while (loop || claudeRun) await (loop ?? claudeRun);
    },
  };
}
