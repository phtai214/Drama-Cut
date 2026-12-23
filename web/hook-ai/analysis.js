'use strict';
// Film analysis is read block by block: one line each at first, the whole text on demand.
const foldDefaults = { story: true, episodes: true };
const foldState = (id) => state.film.folds?.[id] ?? !!foldDefaults[id];
const foldOf = (id) => $('[data-act="fold:' + id + '"]');
const foldId = (id) => 'fold-' + id.replace('.', '-');
function setFold(id, open) {
  (state.film.folds ??= {})[id] = open;
  const head = foldOf(id);
  head?.setAttribute('aria-expanded', open);
  const body = document.getElementById(foldId(id));
  if (body) body.hidden = !open;
}
function foldHead(id, label, icon, note) {
  return (
    '<button class="foldToggle" data-act="fold:' +
    id +
    '" aria-expanded="' +
    foldState(id) +
    '" aria-controls="' +
    foldId(id) +
    '">' +
    ico(icon) +
    '<h2>' +
    label +
    '</h2><small>' +
    esc(note) +
    '</small><i data-lucide="chevron-down" class="foldArrow"></i></button>'
  );
}
function episodeRange(text) {
  const all = [...text.matchAll(/\bEP\s?0*(\d+)(?:\s?[-–]\s?(?:EP)?0*(\d+))?/gi)].flatMap((m) =>
    m.slice(1).filter(Boolean).map(Number),
  );
  if (!all.length) return '';
  const a = Math.min(...all),
    b = Math.max(...all);
  return a === b ? 'EP' + a : 'EP' + a + '–' + b;
}
function foldLines(field) {
  return sourceLines(draft[field])
    .map((text, i) => {
      const id = field + '.' + i,
        place = '<small>' + (episodeRange(text) || 'Đoạn ' + (i + 1)) + '</small>';
      // A line that already fits has nothing to unfold.
      if (text.length <= 95) return '<div class="foldLine still">' + place + '<span>' + highlightSource(text) + '</span></div>';
      return (
        '<button class="foldLine" data-act="fold:' +
        id +
        '" aria-expanded="' +
        foldState(id) +
        '">' +
        place +
        '<span><span class="lead">' +
        esc(shortText(text.replaceAll('`', ''), 120)) +
        '</span><span class="full">' +
        highlightSource(text) +
        '</span></span><i data-lucide="chevron-down" class="foldArrow"></i></button>'
      );
    })
    .join('');
}
function summaryBlock(field, label, icon) {
  return (
    '<section class="fold"><div class="foldHead">' +
    foldHead(field, label, icon, sourceLines(draft[field]).length + ' đoạn') +
    btn('Sửa', 'editAnalysis:' + field, 'pencil', 'mini editAction', 'Sửa ' + label.toLowerCase()) +
    '</div><div class="foldBody" id="' +
    foldId(field) +
    '"' +
    (foldState(field) ? '' : ' hidden') +
    '>' +
    foldLines(field) +
    '</div></section>'
  );
}
function episodeLabel(name) {
  const plain = name
    .split('/')
    .pop()
    .replace(/\.[^.]+$/, '');
  const n = plain.match(/(?:EP|E|Tập)[\s._-]*0*(\d+)/i)?.[1] || plain.match(/^0*(\d+)$/)?.[1];
  return n ? 'EP' + n : plain;
}
function episodesBlock(names) {
  return (
    '<section class="readCard episodes"><div class="foldHead">' +
    foldHead('episodes', 'Đối chiếu từng tập', 'film', names.length + ' video') +
    '</div><div class="foldBody" id="' +
    foldId('episodes') +
    '"' +
    (foldState('episodes') ? '' : ' hidden') +
    '>' +
    (names.length
      ? '<input id="episodeSearch" type="search" placeholder="Tìm tập, nhân vật, tình tiết…" aria-label="Tìm tập, nhân vật, tình tiết">' +
        '<div class="episodeNav">' +
        names
          .map(
            (n, i) =>
              '<button data-act="episode:' + i + '" aria-haspopup="dialog" title="' + esc(n) + '">' + esc(episodeLabel(n)) + '</button>',
          )
          .join('') +
        '</div><small id="episodeNote" role="status">Bấm một tập để xem chi tiết.</small>'
      : '<small>Kịch bản chưa có ghi chú từng tập.</small>') +
    '</div></section>'
  );
}
// Details open over the page, so the analysis stays where it was.
async function viewEpisode(i) {
  const film = state.film,
    names = episodesOf(film),
    name = names[i];
  if (!name) return;
  const rows = film.rows.filter((r) => r.name === name);
  const part = (title, html) => '<section><h3>' + title + '</h3>' + html + '</section>';
  document.querySelectorAll('.episodeNav button').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  modal(
    name,
    '<div class="episodeView"><div class="episodeFrames" hidden><figure class="episodeStill"><img alt=""></figure><div class="sampleStrip"></div></div>' +
      rows
        .map(
          (r) =>
            part('Diễn biến', '<p>' + highlightSource(r.story) + '</p>') +
            part('Nguồn đối chiếu', '<p>' + highlightSource(r.evidence) + '</p>') +
            part(
              'Giới hạn · ' + r.frames + ' ảnh',
              '<p>' + esc(r.limits) + '</p><small>' + esc(r.subtitles.join(', ')) + '</small>',
            ),
        )
        .join('') +
      '</div><div class="bar episodeFoot"><div class="row">' +
      (i ? btn('Tập trước', 'episode:' + (i - 1), 'chevron-left', 'mini') : '') +
      (i < names.length - 1 ? btn('Tập sau', 'episode:' + (i + 1), 'chevron-right', 'mini') : '') +
      '</div>' +
      btn('Dùng tập này làm ý tưởng', 'pitchFrom:' + i, 'sparkles', 'primary') +
      '</div>',
  );
  dialog.classList.add('episodeDialog');
  const strip = $('.episodeView .sampleStrip'),
    frames = await samplesFor(film, name);
  if (!strip.isConnected || !frames.length) return;
  strip.innerHTML = frames
    .map(
      (s, n) =>
        '<button data-act="episodeStill:' + n + '"><img src="' + esc(s.jpeg) + '" alt=""><span>' + esc(s.time) + '</span></button>',
    )
    .join('');
  strip.parentElement.hidden = false;
  showEpisodeStill(0);
}
function showEpisodeStill(i) {
  const thumbs = [...document.querySelectorAll('.episodeView .sampleStrip button')],
    image = $('.episodeStill img');
  if (!thumbs[i]) return;
  image.src = thumbs[i].querySelector('img').src;
  image.alt = 'Khung ' + thumbs[i].textContent;
  thumbs.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
}
function foldAll() {
  const blocks = [...document.querySelectorAll('.storyCard [data-act^="fold:"]')],
    open = blocks.some((b) => b.getAttribute('aria-expanded') !== 'true');
  for (const b of blocks) setFold(b.dataset.act.slice(5), open);
  paintFoldAll();
  save();
}
function paintFoldAll() {
  const b = $('[data-act=foldAll]');
  if (!b) return;
  const closed = $('.storyCard [data-act^="fold:"][aria-expanded=false]');
  b.innerHTML = ico(closed ? 'unfold-vertical' : 'fold-vertical') + (closed ? 'Mở tất cả' : 'Thu gọn tất cả');
  refresh();
}
function analysisAction(a, id) {
  if (step !== 1) return false;
  if (a === 'foldAll') foldAll();
  else if (a === 'fold') {
    setFold(id, foldOf(id).getAttribute('aria-expanded') !== 'true');
    paintFoldAll();
    save();
  } else return false;
  return true;
}
