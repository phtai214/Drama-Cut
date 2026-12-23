'use strict';
const visibleIds = () => state.film?.hooks.map((_, i) => i) || [];
const themes = ['Hôn', 'Cảnh nóng', 'Sensational', 'Combat'];
let ready = false,
  saving = 0;
function profile(id) {
  if (id.startsWith('seedance_2_5')) return 'Seedance 2.5';
  if (id.startsWith('seedance_2_0')) return 'Seedance 2.0';
  if (id === 'magi_2') return 'MAGI-2';
  if (id.startsWith('happy_wan')) return 'HappyWan';
  return asName(lookupModel(id, 'video'));
}
function save() {
  if (!ready) return;
  if (state.film && step > 0) state.film.resume = { step, h: state.h, a: state.a, shot: state.focusShot };
  const ticket = ++saving;
  const hasChanges = step !== 5 && draft && dirty();
  const snapshot = structuredClone(state);
  if (hasChanges) snapshot.sets[setKey(activeKey())].pending = structuredClone(draft);
  $('#saveState').textContent = 'Đang lưu…';
  return imgDB(key, snapshot)
    .then(() => {
      if (ticket === saving) $('#saveState').textContent = 'Đã lưu trên trình duyệt này';
    })
    .catch(() => {
      $('#saveState').textContent = 'Lỗi lưu · Kiểm tra dung lượng';
      toast('Không lưu được lịch sử trên máy.');
    });
}
let editing;
document.addEventListener('input', (event) => {
  if (!event.target.closest('main')) return;
  clearTimeout(editing);
  editing = setTimeout(save, 300);
});
window.addEventListener('pagehide', () => {
  if (ready) save();
});
function saveUrl(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name + (url.startsWith('/api/') ? '.' + url.split('.').pop() : '');
  a.click();
}
function resultPreview(v) {
  if (v.outputUrl) return '<video controls playsinline preload="metadata" src="' + esc(v.outputUrl) + '"></video>';
  if (v.imageAsset) return imageTag(v.imageAsset);
  return '<small>Chưa có kết quả</small>';
}
function realMedia() {
  const v = draft,
    k = activeKey(),
    video = step === 4,
    output = video ? v.outputUrl : v.imageAsset;
  const tabs = video
    ? ''
    : '<div class="assets">' +
      items()
        .map((n, i) => {
          const asset = sel('im' + i).imageAsset;
          return (
            '<button class="asset ' +
            (i === state.a ? 'active' : '') +
            '" data-act="asset:' +
            i +
            '">' +
            (asset ? imageTag(asset) : '') +
            '<div><small>' +
            ['Nhân vật 1', 'Nhân vật 2', 'Không gian', 'Tùy chọn'][i] +
            '</small><b>' +
            esc(n) +
            '</b></div></button>'
          );
        })
        .join('') +
      '</div>';
  const screen = video
    ? '<div class="view emptyVideo">' + (output ? '' : guidePanel(v)) + '</div>'
    : output
      ? '<div class="view ownPhoto">' +
        imageTag(output) +
        '<div class="viewtop">' +
        tag('V' + v.n + ' · ' + outputKind(v), 'check', 'green') +
        '</div></div>'
      : '<div class="view sourceView"></div>';
  return (
    '<div class="layout">' +
    controls() +
    '<section class="stage">' +
    tabs +
    screen +
    '<div class="bar meta"><div class="grow"><h2>' +
    esc(video ? sel('script').title : items()[state.a]) +
    '</h2><small>' +
    esc(stamp(v, k)) +
    '</small></div><div class="row">' +
    (video && output ? btn('Kiểm tra', 'qa', 'list-checks') : '') +
    (set().items.length > 1 ? btn('Đối chiếu', 'compare', 'columns-2') : '') +
    (output ? btn(video ? 'Tải video' : 'Tải ảnh', 'download', 'download') : btn('Tải prompt', 'json', 'download')) +
    (video ? '' : btn('Dùng bộ ảnh', 'toVideo', 'arrow-right', 'primary')) +
    '</div></div></section></div>'
  );
}
async function studioLibrary() {
  modal('Thư viện DramaCut', '<div class="stack" id="movieLibrary">Đang đọc thư viện…</div>');
  const list = $('#movieLibrary');
  try {
    const { series } = await (await fetch('/api/series')).json();
    list.innerHTML =
      series
        .filter((f) => f.id && !f.missing)
        .map(
          (f) =>
            '<button class="libraryChoice" data-act="libraryFilm:' +
            esc(encodeURIComponent(f.id)) +
            '">' +
            ico('film') +
            '<b class="grow">' +
            esc(f.title) +
            '</b><small>' +
            f.episodes +
            ' tập</small>' +
            ico('chevron-right') +
            '</button>',
        )
        .join('') || '<p>Chưa có phim khả dụng. Anh có thể chọn thư mục từ máy.</p>';
    refresh();
  } catch {
    list.textContent = 'Không đọc được thư viện Studio.';
  }
}
async function loadLibrary(id) {
  const list = $('#movieLibrary');
  try {
    const data = await readLocal('/library/' + id);
    if (!data.files?.length || !list?.isConnected || !dialog.open) throw Error();
    await scanFolder(data.files, data);
  } catch {
    if (list) list.textContent = 'Không mở được phim này. Kiểm tra lại thư viện.';
  }
}
async function restoreMovies() {
  const project = state.film;
  if (!project?.libraryId) return;
  try {
    const data = await readLocal('/library/' + encodeURIComponent(project.libraryId));
    if (project === state.film && !filesOnDisk.length)
      mediaBank.set(
        project.id,
        data.files.filter((x) => x.url),
      );
  } catch {
    toast('Không mở lại được nguồn. Chọn video khi trích khung.');
  }
}
function liveAction(a, s) {
  switch (a) {
    case 'library':
      studioLibrary();
      break;
    case 'libraryFilm':
      loadLibrary(s);
      break;
    case 'resume':
      go(1);
      break;
    case 'newIdeas':
      newIdeas();
      break;
    case 'sendIdeas':
      sendIdeas();
      break;
    case 'retryStatus': {
      const j = state.jobs[+s];
      if (j?.id && j.status === 'failed') {
        j.errors = 0;
        j.status = 'wait';
        for (const k of ['reason', 'code', 'detail', 'raw', 'dismissed']) delete j[k];
        jobUpdate(j);
        dialog.close();
        follow(j);
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
async function boot() {
  try {
    const [stored, models] = await Promise.all([imgDB(key), readLocal('/catalog')]);
    if (!models?.image?.length || !models.video?.length) throw Error();
    catalog = models;
    if (stored) Object.assign(state, stored);
    const savedModels = new Map();
    for (const set of Object.values(state.sets)) {
      const v = set.pending || set.items[set.pos];
      const type = v?.duration != null ? 'video' : 'image';
      const m = v?.id && catalog[type].find((m) => m.id === v.id);
      if (m?.unknown) savedModels.set(m, type);
    }
    await Promise.allSettled(
      [...savedModels].map(async ([m, type]) => Object.assign(m, await readLocal('/catalog/' + type + '/' + m.id))),
    );
    state.priority ??= 'all';
    if (!state.film) step = 0;
    markInterrupted();
    ready = true;
    for (const j of state.jobs.filter(busy)) {
      if (j.id) continue;
      j.status = 'stopped';
      delete j.held;
      j.code = 'unknown';
      j.reason = failKinds.unknown.title;
    }
    render();
    restoreMovies();
    for (const j of state.jobs.filter(busy)) follow(j);
    explainOldFailures();
    readUsage();
  } catch (err) {
    console.error(err);
    $('main').innerHTML =
      '<section class="front"><h1>Không mở được Hook AI</h1><p>Kiểm tra máy chủ Studio và quyền lưu dữ liệu của trình duyệt.</p><a href="/hook-ai/">Thử lại</a></section>';
  }
}
boot();
