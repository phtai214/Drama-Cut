// Ghép SRT với video theo số tập. Trong một nhóm cùng số (2_, 2_A, 2_B), tên file có thể bị đặt ngược
// (Gold Digger: 2_A dùng 2_2.srt), nên thử mọi cách ghép và chọn cách mà câu thoại cuối không vượt
// thời lượng video; hòa thì ưu tiên ghép đúng nhãn.
import { labelKey } from './labels.js';

// SRT dài hơn video quá mức này thì coi như không thuộc video đó
export const FIT_TOLERANCE = 1;
// Nhóm lớn hơn thì không thử mọi hoán vị (n! tăng nhanh), chỉ ghép theo nhãn
const MAX_GROUP = 6;

export const srtFits = (video, srt) => srt.lastEnd == null || video.dur == null || srt.lastEnd <= video.dur + FIT_TOLERANCE;

// Mọi cách gán mỗi video một SRT khác nhau hoặc không có (null)
function* assignments(videos, srts, used = new Set(), i = 0, acc = []) {
  if (i === videos.length) {
    yield acc;
    return;
  }
  for (let j = 0; j < srts.length; j++) {
    if (used.has(j)) continue;
    used.add(j);
    yield* assignments(videos, srts, used, i + 1, [...acc, srts[j]]);
    used.delete(j);
  }
  yield* assignments(videos, srts, used, i + 1, [...acc, null]);
}

// Điểm so theo thứ tự: ít ghép sai độ dài → nhiều video có SRT → nhiều cặp đúng nhãn
function score(videos, picked) {
  let misfit = 0;
  let nominal = 0;
  let paired = 0;
  picked.forEach((s, i) => {
    if (!s) return;
    paired++;
    if (!srtFits(videos[i], s)) misfit++;
    if (s.label === videos[i].label) nominal++;
  });
  return [-misfit, paired, nominal];
}

const better = (p, q) => {
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return p[i] > q[i];
  return false;
};

function nominalPick(videos, srts) {
  const left = [...srts];
  return videos.map((v) => {
    const i = left.findIndex((s) => s.label === v.label);
    return i < 0 ? null : left.splice(i, 1)[0];
  });
}

function pairGroup(videos, srts) {
  if (videos.length > MAX_GROUP || srts.length > MAX_GROUP) return nominalPick(videos, srts);
  let best = null;
  for (const picked of assignments(videos, srts)) {
    const s = score(videos, picked);
    if (!best || better(s, best.s)) best = { s, picked };
  }
  return best.picked;
}

const groupBy = (items) => {
  const map = new Map();
  for (const it of items) {
    const k = labelKey(it.label)?.[0];
    if (k == null) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(it);
  }
  return map;
};

// videos: [{file, label, dur}], srts: [{file, label, lastEnd}] → Map file video → file SRT
export function pairSrts(videos, srts) {
  const out = new Map();
  const srtGroups = groupBy(srts);
  for (const [n, group] of groupBy(videos)) {
    const picked = pairGroup(group, srtGroups.get(n) ?? []);
    group.forEach((v, i) => picked[i] && out.set(v.file, picked[i].file));
  }
  return out;
}
