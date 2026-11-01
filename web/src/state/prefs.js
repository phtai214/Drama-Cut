// Lựa chọn giao diện của user. F01 lưu localStorage; F02 chuyển sang /api/settings.
import { createStore } from './store.js';

const KEY = 'dramacut.prefs';

const OPTIONS = {
  theme: ['light', 'dark', 'system'],
  lang: ['vi', 'ko', 'en'],
  display: ['glass', 'clean', 'solid'],
};

export const DEFAULT_PREFS = {
  theme: 'system',
  lang: 'vi',
  display: 'glass',
  sidebarCollapsed: false,
  inspectorOpen: true,
};

// Bỏ giá trị lạ (localStorage cũ hoặc bị sửa tay) thay vì để app vỡ
export function sanitizePrefs(raw) {
  const out = { ...DEFAULT_PREFS };
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, allowed] of Object.entries(OPTIONS)) {
    if (allowed.includes(raw[key])) out[key] = raw[key];
  }
  for (const key of ['sidebarCollapsed', 'inspectorOpen']) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  return out;
}

function read(storage) {
  try {
    return sanitizePrefs(JSON.parse(storage.getItem(KEY)));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function createPrefs(storage = globalThis.localStorage) {
  const store = createStore(read(storage));
  store.subscribe((state) => {
    try {
      storage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Chế độ riêng tư có thể chặn ghi; app vẫn chạy, chỉ không nhớ lựa chọn
    }
  });
  return store;
}

export const PREF_OPTIONS = OPTIONS;
