'use strict';
// Applies a beat plan. The AI writes only the beats it was asked for, and the old version stays in history.
function drawModes() {
  if (beatPlan.target) return drawBeatNote();
  const { fresh } = planChange(),
    mode = planMode();
  const options = [
    ['all', 'AI chỉnh lại cho khớp', 'Giữ mạch truyện, co giãn hành động và thoại theo số giây'],
    ...(fresh ? [['new', 'AI chỉ viết beat mới', 'Các beat cũ giữ nguyên chữ']] : []),
    ['none', fresh ? 'Tự viết' : 'Giữ nguyên chữ', fresh ? 'Beat mới để trống để tự điền' : 'Chỉ đổi mốc thời gian'],
  ];
  $('#beatModes').innerHTML = options
    .map(
      ([k, name, note]) =>
        '<button role="radio" aria-checked="' +
        (k === mode) +
        '" data-act="beatMode:' +
        k +
        '"><b>' +
        name +
        '</b><small>' +
        note +
        '</small></button>',
    )
    .join('');
  $('#beatWriter').hidden = mode === 'none';
  drawBeatNote();
}
const beatScope = () => {
  const s = $('#durationScope')?.value;
  return s === 'group' ? state.group : s === 'all' ? visibleIds() : [state.h];
};
function drawBeatNote() {
  const p = beatPlan,
    note = $('#beatNote'),
    { fresh, removed, time } = planChange(),
    write = p.target ? [] : beatsToWrite(),
    odd = p.target ? [] : beatScope().filter((i) => !supported(forHook(i, 'video'), p.seconds));
  const cuts = p.list.some((x) => x.from != null && Math.abs(x.sec - beatLens(draft)[x.from]) > 0.01);
  const lines = [
    removed > 0 ? 'Bỏ ' + removed + ' beat, bản cũ vẫn ở Lịch sử.' : '',
    odd.length ? 'Model video của hook ' + odd.map(num).join(', ') + ' chưa hỗ trợ ' + p.seconds + ' giây.' : '',
    p.target ? 'Áp dụng cho các kịch bản viết từ ý tưởng sau lúc này.' : '',
  ].filter(Boolean);
  note.classList.toggle('gold', odd.length > 0);
  note.textContent = lines.join(' ');
  const go = $('[data-act=beatApply]');
  go.disabled = !p.target && !(fresh || removed || time || cuts || write.length);
  go.innerHTML =
    ico(write.length ? 'sparkles' : 'check') +
    (write.length ? 'Viết ' + write.length + ' beat và áp dụng' : 'Áp dụng · ' + p.seconds + 's');
  refresh();
}
function beatBrief(write) {
  const { list, seconds } = beatPlan;
  return [
    'Refit this hook to ' + seconds + ' seconds in ' + list.length + ' beats. The cut points are in context.cues.',
    write.some((i) => list[i].from == null)
      ? 'A target beat with isNew has no text yet. Write an original beat there that grows out of the beat before it, raises the stakes and leads into the next one. Follow its note when it has one.'
      : '',
    write.some((i) => list[i].from != null)
      ? 'For every other target beat keep its story event, characters, staging and the sense of its dialogue. Lengthen or trim the action and the lines so they play naturally in its own seconds, about two spoken words per second.'
      : '',
    'The first beat must grip within one second. The last beat cuts just before the resolution. Do not repeat an action between beats. Beats listed in context.removed are gone, so close that gap.',
  ]
    .filter(Boolean)
    .join(' ');
}
async function writeBeats(script, write) {
  const { list, seconds } = beatPlan,
    used = new Set(list.map((x) => x.from)),
    keys = Object.keys(beatLabels),
    engine = $('#beatEngine').value,
    plan = ideaWriter(),
    effort = engine === plan.writer ? plan.effort : 'medium';
  const { title, anchor, logline, opening, cast, place, light } = script;
  const context = {
    ...{ seconds, title, anchor, logline, opening, cast, place, light },
    cues: beatCues({ beats: list, lens: list.map((x) => x.sec) }, seconds),
    beats: list.map((x) =>
      x.from == null
        ? { isNew: true, seconds: x.sec, ...(x.note.trim() && { note: x.note.trim() }) }
        : { ...script.beats[x.from], seconds: x.sec },
    ),
    locks: list.map((x) => !!x.locked),
    removed: script.beats.filter((_, i) => !used.has(i)).map((b) => b.title + ' · ' + b.action[0]),
  };
  const response = await rewriteHook(
    { engine, effort, brief: beatBrief(write), scope: write, keys, titles: true, context },
    'Hook ' + num(state.h),
    beatRun.signal,
  );
  const data = await response.json();
  if (!response.ok || !data.beats) throw Error(data.error);
  const beats = write.map((i) => {
    const b = data.beats[i],
      clean = (t) => t.replace(/[\r\n]+/g, ' ').trim();
    if (!b?.title?.trim() || keys.some((k) => b[k]?.length !== 2 || b[k].some((t) => !t?.trim())))
      throw Error('format');
    return [i, { title: clean(b.title), ...Object.fromEntries(keys.map((k) => [k, b[k].map(clean)])) }];
  });
  return { beats: new Map(beats), writer: engine, effort };
}
function beatBusy(on, write) {
  const box = $('.beatDialog');
  if (!box) return;
  box.classList.toggle('writing', on);
  box.querySelectorAll('input, select, button').forEach((el) => (el.disabled = on));
  $('.beatFoot').innerHTML = on
    ? '<div class="beatWorking" role="status"><span class="taskSpin"></span><span>' +
      esc($('#beatEngine').value) +
      ' đang viết ' +
      write.length +
      ' beat</span>' +
      taskClock(Date.now()) +
      '</div>' +
      btn('Dừng', 'beatStop', 'square', 'stopRun')
    : btn('Hủy', 'close') + btn('Áp dụng', 'beatApply', 'check', 'primary');
  if (!on) drawPlan();
  refresh();
}
async function applyBeats() {
  const p = beatPlan;
  if (beatRun) return;
  if (p.target) {
    state.film.target = { seconds: p.seconds, beats: p.list.length };
    dialog.close();
    render(false);
    return toast('Kịch bản mới sẽ dài ' + p.seconds + ' giây, ' + p.list.length + ' beat');
  }
  const script = sel('script'),
    write = beatsToWrite(),
    others = beatScope().filter((h) => h !== state.h),
    hook = state.h,
    film = state.film;
  let result = null;
  if (write.length) {
    const run = (beatRun = new AbortController());
    beatBusy(true, write);
    try {
      result = await writeBeats(script, write);
    } catch (e) {
      if (dialog.open && beatPlan === p && $('.beatDialog')) {
        beatRun = null;
        beatBusy(false);
        $('#beatNote').textContent = run.signal.aborted
          ? 'Đã dừng. Kế hoạch beat vẫn còn đây.'
          : rewriteError(e.message);
        $('#beatNote').classList.add('gold');
      }
      return;
    } finally {
      if (beatRun === run) beatRun = null;
    }
    // The dialog was closed, or another hook was opened, while the AI was writing.
    if (beatPlan !== p || !$('.beatDialog') || state.film !== film || state.h !== hook) return;
  }
  const list = p.list.map((x, i) => ({ ...x, written: result?.beats.get(i) })),
    stamp = p.seconds + ' giây · ' + list.length + ' beat',
    video = set('video').pos;
  const next = arrangeScript(script, p.seconds, list, result && { writer: result.writer, effort: result.effort });
  saveScriptTiming(next, script, stamp);
  for (const h of others)
    within(h, () => {
      const old = sel('script');
      if (lengthOf(old) === p.seconds) return;
      const copy = { ...structuredClone(old), seconds: p.seconds };
      if (old.lens) copy.lens = fitBeats(old.lens, p.seconds) || old.lens;
      saveScriptTiming(copy, old, 'Thời lượng · ' + p.seconds + ' giây');
    });
  state.focusShot = Math.max(0, write.length === 1 ? write[0] : list.findIndex((x) => x.from == null));
  dialog.close();
  render();
  toast(
    'Đã lưu V' + next.n + ' · ' + stamp + (others.length ? ' · ' + (others.length + 1) + ' hook' : ''),
    'Hoàn tác',
    () => {
      if (state.film !== film || state.h !== hook) return;
      set('script').pos = script.n - 1;
      set('video').pos = video;
      render();
    },
  );
}
function beatAction(a, s, extra) {
  const p = beatPlan,
    i = +s;
  if (a === 'length') openBeats(false);
  else if (a === 'targetLength') openBeats(true);
  else if (a === 'beatNew') {
    openBeats(false);
    beatAction('beatInsert', state.focusShot);
  } else if (!a.startsWith('beat') || a === 'beat') return false;
  else if (a === 'beatStop') beatRun?.abort();
  else if (beatRun) return true;
  else if (a === 'beatTotal') setPlanTotal(p.seconds + i);
  else if (a === 'beatSet') setPlanTotal(i);
  else if (a === 'beatPlan') {
    p.auto = i === idealBeats(p.seconds);
    evenBeats(i);
    sharePlan();
  } else if (a === 'beatSec') {
    const x = p.list[i],
      total = p.seconds + +extra;
    if (x.sec + +extra >= 1 && total >= 4 && total <= maxSeconds) {
      x.sec += +extra;
      p.seconds = total;
      p.auto = false;
      drawPlan();
      $('[data-act="beatSec:' + s + ':' + extra + '"]')?.focus({ preventScroll: true });
    }
  } else if (a === 'beatInsert') {
    if (p.list.length >= maxBeats) return (toast('Tối đa ' + maxBeats + ' beat trong một hook.'), true);
    p.auto = false;
    // A new beat brings its own time, so the ones around it keep theirs.
    const sec = Math.min(3, maxSeconds - p.seconds);
    if (sec >= 1) p.seconds += sec;
    p.list.splice(i + 1, 0, newBeat(Math.max(1, sec)));
    sharePlan();
    $('[data-beatnote="' + (i + 1) + '"]')?.focus();
  } else if (a === 'beatRemove') {
    p.auto = false;
    p.list[i ? i - 1 : 1].sec += p.list[i].sec;
    p.list.splice(i, 1);
    drawPlan();
  } else if (a === 'beatMode') {
    p.mode = s;
    drawModes();
  } else if (a === 'beatApply') applyBeats();
  else return false;
  return true;
}
