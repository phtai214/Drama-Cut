// Hàng đợi phân tích: danh sách state của các job + log của job đang xem. Server đẩy qua SSE:
// job (cả state), job-progress (% của bước đang chạy, 4 lần/giây), job-log, job-done.
import { createStore } from './store.js';

const LOG_KEEP = 500;

// Chấm trạng thái trên top bar: đang chạy > lỗi > tạm dừng > rảnh. vars.name = "GD Batch04"
export function jobDot(list) {
  const pickOne = (...statuses) => (list ?? []).find((j) => statuses.includes(j.status));
  const running = pickOne('running', 'queued');
  if (running) return { state: 'running', key: 'shell.jobRunning', vars: { name: `${running.show} ${running.batch}` } };
  const failed = pickOne('error');
  if (failed) return { state: 'error', key: 'shell.jobError', vars: { name: `${failed.show} ${failed.batch}` } };
  const paused = pickOne('paused');
  if (paused) return { state: 'paused', key: 'shell.jobPaused', vars: { name: `${paused.show} ${paused.batch}` } };
  return { state: 'idle', key: 'shell.jobIdle', vars: {} };
}

export function createJobsState({ api, events }) {
  // results: result.json của bước Claude theo job (lỗi validator, CLIPPED), tải cùng chi tiết job
  const store = createStore({ list: null, loading: false, error: null, logs: {}, meta: {}, results: {}, tick: 0 });
  const doneHandlers = new Set();
  const subsHandlers = new Set();

  async function load() {
    store.set({ loading: true });
    try {
      const { jobs } = await api('/jobs');
      store.set({ list: jobs, loading: false, error: null });
    } catch (err) {
      store.set({ loading: false, error: err.code || 'OFFLINE' });
    }
  }

  const find = (id) => store.get().list?.find((j) => j.jobId === id) ?? null;

  function upsert(state) {
    const list = store.get().list ?? [];
    const next = list.some((j) => j.jobId === state.jobId) ? list.map((j) => (j.jobId === state.jobId ? state : j)) : [state, ...list];
    store.set({ list: next.sort((p, q) => q.createdAt.localeCompare(p.createdAt)) });
  }

  events.on('job', (state) => state && upsert(state));
  events.on('subs-progress', (p) => p && subsHandlers.forEach((fn) => fn(p)));
  // Tiến độ sửa tại chỗ rồi tăng tick: màn chỉ cập nhật ô đang chạy, không dựng lại bảng
  events.on('job-progress', (p) => {
    const job = p && find(p.jobId);
    // Bước Claude chạy cho cả job: ep null, trạng thái ở job.claude
    const step = p?.ep == null ? job?.[p?.step] : job?.episodes.find((e) => e.label === p.ep)?.steps[p.step];
    if (!step) return;
    Object.assign(step, { status: 'running', pct: p.pct });
    job.eta = p.eta;
    store.set({ tick: store.get().tick + 1 });
  });
  events.on('job-log', (p) => {
    const logs = store.get().logs;
    if (!p || !logs[p.jobId]) return;
    store.set({ logs: { ...logs, [p.jobId]: [...logs[p.jobId], p.entry].slice(-LOG_KEEP) } });
  });
  events.on('job-done', (p) => {
    if (!p) return;
    // Job đang mở: tải lại result.json mới
    if (store.get().meta[p.jobId]) open(p.jobId).catch(() => {});
    doneHandlers.forEach((fn) => fn({ ...p, job: find(p.jobId) }));
  });
  events.on('open', () => store.get().list && load());

  // Mở một job: log đầy đủ + job.json (yêu cầu, thư mục xuất) + result.json; sau đó SSE nối thêm log
  async function open(id) {
    const { state, logs, job, result } = await api(`/jobs/${encodeURIComponent(id)}`);
    upsert(state);
    const cur = store.get();
    store.set({ logs: { ...cur.logs, [id]: logs }, meta: { ...cur.meta, [id]: job }, results: { ...cur.results, [id]: result ?? null } });
  }

  const act = (id, action) => api(`/jobs/${encodeURIComponent(id)}/${action}`, { method: 'POST' }).then(({ state }) => { upsert(state); return state; });

  return {
    ...store,
    load,
    find,
    open,
    pause: (id) => act(id, 'pause'),
    hide: (id) => act(id, 'hide'),
    resume: (id) => act(id, 'resume'),
    cancel: (id) => act(id, 'cancel'),
    retry: (id) => act(id, 'retry'),
    onDone(fn) {
      doneHandlers.add(fn);
      return () => doneHandlers.delete(fn);
    },
    // F18: tiến độ dịch sub từ hộp Xuất (POST /results/:id/export/subs) → { jobId, pct }
    onSubsProgress(fn) {
      subsHandlers.add(fn);
      return () => subsHandlers.delete(fn);
    },
  };
}
