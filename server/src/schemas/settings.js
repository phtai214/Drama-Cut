// Settings của user (docs/02). validatePatch dùng cho PUT (báo lỗi từng trường),
// sanitizeSettings dùng khi đọc file (giá trị lạ → mặc định, không làm app vỡ).
import { FORMATS } from '../services/builder/index.js';
import { DEFAULT_TASKS, isValidTasks, normalizeTasks } from '../services/jobs/claude-tasks.js';
import { DEFAULT_SUBS_CLAUDE, LANG_CODES, MAX_CHARS, defaultMaxChars, isLangList, isSubsClaude, sortLangs } from '../services/subs/langs.js';

export const SETTINGS_OPTIONS = {
  lang: ['vi', 'ko', 'en'],
  theme: ['light', 'dark', 'system'],
  display: ['glass', 'clean', 'solid'],
  density: ['comfy', 'compact'],
};

export const CLAUDE_TIMEOUT = { min: 5, max: 60 };
// Trần lượt của một lần chạy Claude (Trace chốt 120 ngày 03/11/2026; F12 đưa vào Cài đặt)
export const CLAUDE_TURNS = { min: 30, max: 300 };
// Số luồng whisper-cli (nợ F06: -t 4 cố định làm máy nóng)
export const WHISPER_THREADS = { min: 1, max: 8 };
const MAX_QUOTAS = 50;
const MAX_RECENT = 50;

export const defaultSettings = (whisperModel = '', outputRoot = '') => ({
  editor: '',
  lang: 'vi',
  theme: 'system',
  display: 'glass',
  density: 'comfy',
  transparency: 20,
  reduceTransparency: false,
  reduceMotion: false,
  quotas: [],
  knownSeries: [],
  recentTitles: [],
  recentSeries: [],
  whisperModel,
  claudeTimeoutMin: 15,
  claudeMaxTurns: 120,
  // F15: model + effort mặc định cho từng việc (Wizard lấy làm giá trị đầu, mỗi job chọn lại được)
  claudeTasks: DEFAULT_TASKS,
  whisperThreads: 4,
  // Thông báo macOS khi job xong (F06); tắt được trong Cài đặt › Giao diện (F12)
  notifyDone: true,
  outputRoot,
  exportFormats: ['xml', 'srt'],
  // F18: ngôn ngữ sub dịch thêm khi xuất (trống = chỉ sub gốc), ký tự/dòng từng ngôn ngữ, model + effort việc dịch
  subLangs: [],
  subMaxChars: defaultMaxChars(),
  subsClaude: DEFAULT_SUBS_CLAUDE,
  // ID video export tiếp theo, một bộ đếm chung mọi phim (Trace chốt 05/11/2026); null = chưa đặt, hỏi ở bảng xem trước
  nextExportId: null,
});

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isStr = (v, max = 4096) => typeof v === 'string' && v.length <= max;

// Tập con của FORMATS, sắp theo thứ tự chuẩn; phải có ít nhất một timeline (XML hoặc EDL)
function exportFormats(v) {
  if (!Array.isArray(v) || !v.every((f) => FORMATS.includes(f))) return undefined;
  const out = FORMATS.filter((f) => v.includes(f));
  return out.includes('xml') || out.includes('edl') ? out : undefined;
}

// Mỗi trường: kiểm tra → trả giá trị đã chuẩn hóa, hoặc undefined nếu sai
const FIELDS = {
  editor: (v) => (isStr(v, 64) ? v.trim() : undefined),
  lang: (v) => (SETTINGS_OPTIONS.lang.includes(v) ? v : undefined),
  theme: (v) => (SETTINGS_OPTIONS.theme.includes(v) ? v : undefined),
  display: (v) => (SETTINGS_OPTIONS.display.includes(v) ? v : undefined),
  density: (v) => (SETTINGS_OPTIONS.density.includes(v) ? v : undefined),
  claudeTasks: (v) => (isValidTasks(v) ? normalizeTasks(v) : undefined),
  transparency: (v) => (isInt(v, 0, 100) ? v : undefined),
  reduceTransparency: (v) => (typeof v === 'boolean' ? v : undefined),
  reduceMotion: (v) => (typeof v === 'boolean' ? v : undefined),
  quotas: (v) => {
    if (!Array.isArray(v) || v.length > MAX_QUOTAS) return undefined;
    // seriesId (F04): chỉ tiêu đã gắn với phim trong Thư viện; chưa gắn thì ghép theo tên
    const ok = v.every((q) => q && isStr(q.title, 200) && q.title.trim() && isInt(q.target, 1, 999) && (q.seriesId == null || isStr(q.seriesId, 40)));
    return ok ? v.map((q) => ({ title: q.title.trim(), target: q.target, ...(q.seriesId ? { seriesId: q.seriesId } : {}) })) : undefined;
  },
  // Tên phim đã nhập (gợi ý ở hộp thoại Thêm series), mới nhất trước
  recentTitles: (v) => (Array.isArray(v) && v.length <= MAX_RECENT && v.every((s) => isStr(s, 200) && s.trim()) ? [...new Set(v.map((s) => s.trim()))] : undefined),
  // Phim mở ở Tạo output gần đây [{ id, at }], mới nhất trước (trang chọn phim)
  recentSeries: (v) => (Array.isArray(v) && v.length <= MAX_RECENT && v.every((r) => r && isStr(r.id, 40) && isStr(r.at, 40)) ? v.map((r) => ({ id: r.id, at: r.at })) : undefined),
  knownSeries: (v) => (Array.isArray(v) && v.every((p) => isStr(p) && p.startsWith('/')) ? [...new Set(v)] : undefined),
  whisperModel: (v) => (isStr(v) && (v === '' || v.startsWith('/')) ? v.trim() : undefined),
  claudeTimeoutMin: (v) => (isInt(v, CLAUDE_TIMEOUT.min, CLAUDE_TIMEOUT.max) ? v : undefined),
  claudeMaxTurns: (v) => (isInt(v, CLAUDE_TURNS.min, CLAUDE_TURNS.max) ? v : undefined),
  whisperThreads: (v) => (isInt(v, WHISPER_THREADS.min, WHISPER_THREADS.max) ? v : undefined),
  notifyDone: (v) => (typeof v === 'boolean' ? v : undefined),
  outputRoot: (v) => (isStr(v) && v.trim().startsWith('/') ? v.trim().replace(/(.)\/+$/, '$1') : undefined),
  exportFormats,
  subLangs: (v) => (isLangList(v) ? sortLangs(v) : undefined),
  subMaxChars: (v) => (v && typeof v === 'object' && LANG_CODES.every((l) => isInt(v[l], MAX_CHARS.min, MAX_CHARS.max)) ? Object.fromEntries(LANG_CODES.map((l) => [l, v[l]])) : undefined),
  subsClaude: (v) => (isSubsClaude(v) ? { model: v.model, effort: v.effort } : undefined),
  nextExportId: (v) => (v === null || isInt(v, 1, 999_999_999) ? v : undefined),
};

export function validatePatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { value: {}, errors: ['_body'] };
  const value = {};
  const errors = [];
  for (const [key, raw] of Object.entries(patch)) {
    const check = FIELDS[key];
    const v = check ? check(raw) : undefined;
    if (v === undefined) errors.push(key);
    else value[key] = v;
  }
  return { value, errors };
}

export function sanitizeSettings(raw, defaults) {
  const out = { ...defaults };
  if (!raw || typeof raw !== 'object') return out;
  // Settings trước F15 chỉ có claudeModel (sonnet | opus) cho cả job: giữ đúng lựa chọn đó cho cả 3 việc
  if (!raw.claudeTasks && (raw.claudeModel === 'opus' || raw.claudeModel === 'sonnet')) {
    raw = { ...raw, claudeTasks: normalizeTasks({ hooks: { model: raw.claudeModel, effort: 'medium' }, body: { model: raw.claudeModel, effort: 'medium' }, ai: { model: raw.claudeModel, effort: 'medium' } }) };
  }
  for (const [key, check] of Object.entries(FIELDS)) {
    if (!(key in raw)) continue;
    const v = check(raw[key]);
    if (v !== undefined) out[key] = v;
  }
  if (!out.whisperModel) out.whisperModel = defaults.whisperModel;
  if (!out.outputRoot) out.outputRoot = defaults.outputRoot;
  return out;
}
