// Trạng thái công cụ (ffmpeg, Whisper, Claude) từ /api/system/env, dùng cho badge Claude và màn Cài đặt.
import { createStore } from './store.js';

// claude: checking | ready | login | missing | offline
export function claudeState({ loading, error, data }) {
  if (error) return 'offline';
  if (loading && !data) return 'checking';
  const c = data?.tools?.claude;
  if (!c?.ok) return 'missing';
  return c.loggedIn ? 'ready' : 'login';
}

export function createEnv({ api }) {
  const store = createStore({ loading: false, error: null, data: null });
  let inflight = null;

  function load({ refresh = false } = {}) {
    if (inflight && !refresh) return inflight;
    store.set({ loading: true });
    inflight = api(`/system/env${refresh ? '?refresh=1' : ''}`)
      .then((data) => store.set({ loading: false, error: null, data }))
      .catch((err) => store.set({ loading: false, error: err.code || 'OFFLINE' }))
      .finally(() => { inflight = null; });
    return inflight;
  }

  return { ...store, load };
}
