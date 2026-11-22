// Yêu cầu từ Wizard → job.request (docs/02). Hàm thuần: web dùng để khóa bước, server dùng để trả 400.
// Lỗi là mã i18n (wizard.err.<code>) kèm bước để web nhảy về đúng chỗ.
import { FORMATS } from '../builder/formats.js';
import { labelKey } from '../scan/labels.js';
import { episodesIn, usableEpisodes } from './episodes.js';
import { isValidTasks, normalizeTasks } from './claude-tasks.js';
import { isLangList, isSubsClaude, normalizeSubsClaude, sortLangs } from '../subs/langs.js';

export const MODES = ['full', 'hooks'];
export const INTENSITY = ['romance', 'hot', 'very hot'];
export const LIMITS = {
  count: { min: 1, max: 50 },
  body: { min: 30, max: 1200 },
  aiHookLen: { min: 1, max: 30 },
  maxChars: { min: 16, max: 60 },
  notes: 2000,
};
const TYPES = ['A', 'B', 'C'];
const isInt = (v, { min, max }) => Number.isInteger(v) && v >= min && v <= max;

function rangeErrors(range, eps, field, add) {
  const known = new Set(eps.map((e) => e.label));
  if (!Array.isArray(range) || range.length !== 2 || !range.every((l) => known.has(l))) return add('episodes', field, 'rangeUnknown');
  const [a, b] = range.map(labelKey);
  if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) add('episodes', field, 'rangeOrder');
}

// → [{ step: 'episodes' | 'request', field, code }]
export function requestErrors(req, series) {
  const errors = [];
  const add = (step, field, code) => errors.push({ step, field, code });
  const eps = usableEpisodes(series);
  const hooks = req.mode === 'hooks';
  if (!MODES.includes(req.mode)) add('request', 'mode', 'mode');

  if (!req.bodyRange) add('episodes', 'bodyRange', 'bodyRangeRequired');
  else rangeErrors(req.bodyRange, eps, 'bodyRange', add);
  if (req.hookRange) rangeErrors(req.hookRange, eps, 'hookRange', add);
  else if (req.ratio?.B > 0) add('episodes', 'hookRange', 'hookRangeRequired');

  if (!isInt(req.count, LIMITS.count)) add('request', 'count', 'count');
  const ratio = req.ratio ?? {};
  if (!TYPES.every((t) => Number.isInteger(ratio[t]) && ratio[t] >= 0) || TYPES.reduce((s, t) => s + (ratio[t] ?? 0), 0) !== req.count) add('request', 'ratio', 'ratioSum');
  if (hooks && ratio.C > 0) add('request', 'ratio', 'hooksNoC');

  if (!hooks) {
    const bodies = Array.isArray(req.bodies) ? req.bodies : [];
    if (!bodies.length) add('request', 'bodies', 'bodiesRequired');
    // Body theo loại hook (09/11/2026): mỗi body một loại, khoảng tập riêng (nếu có) nằm trong dải miễn phí
    const free = new Set(episodesIn(eps, req.bodyRange).map((e) => e.label));
    bodies.forEach((b, i) => {
      if (!isInt(b.min, LIMITS.body) || !isInt(b.max, LIMITS.body) || b.min >= b.max) add('request', `bodies.${i}`, 'bodyMinMax');
      if (!Number.isInteger(b.outputs) || b.outputs < 1) add('request', `bodies.${i}`, 'bodyOutputs');
      if (!TYPES.includes(b.type)) add('request', `bodies.${i}`, 'bodyType');
      if (b.range != null) {
        const before = errors.length;
        rangeErrors(b.range, eps, `bodies.${i}`, (_step, field, code) => add('request', field, code));
        if (errors.length === before && !b.range.every((l) => free.has(l))) add('request', `bodies.${i}`, 'bodyEpsOutside');
      }
    });
    const sumOk = bodies.reduce((s, b) => s + (b.outputs ?? 0), 0) === req.count;
    if (bodies.length && !sumOk) add('request', 'bodies', 'bodyOutputsSum');
    // Tỉ lệ = tổng video các body từng loại (tổng đã sai thì chỉ báo lỗi tổng)
    if (bodies.length && sumOk && TYPES.some((t) => bodies.filter((b) => b.type === t).reduce((s, b) => s + (b.outputs ?? 0), 0) !== (ratio[t] ?? 0))) add('request', 'bodies', 'bodyTypeSum');
    if (ratio.C > 0 && !isInt(req.aiHookLen, LIMITS.aiHookLen)) add('request', 'aiHookLen', 'aiHookLen');
  }
  if (!isInt(req.sub?.maxChars, LIMITS.maxChars) || typeof req.sub?.singleLine !== 'boolean') add('request', 'sub', 'sub');
  if (!INTENSITY.includes(req.intensityMax)) add('request', 'intensityMax', 'intensity');
  const formats = Array.isArray(req.formats) ? req.formats : [];
  if (!formats.every((f) => FORMATS.includes(f)) || !formats.some((f) => f === 'xml' || f === 'edl')) add('request', 'formats', 'formats');
  if (typeof req.notes !== 'string' || req.notes.length > LIMITS.notes) add('request', 'notes', 'notes');
  // F15: không bắt buộc (job/nháp cũ không có); có thì phải đúng model + effort cho cả 3 việc
  if (req.claude != null && !isValidTasks(req.claude)) add('request', 'claude', 'claude');
  // F18: không bắt buộc (job/nháp cũ); sub dịch cần có SRT trong định dạng xuất
  if (req.subLangs != null && !isLangList(req.subLangs)) add('request', 'subLangs', 'subLangs');
  if (req.subsClaude != null && !isSubsClaude(req.subsClaude)) add('request', 'subsClaude', 'claude');
  return errors;
}

// Chỉ giữ trường của job.request, đúng thứ tự docs/02; chế độ hook không có body
export function normalizeRequest(req) {
  const hooks = req.mode === 'hooks';
  return {
    mode: req.mode,
    count: req.count,
    ratio: { A: req.ratio.A, B: req.ratio.B, C: req.ratio.C },
    bodies: hooks ? [] : req.bodies.map(({ name, type, min, max, outputs, range }) => ({ name, type, min, max, outputs, range: range ?? null })),
    bodyRange: req.bodyRange,
    hookRange: req.hookRange ?? null,
    aiHookLen: hooks ? 0 : req.aiHookLen,
    timer: Boolean(req.timer),
    sub: { maxChars: req.sub.maxChars, singleLine: req.sub.singleLine },
    intensityMax: req.intensityMax,
    formats: FORMATS.filter((f) => req.formats.includes(f)),
    notes: req.notes.trim(),
    ...(req.claude ? { claude: normalizeTasks(req.claude) } : {}),
    ...(req.subLangs?.length ? { subLangs: sortLangs(req.subLangs), subsClaude: normalizeSubsClaude(req.subsClaude) } : {}),
  };
}
