// Đồng bộ prefs ↔ /api/settings.
// - Khởi động: kéo settings về. Server chưa có file (stored=false) → đẩy lựa chọn F01 đang ở localStorage lên.
// - Đổi ở web: gom các trường đổi, PUT sau debounce. Lỗi → trạng thái 'error', lần đổi sau hoặc khi SSE nối lại thì gửi lại.
// - Server từ chối trường nào (400 kèm fields) → bỏ hẳn trường đó, trả về giá trị server đang giữ, không gửi lại mãi.
// - Tab khác đổi (SSE 'settings') hoặc SSE nối lại → áp bản của server, trừ trường đang chờ gửi.
// - Phần chưa gửi được ghi tạm vào localStorage: reload/đóng trang giữa chừng thì lần mở sau gửi tiếp.
import { createStore } from './store.js';
import { sanitizePrefs, SYNC_KEYS } from './prefs.js';

const MIGRATE_KEYS = ['theme', 'lang', 'display'];
const PENDING_KEY = 'dramacut.pendingSettings';

function readPending(storage) {
  try {
    const raw = JSON.parse(storage?.getItem(PENDING_KEY));
    return raw && typeof raw === 'object' ? pick(sanitizePrefs(raw), Object.keys(raw).filter((k) => SYNC_KEYS.includes(k))) : {};
  } catch {
    return {};
  }
}

function writePending(storage, pending) {
  try {
    if (Object.keys(pending).length) storage?.setItem(PENDING_KEY, JSON.stringify(pending));
    else storage?.removeItem(PENDING_KEY);
  } catch {
    // Không ghi được thì chỉ mất khả năng gửi tiếp sau reload
  }
}

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function connectSettings(prefs, { api, events, debounceMs = 300, schedule = setTimeout, cancel = clearTimeout, target = globalThis, storage = globalThis.localStorage } = {}) {
  // state: loading | saved | saving | error
  const status = createStore({ state: 'loading', error: null });
  let pending = readPending(storage);
  let timer = null;
  let applying = false;
  let lastServer = null;

  function setQuietly(patch) {
    applying = true;
    prefs.set(patch);
    applying = false;
  }

  function applyServer(server) {
    lastServer = server;
    const fresh = pick(sanitizePrefs({ ...prefs.get(), ...server }), SYNC_KEYS);
    for (const key of Object.keys(pending)) delete fresh[key];
    const changed = Object.fromEntries(Object.entries(fresh).filter(([k, v]) => !same(v, prefs.get()[k])));
    if (Object.keys(changed).length) setQuietly(changed);
  }

  async function flush({ keepalive = false } = {}) {
    if (timer) cancel(timer);
    timer = null;
    const patch = pending;
    if (!Object.keys(patch).length) return;
    pending = {};
    status.set({ state: 'saving', error: null });
    try {
      applyServer(await api('/settings', { method: 'PUT', body: patch, keepalive }));
      writePending(storage, pending);
      status.set({ state: Object.keys(pending).length ? 'saving' : 'saved', error: null });
    } catch (err) {
      const rejected = err.status === 400 && Array.isArray(err.body?.fields) ? err.body.fields : [];
      // Giữ lại để gửi lần sau (trừ trường bị từ chối), không ghi đè thay đổi mới hơn của user
      pending = { ...Object.fromEntries(Object.entries(patch).filter(([k]) => !rejected.includes(k))), ...pending };
      writePending(storage, pending);
      if (rejected.length && lastServer) setQuietly(pick(sanitizePrefs({ ...prefs.get(), ...lastServer }), rejected));
      status.set({ state: 'error', error: err.code || 'OFFLINE' });
      // Cả PUT bị từ chối vì một trường: phần còn lại hợp lệ thì gửi lại ngay
      if (rejected.length && Object.keys(pending).length) timer = schedule(flush, debounceMs);
    }
  }

  function queue(patch) {
    Object.assign(pending, patch);
    writePending(storage, pending);
    if (timer) cancel(timer);
    timer = schedule(flush, debounceMs);
  }

  prefs.subscribe((next, prev) => {
    if (applying) return;
    const patch = pick(next, SYNC_KEYS.filter((k) => !same(next[k], prev[k])));
    if (Object.keys(patch).length) queue(patch);
  });

  async function load() {
    try {
      const server = await api('/settings');
      if (!server.stored) queue({ ...pick(prefs.get(), MIGRATE_KEYS), ...pending });
      else if (Object.keys(pending).length) queue({});
      applyServer(server);
      if (!Object.keys(pending).length) status.set({ state: 'saved', error: null });
    } catch (err) {
      status.set({ state: 'error', error: err.code || 'OFFLINE' });
    }
  }

  events?.on('settings', (server) => server && applyServer(server));
  // Nối lại sau khi server khởi động lại: gửi phần còn nợ trước, rồi kéo bản mới
  events?.on('open', () => {
    if (status.get().state !== 'error') return;
    if (Object.keys(pending).length) flush();
    else load();
  });

  // Đóng/tải lại trang trong lúc đang chờ gom: gửi ngay, keepalive để request sống qua lúc trang tắt
  target.addEventListener?.('pagehide', () => flush({ keepalive: true }));

  const ready = load();
  return { status, ready, flush };
}
