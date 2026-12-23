'use strict';
// The dialog that sets a hook's length and beats, and lets the AI fit the script to them.
let beatPlan = null,
  beatRun = null;
const beatTarget = (film) => film.target || { seconds: 12, beats: 4 };
function openBeats(target) {
  if (!target) keep();
  const goal = target && beatTarget(state.film),
    lens = target ? fitBeats(Array(goal.beats).fill(1), goal.seconds) : beatLens(draft);
  beatPlan = {
    target,
    seconds: target ? goal.seconds : lengthOf(draft),
    auto: true,
    mode: null,
    list: target
      ? lens.map(newBeat)
      : draft.beats.map((b, i) => ({
          from: i,
          sec: lens[i],
          title: shotName(b.title),
          locked: !!draft.locks[i],
          note: '',
        })),
  };
  beatPlan.before = { seconds: beatPlan.seconds, count: beatPlan.list.length };
  const writer = ideaWriter();
  modal(
    target ? 'Độ dài kịch bản mới' : 'Thời lượng & beat · Hook ' + num(state.h),
    '<div class="beatDialog"><div class="beatTop"><div class="durationValue">' +
      btn('', 'beatTotal:-1', 'minus', 'sq', 'Bớt một giây') +
      '<input type="number" id="durationNum" min="4" max="60" step="1" aria-label="Tổng số giây"><span>giây</span>' +
      btn('', 'beatTotal:1', 'plus', 'sq', 'Thêm một giây') +
      '</div><div class="presets">' +
      [6, 9, 12, 15, 20, 30].map((x) => btn(x + 's', 'beatSet:' + x)).join('') +
      '</div></div><div id="beatPlans"></div><div id="beatBar"></div>' +
      (target
        ? ''
        : '<ol id="beatRows"></ol><section class="beatWrite"><h3>Nội dung sau khi đổi</h3><div id="beatModes" role="radiogroup" aria-label="Nội dung sau khi đổi"></div><label class="row" id="beatWriter">Viết bằng<select id="beatEngine">' +
          Object.values(writers)
            .flat()
            .map((x) => '<option' + (x === writer.writer ? ' selected' : '') + '>' + x + '</option>')
            .join('') +
          '</select></label></section>' +
          (visibleIds().length > 1
            ? '<label class="field beatScope">Đổi số giây cho<select id="durationScope"><option value="one">Chỉ hook này</option>' +
              (state.group.length > 1
                ? '<option value="group">Nhóm đang chọn · ' + state.group.length + ' hook</option>'
                : '') +
              '<option value="all">Tất cả · ' +
              visibleIds().length +
              ' hook</option></select></label>'
            : '')) +
      '<small id="beatNote" role="status"></small><div class="bar beatFoot">' +
      btn('Hủy', 'close') +
      btn('Áp dụng', 'beatApply', 'check', 'primary') +
      '</div></div>',
  );
  dialog.classList.add('beatPlanner');
  $('#durationNum').onchange = (e) => setPlanTotal(Math.round(+e.target.value) || beatPlan.seconds);
  if ($('#durationScope')) $('#durationScope').onchange = drawBeatNote;
  abortOnClose($('.beatDialog'), () => beatRun?.abort());
  drawPlan();
}
// A new beat count shares the time evenly. An unchanged count keeps the cuts the user set.
function evenBeats(count) {
  const p = beatPlan;
  if (count === p.list.length) return;
  p.list = resizeBeats(p.list, count);
  for (const x of p.list) x.sec = 1;
}
function setPlanTotal(total) {
  const p = beatPlan;
  p.seconds = Math.max(4, Math.min(maxSeconds, total));
  if (p.auto) evenBeats(idealBeats(p.seconds));
  while (p.list.length > p.seconds) {
    const less = resizeBeats(p.list, p.list.length - 1);
    if (less.length === p.list.length) break;
    p.list = less;
  }
  sharePlan();
}
// Keeps the total and shares it again in the current proportions.
function sharePlan() {
  const lens = fitBeats(
    beatPlan.list.map((x) => x.sec),
    beatPlan.seconds,
  );
  if (lens) beatPlan.list.forEach((x, i) => (x.sec = lens[i]));
  drawPlan();
}
function planChange() {
  const { list, before, seconds } = beatPlan,
    kept = list.filter((x) => x.from != null).length;
  return {
    fresh: list.length - kept,
    removed: beatPlan.target ? 0 : before.count - kept,
    time: seconds !== before.seconds,
  };
}
// Moving a cut by hand keeps the words. A new length or a removed beat asks the AI to fit them.
function planMode() {
  const { fresh, removed, time } = planChange(),
    mode = beatPlan.mode;
  if (mode && (mode !== 'new' || fresh)) return mode;
  return time || removed ? 'all' : fresh ? 'new' : 'none';
}
const beatsToWrite = () =>
  beatPlan.list
    .map((x, i) => i)
    .filter((i) => {
      const x = beatPlan.list[i],
        mode = planMode();
      return !x.locked && (mode === 'all' || (mode === 'new' && x.from == null));
    });
function planChips() {
  const p = beatPlan,
    best = idealBeats(p.seconds);
  const offers = [
    [idealBeats(p.seconds, 4.5), 'Chậm'],
    [best, 'Vừa'],
    [idealBeats(p.seconds, 2), 'Nhanh'],
  ].filter(([n], i, all) => n <= p.seconds && all.findIndex(([x]) => x === n) === i);
  return (
    '<div class="beatOffers" role="group" aria-label="Gợi ý số beat">' +
    offers
      .map(
        ([n, name]) =>
          '<button data-act="beatPlan:' +
          n +
          '" aria-pressed="' +
          (n === p.list.length) +
          '"><b>' +
          n +
          ' beat</b><small>' +
          name +
          ' · ~' +
          money(+(p.seconds / n).toFixed(1)) +
          's mỗi beat</small>' +
          (n === best ? '<em>Gợi ý</em>' : '') +
          '</button>',
      )
      .join('') +
    '</div><label class="beatAuto"><input type="checkbox" id="beatAuto"' +
    (p.auto ? ' checked' : '') +
    '>Tự chỉnh số beat khi đổi giây</label>'
  );
}
function drawPlan() {
  const p = beatPlan;
  $('#durationNum').value = p.seconds;
  document
    .querySelectorAll('.beatDialog .presets button')
    .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.act.split(':')[1] === p.seconds));
  $('#beatPlans').innerHTML = planChips();
  $('#beatAuto').onchange = (e) => (p.auto = e.target.checked);
  drawBeatBar();
  if (!p.target) {
    $('#beatRows').innerHTML = p.list.map(beatRow).join('');
    document
      .querySelectorAll('[data-beatnote]')
      .forEach((el) => (el.oninput = () => (p.list[+el.dataset.beatnote].note = el.value)));
  }
  drawModes();
  refresh();
}
function planCue(i) {
  const start = sumList(beatPlan.list.slice(0, i).map((x) => x.sec));
  return money(start) + '–' + money(start + beatPlan.list[i].sec) + 's';
}
function beatRow(x, i) {
  const { list } = beatPlan;
  return (
    '<li class="' +
    (x.from == null ? 'fresh' : '') +
    '"><span class="shotNum">' +
    num(i) +
    '</span><div>' +
    (x.from == null
      ? '<input data-beatnote="' +
        i +
        '" value="' +
        esc(x.note) +
        '" maxlength="300" placeholder="Beat mới. Muốn có gì ở đây? (không bắt buộc)" aria-label="Ý cho beat ' +
        (i + 1) +
        '">'
      : '<b>' + (x.locked ? ico('lock') : '') + esc(x.title) + '</b>') +
    '</div><time>' +
    planCue(i) +
    '</time><div class="beatSec">' +
    btn('', 'beatSec:' + i + ':-1', 'minus', 'sq', 'Bớt giây của beat ' + (i + 1)) +
    '<b>' +
    money(x.sec) +
    's</b>' +
    btn('', 'beatSec:' + i + ':1', 'plus', 'sq', 'Thêm giây cho beat ' + (i + 1)) +
    '</div><div class="beatTools">' +
    btn('', 'beatInsert:' + i, 'list-plus', 'sq ghost', 'Thêm beat sau beat ' + (i + 1)) +
    (x.locked || list.length < 3 ? '' : btn('', 'beatRemove:' + i, 'trash-2', 'sq ghost', 'Xóa beat ' + (i + 1))) +
    '</div></li>'
  );
}
function drawBeatBar() {
  const { list } = beatPlan;
  $('#beatBar').innerHTML = list
    .map(
      (x, i) =>
        '<div class="beatPart' +
        (x.from == null && !beatPlan.target ? ' fresh' : '') +
        '" style="flex:' +
        x.sec +
        '"><b>' +
        (i + 1) +
        '</b><small>' +
        money(x.sec) +
        's</small>' +
        (i < list.length - 1
          ? '<span class="beatCut" role="slider" tabindex="0" data-cut="' +
            i +
            '" aria-label="Điểm cắt giữa beat ' +
            (i + 1) +
            ' và ' +
            (i + 2) +
            '" aria-valuemin="1" aria-valuemax="' +
            (x.sec + list[i + 1].sec - 1) +
            '" aria-valuenow="' +
            x.sec +
            '"></span>'
          : '') +
        '</div>',
    )
    .join('');
}
function moveCut(i, sec) {
  const a = beatPlan.list[i],
    b = beatPlan.list[i + 1],
    both = a.sec + b.sec;
  const next = Math.max(1, Math.min(both - 1, Math.round(sec * 2) / 2));
  if (next === a.sec) return;
  a.sec = next;
  b.sec = both - next;
  drawPlan();
  $('[data-cut="' + i + '"]').focus({ preventScroll: true });
}
document.addEventListener('pointerdown', (e) => {
  const cut = e.target.closest?.('[data-cut]');
  if (!cut || beatRun) return;
  e.preventDefault();
  const i = +cut.dataset.cut,
    from = beatPlan.list[i].sec,
    scale = beatPlan.seconds / $('#beatBar').clientWidth;
  const move = (m) => moveCut(i, from + (m.clientX - e.clientX) * scale);
  const stop = () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', stop);
    removeEventListener('pointercancel', stop);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', stop);
  addEventListener('pointercancel', stop);
});
document.addEventListener('keydown', (e) => {
  const cut = e.target.closest?.('[data-cut]'),
    by = { ArrowLeft: -0.5, ArrowRight: 0.5 }[e.key];
  if (!cut || !by || beatRun) return;
  e.preventDefault();
  moveCut(+cut.dataset.cut, beatPlan.list[+cut.dataset.cut].sec + by);
});
