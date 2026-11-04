// Hàm thuần sửa plan trong Studio (F09). edit = { bodies, outputs, sub } (bản server gửi trong model.edit),
// piece = đoạn chưa gộp của timeline (builder trả kèm path trỏ vào plan). Mọi hàm trả bản mới, không sửa bản cũ.
import { roundHalfEven } from './studio-model.js';

// Luật lệch 1 frame của scene detect (skill drama-ua-cut): OUT sớm ≥0.1s, IN muộn ≥0.05s so với điểm đổi shot
export const SCENE_OFFSET = { out: -0.1, in: 0.05 };
export const SNAP_SEC = 0.5;
// Như builder: câu bị cắt lẹm < 0.05s không tính là cắt ngang
const CUE_SLACK = 0.05;

const clone = (v) => structuredClone(v);
const round3 = (x) => Math.round(x * 1000) / 1000;
// Giây → đúng mép frame của clip, 3 chữ số như plan Claude ghi (toFrames của builder ra lại đúng frame đó)
export const toFrameSec = (t, cfps) => round3(roundHalfEven(t * cfps) / cfps);

// Mảng chứa đoạn và vị trí của đoạn trong mảng: ['bodies','B1',3] → bodies.B1, 3
function locate(edit, path) {
  const list = path.slice(0, -1).reduce((o, k) => o?.[k], edit);
  return { list, index: path.at(-1) };
}
export const segAt = (edit, path) => {
  const { list, index } = locate(edit, path);
  return list?.[index] ?? null;
};

// Giây nguồn tại giây timeline t trong một piece: realtime giữ nguyên, Interpret co giãn theo fps sequence / fps clip
export function pieceSourceTime(piece, t, { fps, cfps, realtime }) {
  const k = realtime ? 1 : fps / cfps;
  return piece.a + (t - piece.recIn) * k;
}

export function setEdge(edit, path, edge, t) {
  const next = clone(edit);
  const { list, index } = locate(next, path);
  const seg = list[index];
  list[index] = edge === 'in' ? [seg[0], t, seg[2]] : [seg[0], seg[1], t];
  return next;
}

// Cắt đôi đoạn tại giây nguồn t; quá sát mép (< 1 frame) thì không cắt
export function splitAt(edit, path, t, cfps) {
  const seg = segAt(edit, path);
  const at = toFrameSec(t, cfps);
  if (!seg || at - seg[1] < 1 / cfps || seg[2] - at < 1 / cfps) return null;
  const next = clone(edit);
  const { list, index } = locate(next, path);
  list.splice(index, 1, [seg[0], seg[1], at], [seg[0], at, seg[2]]);
  return next;
}

// Xóa đoạn: các đoạn sau dồn lên (timeline không có khoảng trống)
export function removeAt(edit, path) {
  const next = clone(edit);
  const { list, index } = locate(next, path);
  if (!list?.[index]) return null;
  list.splice(index, 1);
  return next;
}

// Chèn đoạn sau path (hoặc cuối body khi chưa chọn đoạn nào)
export function insertAfter(edit, path, seg, bodyName) {
  const next = clone(edit);
  if (path) {
    const { list, index } = locate(next, path);
    list.splice(index + 1, 0, seg);
  } else next.bodies[bodyName].push(seg);
  return next;
}

export function replaceHook(edit, outputIndex, seg, desc) {
  const next = clone(edit);
  const o = next.outputs[outputIndex];
  o.hook = { ...(o.hook ?? {}), segments: [seg], ...(desc ? { desc } : {}) };
  return next;
}

export function setBody(edit, outputIndex, body) {
  const next = clone(edit);
  next.outputs[outputIndex].body = body;
  return next;
}

export function setSingleLine(edit, single) {
  return { ...clone(edit), sub: { ...edit.sub, single_line: single } };
}

// Sửa body dùng chung thì đổi mọi creative dùng body đó; hook chỉ của một creative
export function affectedOutputs(edit, path) {
  if (path?.[0] !== 'bodies') return [];
  return edit.outputs.filter((o) => o.body === path[1]).map((o) => o.name);
}

// Câu đang bị t cắt ngang (bỏ qua mép lẹm < 0.05s)
export const cueAcross = (cues, t) => (cues ?? []).find((c) => t > c.s + CUE_SLACK && t < c.e - CUE_SLACK) ?? null;

// Vị trí mới của một mép khi kéo tới giây nguồn t:
// 1) bám điểm đổi shot gần nhất trong ±0.5s (OUT = scene − 0.1, IN = scene + 0.05);
// 2) không cắt ngang câu: dừng ở mép câu gần hơn (giữ Option thì bỏ qua);
// 3) kẹp trong [0, dur] và cách mép kia ≥ 1 frame.
export function snapEdge(t, { edge, scenes = [], cues = [], cfps, dur, other, alt = false }) {
  let x = t;
  let snap = null;
  if (!alt) {
    let best = SNAP_SEC;
    for (const s of scenes) {
      const target = s + SCENE_OFFSET[edge];
      const d = Math.abs(target - t);
      if (d <= best) {
        best = d;
        snap = s;
        x = target;
      }
    }
  }
  let blocked = null;
  const cue = cueAcross(cues, x);
  if (cue && !alt) {
    blocked = cue;
    snap = null;
    x = x - cue.s < cue.e - x ? cue.s : cue.e;
  }
  const minGap = 1 / cfps;
  x = edge === 'in' ? Math.min(x, other - minGap) : Math.max(x, other + minGap);
  x = Math.max(0, dur ? Math.min(x, dur) : x);
  return { t: toFrameSec(x, cfps), snap, blocked, crossing: alt ? cueAcross(cues, x) : null };
}
