'use strict';
// What a multi-hook card shows while its image or video is being made. Higgsfield reports no percentage,
// so the card shows the real stage and the time spent instead of a made-up number.
const runSteps = ['Gửi ref', 'Xếp hàng', 'Đang tạo'];
function runState(j) {
  if (queued.has(j)) return { at: -1, title: 'Chờ đến lượt' };
  if (j.errors) return { at: 1, title: 'Đang kết nối lại' };
  if (!j.id) return { at: 0, title: 'Đang gửi ref' };
  if (j.status === 'wait') return { at: 1, title: 'Đang xếp hàng' };
  return { at: 2, title: j.k === 'video' ? 'Đang tạo video' : 'Đang tạo ảnh' };
}
// Only a finished run with the same model and length tells how long this one may take.
function lastTook(j) {
  const model = jobModel(j);
  return state.jobs.findLast(
    (x) => x.took && x.len === j.snapshot?.duration && (x.k === 'video') === (j.k === 'video') && jobModel(x) === model,
  )?.took;
}
function noteTook(j, gap) {
  // A long gap means the page was closed or asleep, so the finishing time is unknown.
  if (gap > 90000) return;
  j.took = Date.now() - j.since;
  j.len = j.snapshot?.duration;
}
function runView(j) {
  const { at, title } = runState(j),
    took = lastTook(j);
  return (
    '<div class="cardRun" role="status"><div class="renderOrbit">' +
    ico(j.k === 'video' ? 'clapperboard' : 'image') +
    '</div><b>' +
    title +
    '</b><span class="runTime">' +
    taskClock(j.since) +
    (took ? '<small>Lần trước mất ' + taskTime(Date.now() - took) + '</small>' : '') +
    '</span><ol class="runSteps" aria-hidden="true">' +
    runSteps
      .map((name, i) => '<li class="' + (i < at ? 'past' : i === at ? 'now' : '') + '">' + name + '</li>')
      .join('') +
    '</ol></div>'
  );
}
const runTag = (j) =>
  '<span class="tag runTag">' +
  (queued.has(j) ? ico('clock') : '<span class="taskSpin"></span>') +
  (queued.has(j) ? 'Chờ lượt' : 'Đang gen') +
  '</span>';
// Polling answers every few seconds. The card is drawn again only when its stage really changes.
const runKey = (j) => (j && busy(j) ? runState(j).title : '');
function paintTabRuns() {
  document.querySelectorAll('.batch .tabs [data-act^="tab:"]').forEach((b, i) => {
    const k = ['video', 'im0', 'im1', 'im2', 'im3'][i],
      n = visibleIds().filter((h) => busy(jobFor(h, k) || {})).length;
    b.querySelector('.tabRun')?.remove();
    if (n)
      b.insertAdjacentHTML(
        'beforeend',
        '<span class="tabRun" aria-label="' + n + ' hook đang gen"><span class="taskSpin"></span>' + n + '</span>',
      );
  });
}
