'use strict';
// How a hook's seconds are shared between its beats. A script without its own split uses equal beats.
const maxBeats = 12,
  maxSeconds = 60;
const lengthOf = (v) => Number(v?.seconds) || 12;
const sumList = (list) => list.reduce((a, b) => a + b, 0);
function beatLens(v, total = lengthOf(v)) {
  const count = v?.beats?.length || 4,
    own = v?.lens?.length === count ? v.lens : Array(count).fill(1),
    whole = sumList(own);
  return own.map((x) => (x * total) / whole);
}
function beatCues(v, total) {
  let at = 0;
  return [0, ...beatLens(v, total).map((x) => +(at += x).toFixed(2))];
}
function beatLabel(v, i, total) {
  const cues = beatCues(v, total);
  return cues[i] + '–' + cues[i + 1] + 's';
}
const supported = (v, s) => params(lookupModel(v.id, 'video')).duration.some((x) => +x === s);
// Half-second steps, at least one second each, always adding up to the total. Null when they cannot fit.
function fitBeats(weights, total) {
  const steps = Math.round(total * 2),
    whole = sumList(weights),
    ideal = weights.map((x) => (x / whole) * steps);
  if (steps < weights.length * 2) return null;
  const out = ideal.map((x) => Math.max(2, Math.floor(x)));
  for (let left = steps - sumList(out); left; left += left > 0 ? -1 : 1) {
    const gap = out.map((x, i) => (left > 0 ? ideal[i] - x : x > 2 ? x - ideal[i] : -Infinity));
    out[gap.indexOf(Math.max(...gap))] += left > 0 ? 1 : -1;
  }
  return out.map((x) => x / 2);
}
const idealBeats = (total, pace = 3) => Math.max(2, Math.min(maxBeats, Math.round(total / pace)));
const newBeat = (sec) => ({ from: null, sec, title: '', note: '' });
// New beats split the longest one. Fewer beats drop the new ones first, then the shortest in the middle,
// so the opening and the final cut always stay.
function resizeBeats(list, count) {
  const out = list.map((x) => ({ ...x }));
  while (out.length < count) {
    const i = out.reduce((best, x, n) => (x.sec > out[best].sec ? n : best), 0),
      half = out[i].sec / 2;
    out[i].sec = half;
    out.splice(i + 1, 0, newBeat(half));
  }
  while (out.length > count) {
    const free = out.map((x, i) => i).filter((i) => i && i < out.length - 1 && !out[i].locked),
      fresh = free.filter((i) => out[i].from == null),
      from = fresh.length ? fresh : free;
    if (!from.length) break;
    const i = from.reduce((best, n) => (out[n].sec < out[best].sec ? n : best));
    out[i - 1].sec += out[i].sec;
    out.splice(i, 1);
  }
  return out;
}
function retime(text, v, total) {
  let i = 0;
  return text
    .replace(/\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/g, () => beatLabel(v, i++, total) + '  ')
    .replace(/^(\S+ · )\d+s · /m, '$1' + total + 's · ');
}
// The video prompt keeps every hand-written line when only the time marks move.
function retimeVideo(script, next) {
  const versions = set('video'),
    v = versions.pending || sel('video'),
    s = lengthOf(next);
  if (v.script !== script.n) return;
  const copy = structuredClone(v);
  delete copy.outputUrl;
  delete copy.jobID;
  Object.assign(copy, {
    n: versions.items.length + 1,
    parent: v.n,
    stamp: 'Theo kịch bản V' + next.n,
    script: next.n,
    duration: s,
    prompt: retime(v.prompt, next, s),
  });
  let i = 0;
  for (const row of copy.parallel || []) {
    if (row.type === 'shot') {
      for (const k of ['en', 'vi'])
        row[k] = row[k]?.replace(/\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/, beatLabel(next, i, s) + '  ') || '';
      i++;
    } else {
      row.en = retime(row.en, next, s);
      row.vi = row.vi.replace(/^(\S+ · )\d+ giây · /m, '$1' + s + ' giây · ');
    }
  }
  delete versions.pending;
  versions.items.push(copy);
  versions.pos = copy.n - 1;
}
const blankBeat = () => ({
  title: 'Beat mới',
  ...Object.fromEntries(Object.keys(beatLabels).map((k) => [k, ['', '']])),
});
// list gives the new order: from is the beat it continues, written holds what the AI wrote for it.
function arrangeScript(script, seconds, list, extra = {}) {
  const next = { ...structuredClone(script), seconds, lens: list.map((x) => x.sec), ...extra };
  next.beats = list.map((x) => ({
    ...structuredClone(x.from == null ? blankBeat() : script.beats[x.from]),
    ...x.written,
  }));
  next.locks = list.map((x) => x.from != null && !!script.locks?.[x.from]);
  const old = script.unpaired || {};
  next.unpaired = Object.fromEntries(Object.entries(old).filter(([k]) => k.startsWith('-1.')));
  list.forEach((x, i) => {
    if (x.from == null || x.written) return;
    for (const k of Object.keys(beatLabels))
      if (old[x.from + '.' + k] != null) next.unpaired[i + '.' + k] = old[x.from + '.' + k];
  });
  return compileScript(next);
}
function saveScriptTiming(next, script, stamp) {
  const d = set('script'),
    onlyTime = JSON.stringify(next.beats) === JSON.stringify(script.beats);
  next.n = d.items.length + 1;
  next.parent = script.n;
  next.stamp = stamp;
  d.items.push(next);
  d.pos = next.n - 1;
  // New wording reaches the image and video prompts through the usual source updates.
  if (onlyTime) retimeVideo(script, next);
}
