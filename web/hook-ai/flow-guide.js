'use strict';
// Which steps are finished, running or still closed, and what to finish before opening the next one.
function stepGate(to) {
  if (scanBusy && to > 0)
    return {
      need: 0,
      title: 'Đang đọc tệp phim',
      text: 'Đã đọc ' + scanN + ' / ' + films.length + ' video. Đợi đọc xong rồi phân tích.',
    };
  if (analyzing && to !== 1)
    return {
      need: 1,
      title: 'Đang phân tích phim',
      text: 'Đợi AI đọc xong phim, hoặc bấm Dừng phân tích để chỉnh lại.',
    };
  if (to > 0 && !state.film)
    return {
      need: 0,
      title: 'Cần xong bước 1 trước',
      text: films.length
        ? 'Đã có ' + films.length + ' video. Bấm Phân tích phim để mở các bước sau.'
        : 'Chọn thư mục phim hoặc mở một dự án có sẵn.',
    };
  if (to > 2 && !state.film.hooks.length)
    return {
      need: 2,
      title: 'Cần có kịch bản trước',
      text: state.film.pitches?.length
        ? 'Chọn một ý tưởng rồi bấm Viết kịch bản.'
        : 'Tạo ý tưởng, chọn một ý tưởng rồi viết kịch bản.',
    };
  return null;
}
function imagesReady() {
  try {
    return refHealth(state.h, 'video').state === 'ready';
  } catch {
    return false;
  }
}
function stepDone(i) {
  if (analyzing) return i === 0;
  if (!state.film) return false;
  if (i < 2) return true;
  if (!state.film.hooks.length) return false;
  return (
    i === 2 ||
    (i === 3 && imagesReady()) ||
    (i === 4 && !!state.sets[state.h + ':video']?.items?.some((v) => v.outputUrl))
  );
}
const stepWords = {
  run: 'Đang chạy',
  locked: 'Chưa mở',
  now: 'Đang mở',
  done: 'Xong',
  open: 'Chưa làm',
  fresh: 'Mở lại phim đang có',
};
// Only a tick marks a finished step. The words appear on hover and for screen readers.
function paintSteps(nav, current, progress) {
  // On Nguồn phim the next film is not chosen yet, so the bar starts over instead of showing the last film.
  const fresh = current === 0,
    done = steps.map((_, i) => !fresh && stepDone(i));
  let changed = false;
  nav.querySelectorAll('button').forEach((b, i) => {
    const mode =
      i === progress
        ? 'run'
        : i === current
          ? 'now'
          : done[i]
            ? 'done'
            : stepGate(i)
              ? 'locked'
              : fresh
                ? 'fresh'
                : 'open';
    b.classList.toggle('done', done[i]);
    if (b.dataset.mode === mode) return;
    b.dataset.mode = mode;
    b.dataset.tip = stepWords[mode];
    b.setAttribute('aria-label', steps[i] + ' · ' + stepWords[mode]);
    b.querySelector('span').innerHTML = ico(mode === 'done' ? 'check' : icons[i]);
    changed = true;
  });
  if (changed) refresh();
}
function closeFlowGuide() {
  $('#flowGuide')?.remove();
  $('header nav .needed')?.classList.remove('needed');
}
function showFlowGuide(to, gate) {
  closeFlowGuide();
  const target = document.querySelectorAll('header nav button')[to],
    box = document.createElement('div'),
    here = (analyzing ? 1 : step) === gate.need;
  if (!target) return;
  box.id = 'flowGuide';
  box.setAttribute('popover', 'manual');
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-labelledby', 'flowGuideTitle');
  box.innerHTML =
    '<p class="flowPath"><span>' +
    ico(icons[gate.need]) +
    steps[gate.need] +
    '</span>' +
    ico('arrow-right') +
    '<span class="closed">' +
    ico('lock') +
    steps[to] +
    '</span></p><h3 id="flowGuideTitle">' +
    esc(gate.title) +
    '</h3><p>' +
    esc(gate.text) +
    '</p><div class="row">' +
    btn(
      analyzing
        ? 'Xem tiến độ'
        : here
          ? 'Làm tiếp bước ' + (gate.need + 1)
          : 'Về bước ' + (gate.need + 1) + ' · ' + steps[gate.need],
      'guideBack:' + gate.need,
      here ? 'check' : 'arrow-left',
      'primary',
    ) +
    '</div>';
  document.body.append(box);
  box.showPopover?.();
  document.querySelectorAll('header nav button')[gate.need].classList.add('needed');
  refresh();
  const r = target.getBoundingClientRect(),
    page = document.documentElement.clientWidth,
    left = Math.max(10, Math.min(r.left + r.width / 2 - box.offsetWidth / 2, page - box.offsetWidth - 10));
  box.style.left = left + 'px';
  box.style.top = r.bottom + 12 + 'px';
  box.style.setProperty('--tip', Math.max(18, Math.min(r.left + r.width / 2 - left, box.offsetWidth - 18)) + 'px');
  box.querySelector('button').focus({ preventScroll: true });
}
const nextButtons = {
  0: '[data-act=analyzeFilm]:enabled, .chooseBtn',
  1: '[data-act=stopAnalysis]',
  2: '[data-act=expandPitch], [data-act=newIdeas]',
};
function flowGuideAction(a, s) {
  if (a === 'guideBack') {
    closeFlowGuide();
    if (!analyzing && step !== +s) go(+s);
    const next = [
      ...document.querySelectorAll('main ' + (nextButtons[s] || '.primary').replaceAll(', ', ', main ')),
    ].find((b) => b.offsetParent);
    if (next) {
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest' });
      next.classList.add('nudge');
      setTimeout(() => next.classList.remove('nudge'), 1800);
    }
  } else return false;
  return true;
}
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest?.('#flowGuide, header nav')) closeFlowGuide();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeFlowGuide();
});
addEventListener('resize', closeFlowGuide);
