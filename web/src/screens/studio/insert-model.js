// Hàm thuần cho hộp thoại Thêm đoạn và chọn hook (F09): tập được chèn (trong khoảng body, tập chỉ đi tới so với
// đoạn trước/sau chỗ chèn), beats payoff/hook làm hook (A trong khoảng body, B trong khoảng tập trả phí).
import { compareEpisodes, labelKey } from '../../../../server/src/services/scan/labels.js';
import { episodesIn } from '../../../../server/src/services/jobs/episodes.js';
import { cueAcross, snapEdge, toFrameSec } from './edit-model.js';
import { fpsOf } from './studio-model.js';

// Luật hook A/B: 15–20s trong đúng 1 tập (F17)
export const HOOK_LEN = { min: 15, max: 20 };

const cmp = (a, b) => compareEpisodes({ label: a }, { label: b });
const labelOfClip = (model, clip) => model.plan.clips[clip]?.label ?? Object.values(model.episodes).find((e) => e.file === clip)?.label;

// Danh sách nhận đoạn mới + vị trí chèn (sau index): piece body đang chọn, không thì cuối body của timeline
export function insertTarget(edit, tl, piecePath) {
  if (piecePath && piecePath[2] !== 'hook') {
    const list = piecePath.slice(0, -1).reduce((o, k) => o[k], edit);
    return { list, index: piecePath.at(-1) };
  }
  const body = tl.kind === 'body' ? tl.body : edit.outputs.find((o) => o.name === tl.name)?.body;
  const list = body ? edit.bodies[body] : null;
  return list ? { list, index: list.length - 1 } : null;
}

// Tập chèn được: có số đo (sheets, dur), trong khoảng body; allowed = không làm tập đi lùi
export function insertChoices(model, edit, tl, piecePath) {
  const target = insertTarget(edit, tl, piecePath);
  if (!target) return [];
  const prev = target.list[target.index];
  const next = target.list[target.index + 1];
  const lo = prev && labelOfClip(model, prev[0]);
  const hi = next && labelOfClip(model, next[0]);
  const eps = Object.values(model.episodes).filter((e) => e.file && e.dur && labelKey(e.label));
  // Body có khoảng tập riêng (09/11/2026) thì chỉ chèn tập trong khoảng đó, không thì cả dải miễn phí
  const bodyName = piecePath?.[0] === 'bodies' ? piecePath[1] : tl.kind === 'body' ? tl.body : edit.outputs.find((o) => o.name === tl.name)?.body;
  const range = edit.request?.bodies?.find((b) => b.name === bodyName)?.range ?? edit.request?.bodyRange;
  const inRange = range ? episodesIn(eps, range) : eps;
  return [...inRange].sort(compareEpisodes).map((e) => ({
    label: e.label, file: e.file, dur: e.dur,
    allowed: (!lo || cmp(e.label, lo) >= 0) && (!hi || cmp(e.label, hi) <= 0),
    // Cùng tập với đoạn trước: bắt đầu ngay sau OUT của đoạn đó (tập chỉ đi tới trong một tập)
    start: prev && prev[0] === e.file ? prev[2] : (e.edges?.headIn ?? 0),
    // Cùng tập với đoạn sau: không được vượt IN của đoạn đó (không lặp hình)
    end: next && next[0] === e.file ? next[1] : e.dur,
  }));
}

// Đoạn [file, IN, OUT] đã bám shot và không cắt câu từ khoảng giây thô
export function snapRange(ep, a, b, cfps) {
  const opts = { scenes: ep.scenes, cues: ep.cues, cfps, dur: ep.dur };
  const out = snapEdge(b, { ...opts, edge: 'out', other: a });
  const inn = snapEdge(a, { ...opts, edge: 'in', other: out.t });
  return [ep.file, inn.t, out.t];
}

// Beats payoff/hook của các tập hợp loại hook, điểm cao trước; current = đang là hook của creative
export function hookChoices(model, edit, tl) {
  const out = edit.outputs.find((o) => o.name === tl.name);
  if (!out || (out.type !== 'A' && out.type !== 'B')) return [];
  const range = out.type === 'B' ? edit.request?.hookRange : edit.request?.bodyRange;
  const eps = Object.values(model.episodes).filter((e) => e.file && labelKey(e.label));
  const pool = range ? episodesIn(eps, range) : eps;
  const cur = out.hook?.segments?.[0];
  return pool.flatMap((e) => (e.beats ?? []).filter((b) => b.kind === 'payoff' || b.kind === 'hook').map((b) => ({
    label: e.label, file: e.file, t: b.t, end: b.end ?? b.t + HOOK_LEN.min, score: b.score ?? null, kind: b.kind, desc: b.desc ?? '',
    current: Boolean(cur && cur[0] === e.file && cur[1] < (b.end ?? b.t) && cur[2] > b.t),
  }))).sort((p, q) => (q.score ?? 0) - (p.score ?? 0) || cmp(p.label, q.label) || p.t - q.t);
}

// Hook từ beat: kéo dài tới tối thiểu 15s, tối đa 20s, bám shot, không cắt câu; desc như Claude ghi ("Pay Off E8: …")
export function hookFromBeat(model, beat) {
  const ep = model.episodes[beat.label];
  const cfps = fpsOf(model.plan.clips[ep.file]?.fps ?? ep.fps ?? model.plan.fps);
  const end = Math.min(Math.max(beat.end, beat.t + HOOK_LEN.min), beat.t + HOOK_LEN.max, ep.dur ?? Infinity);
  const seg = snapRange(ep, beat.t, end, cfps);
  // Mép OUT dừng ở cuối câu làm hook quá 20s: lùi về đầu câu đó
  const cue = cueAcross(ep.cues, end);
  if (seg[2] - seg[1] > HOOK_LEN.max + 0.01 && cue && cue.s > seg[1] + HOOK_LEN.min) seg[2] = toFrameSec(cue.s, cfps);
  const desc = `${beat.kind === 'payoff' ? 'Pay Off' : 'Hook'} ${beat.label}: ${beat.desc}`;
  return { seg, desc };
}
