'use strict';
// One place for everything running in the background. The pill sits in the breadcrumb row,
// whose height is already reserved, so starting or finishing a task never moves the page.
let shownTasks = [];
function runningTasks() {
  const tasks = [];
  for (const [pitch, run] of shotRuns)
    tasks.push({
      title: 'Viết kịch bản',
      name: pitch.title,
      film: run.film,
      detail: run.phase,
      start: run.start,
      open: run.film === state.film && (() => openPitch(pitch)),
      stop: () => stopRun(run),
      stopping: run.stopped,
    });
  for (const [film, run] of ideaRuns)
    tasks.push({
      title: 'Viết ' + run.count + ' ý tưởng',
      name: run.focus || 'Toàn phim',
      film,
      detail: run.stopped ? 'Đang dừng…' : run.writer,
      start: run.start,
      open: film === state.film && (() => showIdeaRun(run)),
      stop: () => stopRun(run),
      stopping: run.stopped,
    });
  for (const run of autoRuns.values())
    if (run.phase && run.film === state.film)
      tasks.push({
        title: 'Trích khung · Hook ' + num(run.h),
        name: run.scriptData.title,
        film: run.film,
        detail: autoPhase(run),
        start: run.start,
        open: () => reopenAuto(run),
        stop: () => {
          dropAuto(run.key);
          paintTasks();
          if (showing(run)) openAuto();
        },
      });
  for (const j of state.jobs.filter(busy))
    tasks.push({
      title: (j.k === 'video' ? 'Tạo video' : 'Tạo ảnh') + ' · Hook ' + num(j.h),
      name: state.film?.hooks[j.h]?.title || '',
      film: state.film,
      detail: statusMsg(j),
      start: j.since,
      open: () => openJob(j),
    });
  return tasks;
}
function taskTime(start) {
  const s = Math.max(0, Math.floor((Date.now() - (start || Date.now())) / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
const taskClock = (start) => '<time data-since="' + (start || Date.now()) + '">' + taskTime(start) + '</time>';
function taskPill() {
  shownTasks = runningTasks();
  if (!shownTasks.length) return '';
  const [first] = shownTasks;
  return (
    '<button class="mini taskPill" popovertarget="taskPanel" title="' +
    esc(
      shownTasks
        .map((t) => [t.title, t.name, t.film?.name && 'Phim ' + t.film.name].filter(Boolean).join(' · '))
        .join('\n'),
    ) +
    '"><span class="taskSpin"></span><b>' +
    esc(shownTasks.length > 1 ? shownTasks.length + ' tác vụ đang chạy' : first.title) +
    '</b>' +
    (shownTasks.length > 1 ? '' : '<span class="taskWhere">' + esc(first.name) + '</span>' + taskClock(first.start)) +
    ico('chevron-down') +
    '</button>'
  );
}
function paintTasks() {
  const slot = $('#taskSlot');
  if (slot) slot.innerHTML = taskPill();
  const panel = $('#taskPanel');
  panel.innerHTML =
    '<h3>Đang chạy</h3>' +
    shownTasks
      .map(
        (t, i) =>
          '<div class="taskRow"><button data-act="task:' +
          i +
          '" ' +
          (t.open ? '' : 'disabled') +
          '><span class="taskSpin"></span><span class="grow"><b>' +
          esc(t.title) +
          '</b><small class="taskName">' +
          esc(t.name) +
          '</small><small>' +
          esc([t.film?.name && 'Phim ' + t.film.name, t.detail].filter(Boolean).join(' · ')) +
          '</small></span>' +
          taskClock(t.start) +
          '</button>' +
          (t.stop
            ? '<button class="stopRun" data-act="stopTask:' +
              i +
              '" ' +
              (t.stopping ? 'disabled' : '') +
              '>' +
              ico('square') +
              'Dừng</button>'
            : '') +
          '</div>',
      )
      .join('');
  if (!shownTasks.length && panel.matches('[popover]') && panel.hidePopover) panel.hidePopover();
  refresh();
}
function leaveForTask() {
  if (step === 2 && activeKey() === 'script' && syncPending(draft)) {
    toast('Đang đồng bộ bản dịch. Chờ hoàn tất rồi chuyển.');
    return false;
  }
  if (dialog.open) dialog.close();
  // Save against the current hook before any index changes.
  if (step !== 5) keep();
  return true;
}
function showStep(n) {
  step = n;
  history.replaceState(null, '', '#' + route[n]);
  render();
  toTop();
}
function openPitch(pitch) {
  const index = state.film.pitches.indexOf(pitch);
  if (index < 0 || !leaveForTask()) return;
  state.film.pitchIndex = index;
  state.film.showPitches = true;
  showStep(2);
}
function openJob(j) {
  if (!state.film?.hooks[j.h] || !leaveForTask()) return;
  state.h = j.h;
  if (j.k !== 'video') state.a = +j.k[2];
  showStep(j.k === 'video' ? 4 : 3);
}
function taskAction(a, i) {
  if (a === 'stopTask') {
    shownTasks[+i]?.stop?.();
    return true;
  }
  if (a !== 'task') return false;
  $('#taskPanel').hidePopover?.();
  shownTasks[+i]?.open?.();
  return true;
}
$('#taskPanel').addEventListener('beforetoggle', (e) => {
  const pill = $('.taskPill');
  if (e.newState !== 'open' || !pill) return;
  const r = pill.getBoundingClientRect();
  e.target.style.top = r.bottom + 6 + 'px';
  // On narrow screens the pill wraps to the left, so keep the panel inside the page.
  const page = document.documentElement.clientWidth;
  e.target.style.right = Math.max(8, Math.min(page - r.right, page - 380)) + 'px';
});
setInterval(() => {
  for (const el of document.querySelectorAll('[data-since]')) el.textContent = taskTime(+el.dataset.since);
}, 1000);
