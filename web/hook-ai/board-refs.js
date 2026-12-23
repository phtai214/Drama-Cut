'use strict';
// The workshop shows what each hook will send: its references, whether they are complete, and what is missing.
const boardCells = 4;
const optionalRole = 3;
// "0..2" are the two characters and the setting. The opening frame is optional, and a hook with its own
// photos or clips has already replaced the usual set.
function missingRoles(v, k) {
  if (k !== 'video' || framed(v) || activeClips(v).length || v.order.some((x) => !Number.isInteger(x))) return [];
  return [0, 1, 2].filter((a) => !v.excluded?.includes(a) && !(v.order.includes(a) && hasPhoto(tile(v, a))));
}
function refIssue(v, k) {
  const refs = mappedTiles(v).filter(hasPhoto);
  if (k === 'video' && !refs.length && !activeClips(v).length)
    return 'Chưa có ref. Thêm ảnh ở bước Hình ảnh hoặc Video.';
  if (refs.some((t) => t.file && !pendingImages.has(t.file))) return 'Không tìm thấy tệp ảnh ref. Thêm lại ảnh.';
  const limit = refLimit(lookupModel(v.id, kind(k)));
  if (!(k === 'video' && framed(v)) && refs.length > limit)
    return 'Model nhận tối đa ' + limit + ' ảnh, đang có ' + refs.length + '.';
  return inputIssue(v, k);
}
// Newer images exist, but this version was reopened from an older one and keeps the images it was made with.
function heldRefs(v, k) {
  return (
    k === 'video' &&
    !!v.fixedRefs &&
    !framed(v) &&
    hookSlots.some((a) => hasPhoto(imageRef(a)) && !v.excluded?.includes(a) && v.inputs[a] !== sel('im' + a).n)
  );
}
function refHealth(h, k) {
  return within(h, () => {
    const v = forHook(h, k),
      refs = mappedTiles(v).filter(hasPhoto),
      count = refs.length + (k === 'video' ? activeClips(v).length : 0),
      names = guideNames(sel('script'));
    if (refs.some((t) => t.file && !pendingImages.has(t.file) && !lostPhotos.has(t.file)))
      return { state: 'loading', label: 'Đang kiểm tra', cls: '', issue: '' };
    const issue = refIssue(v, k),
      missing = missingRoles(v, k).map((a) => names[a]);
    if (issue)
      return !count && (k === 'video' || k === 'im0' || k === 'im1')
        ? { state: 'empty', label: 'Chưa có ref', cls: '', issue }
        : { state: 'blocked', label: 'Cần sửa', cls: 'gold', issue };
    if (missing.length)
      return { state: 'partial', label: 'Thiếu ref', cls: 'gold', issue: 'Còn thiếu ' + missing.join(', ') + '.' };
    return { state: 'ready', label: k === 'video' ? 'Đủ ref' : 'Sẵn sàng', cls: 'green', issue: '' };
  });
}
const cellButton = (h, a, name, inner, cls = '') =>
  '<button type="button" class="refCell ' +
  cls +
  '" data-act="cardRef:' +
  (h * 10 + a) +
  '" aria-label="' +
  esc((cls ? 'Thêm ' : 'Sửa ') + name) +
  '">' +
  inner +
  '<span>' +
  esc(name) +
  '</span></button>';
// 0–3 open that image role; 9 opens the version itself.
function refCells(h, v, k) {
  const names = guideNames(sel('script'));
  let cells;
  if (v.photoRefs)
    cells = v.photoRefs
      .filter(hasPhoto)
      .map((t, i) => cellButton(h, 9, t.subject || t.name || 'Ref ' + (i + 1), imageTag(t)));
  else
    cells = slotIds(v).map((key, i) => {
      const t = tile(v, key),
        name = framed(v) ? ['Khung đầu', 'Khung cuối'][i] : Number.isInteger(key) ? names[key] : refLabel(v, key);
      return hasPhoto(t) ? cellButton(h, t.link ?? 9, name, imageTag(t)) : cellButton(h, 9, name, ico('plus'), 'empty');
    });
  if (k === 'video') {
    for (const [i, c] of activeClips(v).entries())
      cells.push(cellButton(h, 9, 'Video ' + (i + 1), '<img alt="" data-thumb="' + esc(c.file) + '">'));
    for (const a of missingRoles(v, k))
      if (!v.order.includes(a)) cells.push(cellButton(h, a, names[a], ico('plus'), 'empty'));
    if (cells.length === 3 && !framed(v) && !v.order.includes(optionalRole) && !v.excluded?.includes(optionalRole))
      cells.push(cellButton(h, optionalRole, 'Khung đầu · tùy chọn', ico('plus'), 'empty optional'));
  }
  return cells;
}
function refBoard(h, v, k) {
  const cells = refCells(h, v, k),
    extra = cells.length - boardCells;
  if (!cells.length)
    return (
      '<div class="awaitMedia">' +
      ico('image') +
      (k === 'im2' ? 'Tạo từ kịch bản, không cần ref' : 'Chưa có ref') +
      '</div>'
    );
  if (extra > 0)
    cells.splice(boardCells - 1, cells.length, cellButton(h, 9, 'Xem tất cả', '<b>+' + (extra + 1) + '</b>', 'more'));
  return '<div class="refBoard" data-count="' + cells.length + '">' + cells.join('') + '</div>';
}
function refStrip(v) {
  const refs = mappedTiles(v).filter(hasPhoto);
  return refs.length
    ? '<div class="refStrip" aria-label="Ref đang dùng">' +
        refs.slice(0, 5).map(imageTag).join('') +
        '<small>' +
        refs.length +
        ' ảnh ref</small></div>'
    : '';
}
function refNote(h, v, k, health) {
  return (
    // Missing references already show as empty cells on the card.
    (health.state === 'blocked' ? '<small class="refReason gold">' + esc(health.issue) + '</small>' : '') +
    (heldRefs(v, k)
      ? '<div class="bar heldRefs"><small>Đang giữ ảnh của bản cũ</small>' +
        btn('Dùng ảnh mới', 'freeRefs:' + h, 'refresh-cw', 'mini') +
        '</div>'
      : '')
  );
}
function releaseRefs(h) {
  within(h, () => {
    const v = structuredClone(forHook(h, 'video'));
    delete v.fixedRefs;
    syncInputs(v);
    delete sel('video').fixedRefs;
    set('video').pending = v;
  });
  render();
  toast('Hook ' + num(h) + ' đã dùng bộ ảnh mới');
}
// Ready, still without a result and not running, so one tap never pays twice for the same hook.
function readyHooks() {
  const k = state.tab;
  return records()
    .filter((r) => !r.el.hidden)
    .map((r) => r.id)
    .filter((h) => {
      const v = forHook(h, k);
      return !v.outputUrl && !v.imageAsset && !busy(jobFor(h, k) || {}) && refHealth(h, k).state === 'ready';
    });
}
function paintMarks() {
  for (const h of visibleIds()) {
    const card = $('#job' + h),
      on = state.group.includes(h),
      mark = card?.querySelector('.mark');
    if (!mark) continue;
    card.classList.toggle('on', on);
    mark.classList.toggle('chosen', on);
    mark.setAttribute('aria-pressed', String(on));
    mark.innerHTML = on ? ico('check') : '';
  }
  filterCards();
  refresh();
  save();
}
function pickReady() {
  const ids = readyHooks();
  if (!ids.length) return;
  state.group = ids;
  paintMarks();
  toast('Đã chọn ' + ids.length + ' hook đủ ref');
}
function paintReady() {
  const b = $('.batch [data-act=pickReady]');
  if (!b) return;
  const n = readyHooks().length;
  b.disabled = !n;
  b.lastChild.textContent = (state.tab === 'video' ? 'Chọn đủ ref · ' : 'Chọn sẵn sàng · ') + n;
}
// Files live in IndexedDB. Read them once, then replace the cards that were waiting for the answer.
const lostPhotos = new Set();
async function checkBoard() {
  const k = state.tab,
    waiting = visibleIds().filter((h) => refHealth(h, k).state === 'loading');
  paintReady();
  if (!waiting.length) return;
  const refs = waiting.flatMap((h) => within(h, () => mappedTiles(forHook(h, k)).filter(hasPhoto)));
  await loadRefs(refs).catch(() => {});
  for (const t of refs) if (t.file && !pendingImages.has(t.file)) lostPhotos.add(t.file);
  if (step !== 5 || state.tab !== k) return;
  for (const h of waiting) redrawCard(h);
  settleCards();
}
function redrawCard(h) {
  const card = $('#job' + h);
  if (card) card.outerHTML = within(h, () => filmCard(h, state.tab));
}
function settleCards() {
  boardTools(true);
  hydrateTiles();
  refresh();
}
