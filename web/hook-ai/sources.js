'use strict';
// Each step follows the script and images chosen before it. A finished image or video stays on screen
// with its new prompt until it is generated again, and one click brings the previous prompt back.
const mediaKeys = ['im0', 'im1', 'im2', 'im3', 'video'];
const workingCopy = (k) => (set(k).pending?.n === sel(k).n ? set(k).pending : sel(k));
function scriptFields(old, script) {
  const list = [...[0, 1].map((i) => [old.cast[i], script.cast[i]])];
  for (const k of ['logline', 'place', 'light', 'opening', 'style']) list.push([old[k], script[k]]);
  old.beats.forEach((b, i) => {
    for (const k of ['camera', 'action', 'dialogue', 'sound', 'match']) list.push([b[k], script.beats[i][k]]);
  });
  return list.filter(([a, b]) => a?.[0]?.trim() && b);
}
// Null when a changed sentence is too short or repeated, so it cannot be found safely inside a prompt.
function scriptChanges(old, script) {
  if (old.beats.length !== script.beats.length) return null;
  const all = scriptFields(old, script),
    changes = all.filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]);
  const vague = changes.some(([a]) => a[0].trim().length < 12 || all.filter(([x]) => x[0] === a[0]).length > 1);
  return vague ? null : changes.sort((x, y) => y[0][0].length - x[0][0].length);
}
// Keeps hand-written lines and swaps only the script sentences inside them. When a change
// cannot be placed that way, the prompt is composed again from the new script.
function carryScript(next, v, k) {
  const compose = (from) => {
    const copy = structuredClone(from);
    delete copy.parallel;
    rebuild(copy, k);
    return copy;
  };
  const before = compose(v),
    fresh = compose(next);
  let rows;
  const items = set('script').items,
    cues = (n) => beatCues(items[n - 1], v.duration).join();
  // New or moved beats change the time marks, so the prompt is composed again.
  const sameBeats = k !== 'video' || cues(v.script) === cues(next.script);
  if (before.prompt !== v.prompt && next.duration == v.duration && sameBeats) {
    const changes = scriptChanges(items[v.script - 1], items[next.script - 1]);
    rows = changes && pairedRows(v, k);
    for (const [old, now] of changes || [])
      for (const row of rows)
        ['en', 'vi'].forEach((lang, j) => {
          if (old[j]?.trim()) row[lang] = row[lang].replaceAll(old[j], () => now[j]);
        });
    const text = rows?.map((r) => r.en).join('\n');
    if (rows && changes.some(([, now]) => fresh.prompt.includes(now[0]) && !text.includes(now[0]))) rows = null;
  }
  if (rows) {
    next.parallel = rows;
    next.prompt = rows.map((r) => r.en).join('\n');
  } else {
    next.prompt = fresh.prompt;
    if (fresh.parallel) next.parallel = fresh.parallel;
    else delete next.parallel;
  }
}
function followStep(k) {
  const v = workingCopy(k);
  if (v.fixedRefs || !isOld(k, v)) return;
  if (k === 'story') v.source = sel('src').n;
  else if (k === 'script') v.story = sel('story').n;
  else {
    const next = structuredClone(v),
      script = sel('script');
    if (v.script !== script.n) {
      if (k === 'video' && lengthOf(set('script').items[v.script - 1]) !== lengthOf(script))
        next.duration = lengthOf(script);
      next.script = script.n;
      carryScript(next, v, k);
    }
    next.inputs = v.inputs.map((_, i) => sel('im' + i).n);
    if (k === 'im3') updateOpeningRefs(next);
    if (next.prompt === v.prompt) {
      Object.assign(v, next);
      return;
    }
    const previous = set(k).pending;
    next.followed = true;
    set(k).pending = next;
    return { k, previous };
  }
}
let sourceNews;
function followSources() {
  if (!state.film?.hooks.length) return;
  if (step < 3) {
    for (const k of step === 1 ? ['story'] : step === 2 ? ['script'] : []) if (state.sets[setKey(k)]) followStep(k);
    return;
  }
  const hooks = step === 5 ? visibleIds() : [state.h],
    changed = [];
  for (const h of hooks)
    within(h, () => {
      for (const k of mediaKeys) {
        const done = state.sets[setKey(k)] && followStep(k);
        if (done) changed.push({ h, ...done });
      }
    });
  if (changed.length) sourceNews = changed;
}
// Shown after the page is drawn, because drawing clears the previous message.
function announceSources() {
  const list = sourceNews;
  sourceNews = null;
  if (!list) return;
  const many = new Set(list.map((x) => x.h)).size > 1,
    names = list.map(({ k }) => (k === 'video' ? 'Video' : items()[+k[2]]));
  toast(
    'Đã cập nhật prompt theo kịch bản mới · ' + (many ? list.length + ' mục' : names.join(', ')),
    'Hoàn tác',
    () => {
      for (const { h, k, previous } of list)
        within(h, () => {
          if (previous) set(k).pending = previous;
          else delete set(k).pending;
          workingCopy(k).fixedRefs = true;
        });
      render();
    },
  );
}
function sourceStatus() {
  if (step < 3) return '';
  if (draft.fixedRefs && isOld(activeKey(), draft))
    return btn('Dùng kịch bản mới', 'useSource', 'refresh-cw', 'mini editAction', 'Bản này đang giữ kịch bản cũ');
  return draft.followed
    ? '<span class="sourceStatus" title="Bản và kết quả trước vẫn còn trong Lịch sử">' +
        ico('check') +
        'Đã theo kịch bản mới</span>'
    : '';
}
function useSource() {
  delete sel(activeKey()).fixedRefs;
  delete draft.fixedRefs;
  if (dirty()) set().pending = structuredClone(draft);
  else delete set().pending;
  render();
}
// Leaving mid-translation waits for the last line, then continues on its own.
let afterSync;
const translating = (v) => syncPending(v) || promptWaiting(v);
function whenSynced(next) {
  afterSync = null;
  if (!translating(draft)) return next();
  afterSync = { v: draft, next };
  toast('Đang dịch nốt dòng vừa sửa. Tự chuyển khi xong.');
  flushTranslations();
}
function syncSettled() {
  if (!afterSync || (afterSync.v === draft && translating(draft))) return;
  const { v, next } = afterSync;
  afterSync = null;
  if (v === draft) next();
}
