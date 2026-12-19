// Dữ liệu Wizard bước 2–4 (hàm thuần, test được không cần DOM). Luật nghiệp vụ lấy thẳng từ server
// (body-plan, jobs/request, jobs/episodes) để web và POST /api/jobs kiểm cùng một chỗ.
import { BODY_DEFAULT, bodiesFor, defaultRatio, ratioOf, sortBodies } from '../../../../server/src/services/body-plan.js';
import { defaultRanges, episodesIn, rangesOverlap, usableEpisodes } from '../../../../server/src/services/jobs/episodes.js';
import { requestErrors } from '../../../../server/src/services/jobs/request.js';
import { DEFAULT_TASKS } from '../../../../server/src/services/jobs/claude-tasks.js';
import { DEFAULT_SUBS_CLAUDE } from '../../../../server/src/services/subs/langs.js';

export const STEPS = ['source', 'episodes', 'request', 'review'];
export const TYPES = ['A', 'B', 'C'];
export const AI_HOOK_DEFAULT = 10;
// Đầu/đuôi mỗi tập thường bị cắt (đứng hình, đen, lặng): ước lượng để báo body có thể thiếu
export const TRIM_PER_EP = 3;

// Nháp mới cho một phim; count = chỉ tiêu (debt F04), không có thì 4
export function initialDraft(series, { quota, formats, claude = DEFAULT_TASKS, subLangs = [], subsClaude = DEFAULT_SUBS_CLAUDE }) {
  const count = quota ?? 4;
  return {
    step: 'source',
    mode: 'full',
    ...defaultRanges(series),
    count,
    ratio: defaultRatio(count),
    bodies: bodiesFor(defaultRatio(count)),
    aiHookLen: AI_HOOK_DEFAULT,
    timer: true,
    sub: { maxChars: 32, singleLine: false },
    intensityMax: 'hot',
    formats: [...formats],
    notes: '',
    // F15: model + effort Claude từng việc, mặc định theo Cài đặt
    claude: structuredClone(claude),
    // F18: ngôn ngữ sub dịch + model/effort việc dịch, mặc định theo Cài đặt
    subLangs: [...subLangs],
    subsClaude: { ...subsClaude },
    outRoot: null,
  };
}

// Đổi số video: tỉ lệ mặc định 4:3:3 cho số mới, body theo loại giữ độ dài / khoảng tập đã chỉnh
export function withCount(draft, count) {
  if (draft.mode === 'hooks') {
    return { ...draft, count, ratio: { A: Math.ceil(count / 2), B: Math.floor(count / 2), C: 0 } };
  }
  const ratio = defaultRatio(count);
  return { ...draft, count, ratio, bodies: bodiesFor(ratio, draft.bodies) };
}

// Chỉ xuất hook: không body, không loại C (hook AI); quay lại đầy đủ thì lấy mặc định theo số video
export function withMode(draft, mode) {
  if (mode === draft.mode) return draft;
  if (mode === 'full') return withCount({ ...draft, mode }, draft.count);
  const ratio = { A: draft.ratio.A + draft.ratio.C, B: draft.ratio.B, C: 0 };
  return { ...draft, mode, ratio, bodies: [] };
}

// Kéo vòng tỉ lệ: body theo loại đi theo (loại về 0 thì body loại đó ẩn)
export function withRatio(draft, ratio) {
  const count = TYPES.reduce((s, t) => s + ratio[t], 0);
  return { ...draft, ratio, count, ...(draft.mode === 'hooks' ? {} : { bodies: bodiesFor(ratio, draft.bodies) }) };
}

// Sửa trực tiếp danh sách body (số video, loại, thêm, xóa): tỉ lệ + tổng số video tính lại từ body
export function withBodies(draft, bodies) {
  const next = sortBodies(bodies);
  const ratio = ratioOf(next);
  return { ...draft, bodies: next, ratio, count: TYPES.reduce((s, t) => s + ratio[t], 0) };
}

// Body mới: loại đang ít body nhất so với số video (hay cần tách nhất), 1 video, độ dài mặc định, tập tự động
export function addBody(draft) {
  const load = (t) => draft.ratio[t] / Math.max(1, draft.bodies.filter((b) => b.type === t).length);
  const type = TYPES.reduce((best, t) => (load(t) > load(best) ? t : best), 'A');
  return withBodies(draft, [...draft.bodies, { type, ...BODY_DEFAULT, range: null, outputs: 1 }]);
}

export function removeBody(draft, index) {
  if (draft.bodies.length <= 1) return draft;
  return withBodies(draft, draft.bodies.filter((_, i) => i !== index));
}

// Nháp / job trước 09/11/2026 (body không gắn loại): đổi sang body theo loại cho tỉ lệ đang có
export const migrateBodies = (draft) => (draft.mode === 'hooks' || !draft.ratio || !Array.isArray(draft.bodies) || draft.bodies.every((b) => b.type) ? draft : { ...draft, bodies: bodiesFor(draft.ratio) });

export function toRequest(draft, seriesId) {
  // step chỉ là chỗ đang đứng trong Wizard, không gửi server
  const rest = Object.fromEntries(Object.entries(draft).filter(([k]) => k !== 'step' && k !== 'outRoot'));
  return { seriesId, ...rest, ...(draft.outRoot ? { outRoot: draft.outRoot } : {}) };
}

// Lỗi của một bước (mã i18n wizard.err.<code>); bước Nguồn không có lỗi chặn
export const stepErrors = (draft, series, step) => requestErrors(toRequest(draft, series.id), series).filter((e) => e.step === step);

// Bước mở được: mọi bước trước nó không có lỗi
export function reachable(draft, series, step) {
  const i = STEPS.indexOf(step);
  return STEPS.slice(0, i).every((s) => !stepErrors(draft, series, s).length);
}

// Số tập + thời lượng thô của một khoảng
export function rangeStats(series, range) {
  const eps = episodesIn(usableEpisodes(series), range);
  return { n: eps.length, dur: eps.reduce((s, e) => s + (e.dur ?? 0), 0), eps };
}

export const overlap = (series, draft) => Boolean(draft.hookRange) && rangesOverlap(usableEpisodes(series), draft.bodyRange, draft.hookRange);

// Cảnh báo bước 4 → [{ key, vars }]; tập đã chọn = tập sẽ xem ảnh (job.episodesToView)
export function reviewWarnings(series, draft, { viewLabels, outDir }) {
  const out = [];
  if (draft.mode === 'full') {
    // Body chọn khoảng tập riêng thì chỉ tính các tập đó
    for (const b of draft.bodies) {
      const { n, dur } = rangeStats(series, b.range ?? draft.bodyRange);
      const usable = dur - n * TRIM_PER_EP;
      if (usable < b.min) out.push({ key: 'wizard.warn.bodyShort', vars: { body: b.name, min: b.min, usable: Math.max(0, Math.round(usable)) } });
    }
  }
  const picked = new Set(viewLabels);
  const eps = usableEpisodes(series).filter((e) => picked.has(e.label));
  const labels = (list) => list.map((e) => e.label).join(', ');
  const interpret = eps.filter((e) => e.warn.includes('fps-differs'));
  const realtime = eps.filter((e) => e.warn.includes('fps-realtime'));
  const noSrt = isBurned(series) ? [] : usableEpisodes(series).filter((e) => !e.srt);
  if (isBurned(series)) out.push({ key: 'wizard.warn.burned', vars: {} });
  if (interpret.length) out.push({ key: 'wizard.warn.interpret', vars: { eps: labels(interpret) } });
  if (realtime.length) out.push({ key: 'wizard.warn.realtime', vars: { eps: labels(realtime) } });
  if (noSrt.length) out.push({ key: 'wizard.warn.whisper', vars: { eps: labels(noSrt) } });
  if (overlap(series, draft)) out.push({ key: 'wizard.warn.overlap', vars: {} });
  if (outDir && [...outDir].some((ch) => ch.codePointAt(0) > 127)) out.push({ key: 'wizard.warn.nonAscii', vars: {} });
  return out;
}

// F20: phim sub cứng không xuất SRT, không dịch sub (server cũng bỏ khi tạo job); nháp giữ nguyên lựa chọn để đổi lại SRT không mất
export const isBurned = (series) => series?.subSource === 'burned';
export const outFormats = (series, draft) => (isBurned(series) ? draft.formats.filter((f) => f !== 'srt') : draft.formats);
export const subTargets = (series, draft) => (isBurned(series) ? [] : (draft.subLangs ?? []).filter((l) => l !== series.srtLang));

// 225 → "3:45"; "3:45" / "225" → 225, sai → null
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
export function parseClock(text) {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,4})\s*$/.exec(text ?? '');
  if (!m) return null;
  return m[1] != null ? (Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null) : Number(m[2]);
}

// Danh sách nhãn → các đoạn liền theo thứ tự tập: "E1–E3, E6, E20–E25" (bước 4, khối Tập sẽ phân tích)
export function labelRuns(order, list) {
  const keep = new Set(list);
  const runs = [];
  let run = null;
  for (const l of order) {
    if (!keep.has(l)) {
      run = null;
      continue;
    }
    if (run) run[1] = l;
    else runs.push((run = [l, l]));
  }
  return runs.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ');
}
