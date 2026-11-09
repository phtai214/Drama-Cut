// Dữ liệu Wizard bước 2–4 (hàm thuần, test được không cần DOM). Luật nghiệp vụ lấy thẳng từ server
// (body-plan, jobs/request, jobs/episodes) để web và POST /api/jobs kiểm cùng một chỗ.
import { BODY_PRESETS, defaultBodies, defaultRatio, spreadTypes } from '../../../../server/src/services/body-plan.js';
import { defaultRanges, episodesIn, rangesOverlap, usableEpisodes } from '../../../../server/src/services/jobs/episodes.js';
import { requestErrors } from '../../../../server/src/services/jobs/request.js';
import { DEFAULT_TASKS } from '../../../../server/src/services/jobs/claude-tasks.js';

export const STEPS = ['source', 'episodes', 'request', 'review'];
export const TYPES = ['A', 'B', 'C'];
export const AI_HOOK_DEFAULT = 10;
// Đầu/đuôi mỗi tập thường bị cắt (đứng hình, đen, lặng): ước lượng để báo body có thể thiếu
export const TRIM_PER_EP = 3;

// Nháp mới cho một phim; count = chỉ tiêu (debt F04), không có thì 4
export function initialDraft(series, { quota, formats, claude = DEFAULT_TASKS }) {
  const count = quota ?? 4;
  return {
    step: 'source',
    mode: 'full',
    ...defaultRanges(series),
    count,
    ratio: defaultRatio(count),
    bodies: defaultBodies(count),
    aiHookLen: AI_HOOK_DEFAULT,
    timer: true,
    sub: { maxChars: 32, singleLine: false },
    intensityMax: 'hot',
    formats: [...formats],
    notes: '',
    // F15: model + effort Claude từng việc, mặc định theo Cài đặt
    claude: structuredClone(claude),
    outRoot: null,
  };
}

// Đổi số video: chia lại tỉ lệ và body theo luật mặc định (user chỉnh tiếp trên donut / bảng body)
export function withCount(draft, count) {
  if (draft.mode === 'hooks') {
    return { ...draft, count, ratio: { A: Math.ceil(count / 2), B: Math.floor(count / 2), C: 0 } };
  }
  return { ...draft, count, ratio: defaultRatio(count), bodies: defaultBodies(count) };
}

// Chỉ xuất hook: không body, không loại C (hook AI); quay lại đầy đủ thì lấy mặc định theo số video
export function withMode(draft, mode) {
  if (mode === draft.mode) return draft;
  if (mode === 'full') return withCount({ ...draft, mode }, draft.count);
  const ratio = { A: draft.ratio.A + draft.ratio.C, B: draft.ratio.B, C: 0 };
  return { ...draft, mode, ratio, bodies: [] };
}

export function withRatio(draft, ratio) {
  return { ...draft, ratio, count: TYPES.reduce((s, t) => s + ratio[t], 0) };
}

// Nhiều body (Trace 09/11/2026): mặc định vẫn 1 / 2 body theo số video, user thêm/bớt tùy ý. Tên luôn B1…Bn theo thứ tự;
// tổng số video giữ nguyên (body mới lấy 1 video từ body đông nhất, body bị xóa trả video cho body liền trước).
const renumber = (bodies) => bodies.map((b, i) => ({ ...b, name: `B${i + 1}` }));
export const canAddBody = (draft) => draft.bodies.length < draft.count && draft.bodies.some((b) => b.outputs > 1);

export function addBody(draft) {
  if (!canAddBody(draft)) return draft.bodies;
  const most = draft.bodies.reduce((m, b, i, all) => (b.outputs > all[m].outputs ? i : m), 0);
  const next = draft.bodies.map((b, i) => (i === most ? { ...b, outputs: b.outputs - 1 } : { ...b }));
  return renumber([...next, { name: '', ...BODY_PRESETS.single, outputs: 1 }]);
}

export function removeBody(draft, index) {
  if (draft.bodies.length <= 1) return draft.bodies;
  const heir = index > 0 ? index - 1 : 1;
  const next = draft.bodies.map((b, i) => (i === heir ? { ...b, outputs: b.outputs + draft.bodies[index].outputs } : { ...b }));
  return renumber(next.filter((_, i) => i !== index));
}

// Số A/B/C mỗi body (luật "chia đều giữa các body")
export const typesPerBody = (draft) => (draft.mode === 'hooks' ? {} : spreadTypes(draft.ratio, draft.bodies));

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
  const { n, dur } = rangeStats(series, draft.bodyRange);
  if (draft.mode === 'full') {
    const usable = dur - n * TRIM_PER_EP;
    for (const b of draft.bodies) if (usable < b.min) out.push({ key: 'wizard.warn.bodyShort', vars: { body: b.name, min: b.min, usable: Math.max(0, Math.round(usable)) } });
  }
  const picked = new Set(viewLabels);
  const eps = usableEpisodes(series).filter((e) => picked.has(e.label));
  const labels = (list) => list.map((e) => e.label).join(', ');
  const interpret = eps.filter((e) => e.warn.includes('fps-differs'));
  const realtime = eps.filter((e) => e.warn.includes('fps-realtime'));
  const noSrt = usableEpisodes(series).filter((e) => !e.srt);
  if (interpret.length) out.push({ key: 'wizard.warn.interpret', vars: { eps: labels(interpret) } });
  if (realtime.length) out.push({ key: 'wizard.warn.realtime', vars: { eps: labels(realtime) } });
  if (noSrt.length) out.push({ key: 'wizard.warn.whisper', vars: { eps: labels(noSrt) } });
  if (overlap(series, draft)) out.push({ key: 'wizard.warn.overlap', vars: {} });
  if (outDir && [...outDir].some((ch) => ch.codePointAt(0) > 127)) out.push({ key: 'wizard.warn.nonAscii', vars: {} });
  return out;
}

// 225 → "3:45"; "3:45" / "225" → 225, sai → null
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
export function parseClock(text) {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,4})\s*$/.exec(text ?? '');
  if (!m) return null;
  return m[1] != null ? (Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null) : Number(m[2]);
}
