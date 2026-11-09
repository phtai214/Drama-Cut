// Dữ liệu Xưởng hook AI của một hook C (F16): session từ server + cập nhật realtime qua SSE (chữ Claude chạy dần,
// tiến độ lượt gen, xuất xong). Hành động ném lỗi API để màn báo bằng toast. Danh mục model + trạng thái
// Higgsfield dùng chung mọi hook (tải một lần, "Kiểm tra lại" thì làm mới).
import { createStore } from '../../../state/store.js';

const shared = { catalog: null, connectors: null };

export function createStudioData({ api, events, jobId, hookId, alive = () => true }) {
  const enc = encodeURIComponent;
  const base = `/hookgen/${enc(jobId)}/${enc(hookId)}`;
  const store = createStore({ session: null, hook: null, cast: [], exportDir: '', catalog: shared.catalog, connectors: shared.connectors, chat: { state: 'idle', replyId: null, text: '', error: null }, castBusy: false, error: null });
  // Xưởng rời màn (alive false) → gỡ mọi listener ở sự kiện kế tiếp
  const mine = (d) => {
    if (!alive()) {
      off.forEach((fn) => fn());
      return false;
    }
    return d?.jobId === jobId && d?.hookId === hookId;
  };

  async function load() {
    try {
      const v = await api(base);
      store.set({ session: v.session, hook: v.hook, cast: v.cast, exportDir: v.exportDir, error: null, chat: { ...store.get().chat, state: v.chatBusy ? 'thinking' : 'idle' } });
      if (v.cast.length && v.cast.some((c) => !c.built)) buildCast({});
    } catch (err) {
      store.set({ error: err.code || 'OFFLINE' });
    }
  }

  async function loadShared({ refresh = false } = {}) {
    if (!shared.catalog) shared.catalog = await api('/hookgen/catalog').catch(() => null);
    if (refresh || !shared.connectors) {
      store.set({ connectors: { ...(shared.connectors ?? {}), checking: true } });
      shared.connectors = await api(`/hookgen/connectors${refresh ? '?refresh=1' : ''}`).catch(() => ({ connected: false, status: 'error' }));
    }
    store.set({ catalog: shared.catalog, connectors: shared.connectors });
  }

  const setSession = (session) => session && store.set({ session });

  const off = [
    events.on('hookgen:chat', (d) => {
      if (!mine(d)) return;
      if (d.state === 'thinking') store.set({ chat: { state: 'thinking', replyId: d.replyId, text: '', error: null } });
      else store.set({ chat: { state: 'idle', replyId: null, text: '', error: d.state === 'error' ? d.error : null, detail: d.detail ?? null }, ...(d.session ? { session: d.session } : {}) });
      if (d.state !== 'thinking' && !d.session) load();
    }),
    events.on('hookgen:delta', (d) => {
      if (!mine(d)) return;
      const chat = store.get().chat;
      if (chat.replyId && chat.replyId !== d.replyId) return;
      store.set({ chat: { ...chat, state: 'streaming', replyId: d.replyId, text: chat.text + d.text } });
    }),
    events.on('hookgen:run', (d) => {
      const s = store.get().session;
      if (!mine(d) || !s) return;
      const runs = s.runs.some((r) => r.id === d.run.id) ? s.runs.map((r) => (r.id === d.run.id ? d.run : r)) : [...s.runs, d.run];
      const picks = { ...s.picks };
      if (d.run.status === 'done' && (d.run.kind === 'image' || d.run.kind === 'video') && !picks[d.run.kind] && d.run.assets[0]) picks[d.run.kind] = d.run.assets[0].file;
      store.set({ session: { ...s, runs, picks } });
    }),
    // Chấm xong cả lượt: server đã tính video gợi ý → tải lại session
    events.on('hookgen:scored', (d) => { if (mine(d)) load(); }),
    events.on('open', () => alive() && store.get().session && load()),
  ];

  async function buildCast(body) {
    store.set({ castBusy: true });
    try {
      store.set({ cast: await api(`${base}/cast`, { method: 'POST', body }) });
    } finally {
      store.set({ castBusy: false });
    }
  }

  return {
    ...store,
    load,
    loadShared,
    refreshConnectors: () => loadShared({ refresh: true }),
    dispose: () => off.forEach((fn) => fn()),
    async chat(text, { model, effort }) {
      const res = await api(`${base}/chat`, { method: 'POST', body: { text, model, effort } });
      setSession(res.session);
      if (store.get().chat.state === 'idle') store.set({ chat: { state: 'thinking', replyId: res.replyId, text: '', error: null } });
    },
    cancelChat: () => api(`${base}/chat/cancel`, { method: 'POST' }),
    choose: async (optionId) => setSession(await api(`${base}/choose`, { method: 'POST', body: { optionId } })),
    patch: async (body) => setSession(await api(base, { method: 'PATCH', body })),
    buildCast,
    async generate(body) {
      const run = await api(`${base}/generate`, { method: 'POST', body });
      const s = store.get().session;
      if (s && !s.runs.some((r) => r.id === run.id)) store.set({ session: { ...s, runs: [...s.runs, run] } });
      return run;
    },
    cancelRun: () => api(`${base}/generate/cancel`, { method: 'POST' }),
    // Bảng giá credit theo model + tham số (một lượt Claude, server cache 24h)
    pricing: (kind, params) => api('/hookgen/pricing', { method: 'POST', body: { kind, params } }),
    async score(files) {
      const runs = await api(`${base}/score`, { method: 'POST', body: { files } });
      const s = store.get().session;
      if (s) store.set({ session: { ...s, scoreBest: null, runs: [...s.runs, ...runs.filter((r) => !s.runs.some((x) => x.id === r.id))] } });
    },
    cancelScore: () => api(`${base}/score/cancel`, { method: 'POST' }),
    async exportFiles() {
      const res = await api(`${base}/export`, { method: 'POST' });
      setSession(res.session);
      return res;
    },
  };
}
