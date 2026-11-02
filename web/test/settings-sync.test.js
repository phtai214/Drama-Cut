import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/state/store.js';
import { DEFAULT_PREFS, sanitizePrefs } from '../src/state/prefs.js';
import { connectSettings } from '../src/state/settings-sync.js';
import { ApiError } from '../src/lib/api.js';

// Server giả trong bộ nhớ: GET/PUT /settings, có thể tắt để giả lập mất kết nối
function fakeServer(initial = {}, { stored = true } = {}) {
  const server = { data: { ...DEFAULT_PREFS, ...initial }, stored, down: false, puts: [] };
  server.api = async (path, { method = 'GET', body } = {}) => {
    if (server.down) throw new ApiError(0, 'OFFLINE');
    if (path !== '/settings') throw new Error(path);
    if (method === 'PUT') {
      server.puts.push(body);
      Object.assign(server.data, body);
      server.stored = true;
    }
    return { ...server.data, stored: server.stored };
  };
  return server;
}

// Bộ hẹn giờ chạy tay để kiểm debounce
function manualTimers() {
  let fn = null;
  return { schedule: (f) => (fn = f, 1), cancel: () => { fn = null; }, run: () => { const f = fn; fn = null; return f?.(); } };
}

// Sự kiện giả có emit để bắn 'settings' / 'open'
function fakeEvents() {
  const map = new Map();
  return { on: (t, fn) => { map.set(t, [...(map.get(t) || []), fn]); return () => {}; }, emit: (t, d) => (map.get(t) || []).forEach((fn) => fn(d)) };
}

describe('settings-sync', () => {
  it('khởi động: áp settings của server lên prefs, trạng thái saved', async () => {
    const server = fakeServer({ theme: 'dark', editor: 'trace' });
    const prefs = createStore({ ...DEFAULT_PREFS });
    const sync = connectSettings(prefs, { api: server.api, ...manualTimers() });
    await sync.ready;
    expect(prefs.get()).toMatchObject({ theme: 'dark', editor: 'trace' });
    expect(sync.status.get().state).toBe('saved');
    expect(server.puts).toEqual([]);
  });

  it('server chưa có file: đẩy lựa chọn F01 ở localStorage lên', async () => {
    const server = fakeServer({}, { stored: false });
    const prefs = createStore({ ...DEFAULT_PREFS, theme: 'dark', lang: 'ko', display: 'solid' });
    const timers = manualTimers();
    const sync = connectSettings(prefs, { api: server.api, ...timers });
    await sync.ready;
    expect(prefs.get().theme).toBe('dark'); // không bị mặc định của server ghi đè
    await timers.run();
    expect(server.puts).toEqual([{ theme: 'dark', lang: 'ko', display: 'solid' }]);
    expect(server.stored).toBe(true);
  });

  it('gom nhiều thay đổi thành một PUT, không gửi trường chỉ ở trình duyệt', async () => {
    const server = fakeServer();
    const prefs = createStore({ ...DEFAULT_PREFS });
    const timers = manualTimers();
    const sync = connectSettings(prefs, { api: server.api, ...timers });
    await sync.ready;
    prefs.set({ theme: 'light' });
    prefs.set({ density: 'compact', sidebarCollapsed: true });
    await timers.run();
    expect(server.puts).toEqual([{ theme: 'light', density: 'compact' }]);
    expect(sync.status.get().state).toBe('saved');
  });

  it('mất server: giữ thay đổi, báo error, gửi lại khi SSE nối lại', async () => {
    const server = fakeServer();
    const prefs = createStore({ ...DEFAULT_PREFS });
    const timers = manualTimers();
    const events = fakeEvents();
    const sync = connectSettings(prefs, { api: server.api, events, ...timers });
    await sync.ready;
    server.down = true;
    prefs.set({ editor: 'trace' });
    await timers.run();
    expect(sync.status.get()).toEqual({ state: 'error', error: 'OFFLINE' });
    expect(prefs.get().editor).toBe('trace');

    server.down = false;
    events.emit('open');
    await vi.waitFor(() => expect(sync.status.get().state).toBe('saved'));
    expect(server.data.editor).toBe('trace');
  });

  it('server từ chối một trường (400): bỏ trường đó, trả giá trị cũ, gửi tiếp phần hợp lệ, không lặp lại', async () => {
    const server = fakeServer({ editor: 'trace' });
    const api = async (path, opts = {}) => {
      if (opts.method === 'PUT' && 'outputRoot' in opts.body) {
        server.puts.push(opts.body);
        throw new ApiError(400, 'VALIDATION', { fields: ['outputRoot'], reason: 'notWritable' });
      }
      return server.api(path, opts);
    };
    const prefs = createStore({ ...DEFAULT_PREFS });
    const timers = manualTimers();
    const sync = connectSettings(prefs, { api, ...timers });
    await sync.ready;
    const before = prefs.get().outputRoot;
    prefs.set({ outputRoot: '/Volumes/ReadOnly', editor: 'nguyen' });
    await timers.run();
    expect(sync.status.get()).toEqual({ state: 'error', error: 'VALIDATION' });
    expect(prefs.get().outputRoot).toBe(before);
    await timers.run();
    expect(server.puts.at(-1)).toEqual({ editor: 'nguyen' });
    expect(sync.status.get().state).toBe('saved');
    await timers.run();
    expect(server.puts).toHaveLength(2);
  });

  it('tab khác đổi (SSE settings) → áp ngay, không gửi ngược lại', async () => {
    const server = fakeServer();
    const prefs = createStore({ ...DEFAULT_PREFS });
    const timers = manualTimers();
    const events = fakeEvents();
    const sync = connectSettings(prefs, { api: server.api, events, ...timers });
    await sync.ready;
    events.emit('settings', { ...server.data, display: 'clean', quotas: [{ title: 'Mistaken for a Gold Digger', target: 4 }] });
    expect(prefs.get().display).toBe('clean');
    expect(prefs.get().quotas).toHaveLength(1);
    await timers.run();
    expect(server.puts).toEqual([]);
  });

  it('server khởi động không được → error, prefs giữ cache', async () => {
    const server = fakeServer();
    server.down = true;
    const prefs = createStore({ ...DEFAULT_PREFS, theme: 'dark' });
    const sync = connectSettings(prefs, { api: server.api, ...manualTimers() });
    await sync.ready;
    expect(sync.status.get().state).toBe('error');
    expect(prefs.get().theme).toBe('dark');
  });
});

describe('prefs sanitize', () => {
  it('trường mới của F02: số ngoài khoảng và kiểu sai bị bỏ', () => {
    expect(sanitizePrefs({ transparency: 140, claudeTimeoutMin: 2, density: 'tight', quotas: 'x', reduceMotion: true }))
      .toEqual({ ...DEFAULT_PREFS, reduceMotion: true });
  });
});

describe('settings-sync khi đóng trang', () => {
  it('pagehide gửi ngay phần đang chờ, kèm keepalive', async () => {
    const server = fakeServer();
    const seen = [];
    const api = (path, opts = {}) => (seen.push(opts.keepalive), server.api(path, opts));
    const listeners = {};
    const target = { addEventListener: (t, fn) => { listeners[t] = fn; } };
    const prefs = createStore({ ...DEFAULT_PREFS });
    const sync = connectSettings(prefs, { api, target, ...manualTimers() });
    await sync.ready;
    prefs.set({ theme: 'dark' });
    await listeners.pagehide();
    expect(server.data.theme).toBe('dark');
    expect(seen.at(-1)).toBe(true);
  });
});

describe('settings-sync sau reload', () => {
  it('phần chưa gửi ở lần trước được gửi tiếp và thắng bản cũ của server', async () => {
    const server = fakeServer({ theme: 'light' });
    const storage = new Map();
    const store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) };
    store.setItem('dramacut.pendingSettings', JSON.stringify({ theme: 'dark', lang: 'ko' }));
    const prefs = createStore({ ...DEFAULT_PREFS, theme: 'dark', lang: 'ko' });
    const timers = manualTimers();
    const sync = connectSettings(prefs, { api: server.api, storage: store, target: {}, ...timers });
    await sync.ready;
    expect(prefs.get()).toMatchObject({ theme: 'dark', lang: 'ko' });
    await timers.run();
    expect(server.puts).toEqual([{ theme: 'dark', lang: 'ko' }]);
    expect(storage.has('dramacut.pendingSettings')).toBe(false);
  });
});
