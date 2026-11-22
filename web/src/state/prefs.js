// Lựa chọn của user. Nguồn thật là /api/settings (state/settings-sync.js); localStorage chỉ là bản cache
// để lần mở sau áp đúng theme ngay khung hình đầu, không nháy màu trong lúc chờ server.
import { createStore } from './store.js';
import { DEFAULT_TASKS, isValidTasks } from '../../../server/src/services/jobs/claude-tasks.js';
import { DEFAULT_SUBS_CLAUDE, LANG_CODES, MAX_CHARS, defaultMaxChars, isLangList, isSubsClaude } from '../../../server/src/services/subs/langs.js';

const KEY = 'dramacut.prefs';

const OPTIONS = {
  theme: ['light', 'dark', 'system'],
  lang: ['vi', 'ko', 'en'],
  display: ['glass', 'clean', 'solid'],
  density: ['comfy', 'compact'],
};

export const CLAUDE_TIMEOUT = { min: 5, max: 60 };
export const CLAUDE_TURNS = { min: 30, max: 300 };
export const WHISPER_THREADS = { min: 1, max: 8 };

export const DEFAULT_PREFS = {
  theme: 'system',
  lang: 'vi',
  display: 'glass',
  density: 'comfy',
  transparency: 20,
  reduceTransparency: false,
  reduceMotion: false,
  editor: '',
  quotas: [],
  // Tên phim đã nhập ở hộp thoại Thêm series (gợi ý lần sau), mới nhất trước
  recentTitles: [],
  // Phim mở ở Tạo output [{ id, at }], mới nhất trước
  recentSeries: [],
  whisperModel: '',
  claudeTimeoutMin: 15,
  claudeMaxTurns: 120,
  // F15: model + effort mặc định cho chọn hook · body · hook AI (Wizard lấy làm giá trị đầu)
  claudeTasks: DEFAULT_TASKS,
  whisperThreads: 4,
  notifyDone: true,
  // Server điền đường dẫn thật (~/Downloads/claude_output)
  outputRoot: '',
  exportFormats: ['xml', 'srt'],
  // F18: ngôn ngữ sub dịch mặc định (Wizard lấy làm giá trị đầu), ký tự/dòng từng ngôn ngữ, model + effort việc dịch
  subLangs: [],
  subMaxChars: defaultMaxChars(),
  subsClaude: DEFAULT_SUBS_CLAUDE,
  // Bố cục cửa sổ: chỉ lưu ở trình duyệt, không gửi server
  sidebarCollapsed: false,
  inspectorOpen: true,
  // Pet 12 cung hoàng đạo chạy trên mục Chỉ tiêu (F13); sở thích riêng máy này
  sidebarPet: true,
  // Intro khi mở app (F15); sở thích riêng máy này
  intro: true,
  // Nền sao lấp lánh (F15); sở thích riêng máy này
  sparkles: true,
};

export const LOCAL_KEYS = ['sidebarCollapsed', 'inspectorOpen', 'sidebarPet', 'intro', 'sparkles'];
export const SYNC_KEYS = Object.keys(DEFAULT_PREFS).filter((k) => !LOCAL_KEYS.includes(k));

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const FORMATS = ['xml', 'edl', 'srt'];
const CHECKS = {
  transparency: (v) => isInt(v, 0, 100),
  claudeTimeoutMin: (v) => isInt(v, CLAUDE_TIMEOUT.min, CLAUDE_TIMEOUT.max),
  claudeMaxTurns: (v) => isInt(v, CLAUDE_TURNS.min, CLAUDE_TURNS.max),
  whisperThreads: (v) => isInt(v, WHISPER_THREADS.min, WHISPER_THREADS.max),
  editor: (v) => typeof v === 'string',
  whisperModel: (v) => typeof v === 'string',
  outputRoot: (v) => typeof v === 'string',
  exportFormats: (v) => Array.isArray(v) && v.every((f) => FORMATS.includes(f)) && v.some((f) => f !== 'srt'),
  recentSeries: (v) => Array.isArray(v) && v.every((r) => r && typeof r.id === 'string' && typeof r.at === 'string'),
  recentTitles: (v) => Array.isArray(v) && v.every((s) => typeof s === 'string'),
  claudeTasks: isValidTasks,
  subLangs: isLangList,
  subMaxChars: (v) => Boolean(v) && LANG_CODES.every((l) => isInt(v[l], MAX_CHARS.min, MAX_CHARS.max)),
  subsClaude: isSubsClaude,
  quotas: (v) => Array.isArray(v) && v.every((q) => q && typeof q.title === 'string' && Number.isInteger(q.target)),
};

// Bỏ giá trị lạ (cache cũ, sửa tay, server khác phiên bản) thay vì để app vỡ
export function sanitizePrefs(raw) {
  const out = { ...DEFAULT_PREFS };
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, allowed] of Object.entries(OPTIONS)) {
    if (allowed.includes(raw[key])) out[key] = raw[key];
  }
  for (const key of ['sidebarCollapsed', 'inspectorOpen', 'sidebarPet', 'intro', 'sparkles', 'reduceTransparency', 'reduceMotion', 'notifyDone']) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  for (const [key, ok] of Object.entries(CHECKS)) {
    if (ok(raw[key])) out[key] = raw[key];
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
