'use strict';
function showActivity(text) {
  // Announce only real changes. The visible status lives in the task pill.
  const bar = $('#flowActivity');
  if (bar.textContent !== text) bar.textContent = text;
  paintTasks();
}
function flowHeader() {
  const header = $('header'),
    old = header.querySelector('nav');
  if (!old) {
    header.innerHTML =
      '<a href="/#/hooks" class="logo" title="Về DramaCut Studio"><img src="media/mark.svg" alt="">DramaCut</a><nav aria-label="Quy trình làm hook">' +
      steps
        .map(
          (s, i) =>
            (i ? '<i aria-hidden="true"></i>' : '') +
            '<button data-act="go:' +
            i +
            '"><span>' +
            ico(icons[i]) +
            '</span>' +
            '<em>' +
            s +
            '</em></button>',
        )
        .join('') +
      '</nav>' +
      miniMeters();
  }
  const nav = header.querySelector('nav'),
    jobs = state.jobs.filter(busy),
    running = jobs.length;
  const shots = Array.from(shotRuns.values()).filter(r=>r.film===state.film);
  const writing = ideaRuns.has(state.film) || shots.length;
  const progress = scanBusy ? 0 : analyzing ? 1 : running ? (jobs.every((j) => j.single) ? (jobs[0].k === 'video' ? 4 : 3) : 5) : writing ? 2 : -1;
  const current = analyzing ? 1 : step;
  nav.querySelectorAll('button').forEach((b, i) => {
    b.classList.toggle('on', current === i);
    b.classList.toggle('past', i < current);
    b.classList.toggle('doing', i === progress);
    b.setAttribute('aria-current', current === i ? 'step' : 'false');
    if (i) b.previousElementSibling.classList.toggle('past', i <= current);
  });
  paintSteps(nav, current, progress);
  const activity = [
    scanBusy ? 'Đang đọc tệp · ' + scanN + ' / ' + films.length : analyzing ? 'Đang phân tích phim' : '',
    running ? running + ' tác vụ trong hàng đợi' : '',
    ideaRuns.has(state.film) ? 'Đang viết ý tưởng' : '',
    shots.length ? 'Đang viết kịch bản · ' + shots.length + ' ý tưởng' : '',
  ].filter(Boolean).join('   •   ');
  header.classList.toggle('working', !!activity);
  showActivity(activity);
  const active = nav.querySelector('.on');
  if (active && nav.scrollWidth > nav.clientWidth)
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
}
function flowAction(a, k) {
  switch (a) {
    case 'editFilm':
      state.film.showPitches = false;
      state.h = +k;
      state.focusShot = 0;
      go(2);
      break;
    case 'chooseFilm':
      $('#filmFolder').click();
      break;
    case 'chooseSubs':
      $('#subsFolder').click();
      break;
    case 'openScript':
      $('#scriptFile').click();
      break;
    case 'saveScript':
      exportScript();
      break;
    case 'savePartial':
      savePartial();
      break;
    case 'showSkills': {
      const t = $('#analysisNote');
      t.focus();
      if (!partialSkill(t))
        t.setRangeText((/\S$/.test(t.value) ? ' ' : '') + '$', t.value.length, t.value.length, 'end');
      t.dispatchEvent(new Event('input', { bubbles: true }));
      break;
    }
    case 'skill':
      insertSkill(k);
      break;
    case 'scanAgain':
      scanFolder(filesOnDisk, libraryInfo);
      break;
    case 'inspectFilm':
      showManifest();
      break;
    case 'pastFilms':
      showProjects();
      break;
    case 'pastFilm': {
      const film = state.projects?.[k];
      if (film && !analyzing && !scanBusy && !state.jobs.some(busy)) {
        dialog.close();
        if (film !== result) {
          filesOnDisk = [];
          films = [];
          subtitles = [];
          libraryInfo = null;
          result = null;
        }
        analysisFailure = sourceError = '';
        switchFilm(film);
        if (film !== result) restoreMovies();
      }
      break;
    }

    case 'stopAnalysis':
      stopAnalysis();
      break;
    case 'analyzeFilm':
      reviewAnalysis();
      break;
    case 'runFilm':
      runAnalysis();
      break;
    case 'playFilm':
      playLocal(+k);
      break;
    case 'report':
      exportReport();
      break;
    case 'toggleLive':
      activateResult();
      break;
    default:
      return false;
  }
  return true;
}
