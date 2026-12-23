'use strict';
// Keep the writer local to the editing session. Changing it must never rebuild the dialog.
function promptChooser(v, changed) {
  const box = $('.promptTools');
  box.innerHTML =
    '<label class="modelSelect"><span></span><select aria-label="Model viết lại prompt" id="promptWriter">' +
    Object.entries(writers)
      .map(([group, list]) => '<optgroup label="' + esc(group) + '">' + opts(list, v.writer) + '</optgroup>')
      .join('') +
    '</select>' +
    ico('chevron-down') +
    '</label><label class="effSelect">' +
    ico('gauge') +
    '<select aria-label="Effort viết lại prompt" id="promptEffort"></select>' +
    ico('chevron-down') +
    '</label>';
  const name = $('#promptWriter'),
    level = $('#promptEffort');
  function fill(prev) {
    const allowed = levels(name.value),
      value = allowed.includes(prev) ? prev : 'medium';
    box.querySelector('span').innerHTML = wIcon(name.value);
    level.innerHTML = allowed
      .map((l) => '<option value="' + l + '" ' + (l === value ? 'selected' : '') + '>' + levelName(l) + '</option>')
      .join('');
    level.parentElement.title = 'Effort · ' + levelName(value);
  }
  fill(v.effort);
  name.onchange = () => {
    fill(level.value);
    paintQuotaNotes();
    changed();
  };
  level.onchange = () => {
    level.parentElement.title = 'Effort · ' + levelName(level.value);
    changed();
  };
  return {
    get name() {
      return name.value;
    },
    get level() {
      return level.value;
    },
    disable(b) {
      name.disabled = level.disabled = b;
    },
  };
}
const views = new Map();
function galleryView() {
  const scope = (state.film?.id || 'demo') + ':' + (step === 5 ? 'batch:' + state.tab : setKey(activeKey()));
  if (!views.has(scope)) views.set(scope, {});
  return views.get(scope);
}
function selectedVisible() {
  const grid = $('.boardGrid');
  if (!grid) return state.group;
  return state.group.filter((i) => {
    const card = $('#job' + i);
    return card && !card.hidden;
  });
}
function outputKind(v) {
  return v.outputUrl || v.imageAsset?.job ? 'Higgsfield' : v.imageAsset ? 'Ảnh tải lên' : 'Chưa có kết quả';
}
function records() {
  const board = step === 5,
    k = board ? state.tab : activeKey();
  const entries = board
    ? visibleIds().map((i) => [i, forHook(i, k), $('#job' + i)])
    : set().items.map((v) => [v.n, v, $('.versions [data-act="pick:' + v.n + '"]')]);
  return entries
    .filter(([, , el]) => el)
    .map(([id, v, el]) => {
      const j = board && jobFor(id, k);
      const stateName = board
        ? busy(j || {})
          ? 'Đang chạy'
          : j?.status === 'failed'
            ? 'Lỗi'
            : j?.status === 'stopped'
              ? 'Đã dừng'
              : j?.status === 'hold'
                ? 'Đã lưu riêng'
                : j?.status === 'done'
                  ? 'Hoàn tất'
                  : outputKind(v) === 'Chưa có kết quả'
                    ? refHealth(id, k).label
                    : 'Hoàn tất'
        : id === sel(k).n
          ? 'Đang chọn'
          : 'Bản khác';
      const modelName = asName(lookupModel(v.id, kind(k)));
      const name = board ? 'Hook ' + num(id) + ' Hook ' + (id + 1) + ' ' + forHook(id, 'script').title : 'V' + v.n;
      return {
        id,
        el,
        source: outputKind(v),
        model: modelName,
        ratio: v.ratio || 'Auto',
        status: stateName,
        selected: board && state.group.includes(id),
        text: [name, v.stamp, v.imageAsset?.name, stamp(v, k), 'V' + v.n].join(' '),
      };
    });
}
function versionTools() {
  const k = activeKey(),
    target = $('.versions');
  if (!target) {
    const dest = $('.stage') || $('.intake');
    if (!dest) return;
    dest.insertAdjacentHTML(
      'beforeend',
      '<div class="versions"><div class="bar"></div><div class="strip">' +
        [...set().items]
          .reverse()
          .map(
            (v) =>
              '<button class="ver ' +
              (v.n === sel(k).n ? 'active' : '') +
              '" data-act="pick:' +
              v.n +
              '" title="' +
              esc(stamp(v, k)) +
              '">' +
              (v.imageAsset ? imageTag(v.imageAsset) : v.outputUrl ? '' : ico('file-text')) +
              '<span>V' +
              v.n +
              ' · ' +
              outputKind(v) +
              '</span></button>',
          )
          .join('') +
        '</div></div>',
    );
  }
  for (const el of document.querySelectorAll('.versions .ver')) {
    const v = set().items[+el.dataset.act.split(':')[1] - 1];
    if (!v) continue;
    // Empty drafts stay in History. The strip is for results and the version in use.
    if (set().removed?.includes(v.n) || (!v.outputUrl && !v.imageAsset && v.n !== sel(k).n)) {
      el.remove();
      continue;
    }
    const tileBox = document.createElement('div');
    tileBox.className = 'versionTile';
    el.before(tileBox);
    tileBox.append(el);
    tileBox.insertAdjacentHTML(
      'beforeend',
      '<button class="quickVersion" data-act="recreate:' +
        v.n +
        '" aria-label="Tạo lại từ V' +
        v.n +
        '" title="Tạo lại từ V' +
        v.n +
        ' · Lấy lại prompt, model và ref">' +
        ico('rotate-ccw') +
        '</button>',
    );
    el.title = 'V' + v.n + ' · ' + stamp(v, k) + ' · ' + outputKind(v);
    if (v.outputUrl) {
      el.querySelector('img')?.remove();
      el.insertAdjacentHTML(
        'afterbegin',
        '<video muted playsinline preload="metadata" src="' + esc(v.outputUrl) + '"></video>',
      );
    }
  }
  const versions = $('.versions');
  mountGallery(versions, false);
  const view = $('.stage .view');
  if (view) view.before(versions);
}
function boardTools(update = false) {
  if (!$('.boardGrid')) return;
  if (update && $('.filterBar')) {
    fillOptions();
    filterCards();
    return;
  }
  mountGallery($('.batch'), true);
}
const filterFields = { status: 'Trạng thái', model: 'Model', source: 'Nguồn', ratio: 'Tỉ lệ' };
function mountGallery(root, board) {
  const view = galleryView(),
    size = state.cardSizes?.[board ? 'board' : 'versions'] ?? (board ? 2 : 1);
  const toggle =
    '<button class="mini filterButton" data-act="toggleFilters" aria-expanded="' +
    !!view.open +
    '" aria-controls="galleryFilters">' +
    ico('list-filter') +
    'Bộ lọc<span></span></button>';
  const slider =
    '<div class="cardScale" title="Kích thước thẻ"><button aria-label="Thu nhỏ thẻ" data-act="scale:down">' +
    ico('grid-3x3') +
    '</button><input aria-label="Kích thước thẻ" type="range" min="0" max="4" step="1" value="' +
    size +
    '"><button aria-label="Phóng to thẻ" data-act="scale:up">' +
    ico('square') +
    '</button></div>';
  const heading = board
    ? '<div class="galleryTitle">' +
      ico(state.tab === 'video' ? 'clapperboard' : 'images') +
      '<b>' +
      (state.tab === 'video' ? 'Video' : 'Hình ảnh') +
      '</b></div>'
    : '<h3>Phiên bản</h3>';
  const tool =
    '<div class="filterBar">' +
    heading +
    '<small class="galleryCount" aria-live="polite"></small><div class="grow"></div>' +
    toggle +
    slider +
    '</div>' +
    '<div id="galleryFilters" ' +
    (view.open ? '' : 'hidden') +
    '><label class="findCard">' +
    ico('search') +
    '<input type="search" aria-label="Tìm kết quả" placeholder="' +
    (board ? 'Tên hoặc số hook' : 'Phiên bản, tên ảnh') +
    '" value="' +
    esc(view.q) +
    '"></label>' +
    Object.entries(filterFields)
      .map(
        ([key, label]) =>
          '<select data-filter="' + key + '" aria-label="Lọc theo ' + label.toLowerCase() + '"></select>',
      )
      .join('') +
    (board
      ? '<label class="chosenOnly"><input type="checkbox" ' + (view.chosen ? 'checked' : '') + '>Đã chọn</label>'
      : '') +
    btn('Đặt lại', 'resetFilters', 'rotate-ccw', 'mini ghost') +
    '</div>';
  if (board) root.querySelector('.boardGrid').insertAdjacentHTML('beforebegin', tool);
  else root.querySelector('.bar').outerHTML = tool;
  const grid = root.querySelector(board ? '.boardGrid' : '.strip');
  grid.insertAdjacentHTML(
    'afterend',
    '<div class="emptyGallery" hidden>' +
      ico('search') +
      'Không có kết quả phù hợp.' +
      btn('Xóa bộ lọc', 'resetFilters', '', 'mini') +
      '</div>',
  );
  const range = root.querySelector('.cardScale input');
  range.oninput = () => {
    setGallerySize(+range.value);
    (state.cardSizes ??= {})[board ? 'board' : 'versions'] = +range.value;
  };
  range.onchange = save;
  const search = root.querySelector('.findCard input');
  search.oninput = () => {
    view.q = search.value;
    filterCards();
  };
  for (const field of root.querySelectorAll('[data-filter]'))
    field.onchange = () => {
      view[field.dataset.filter] = field.value;
      filterCards();
    };
  if (board)
    root.querySelector('.chosenOnly input').onchange = (e) => {
      view.chosen = e.target.checked;
      filterCards();
    };
  setGallerySize(size);
  fillOptions();
  filterCards();
}
function fillOptions() {
  const view = galleryView(),
    rows = records();
  for (const el of document.querySelectorAll('#galleryFilters [data-filter]')) {
    const k = el.dataset.filter,
      values = [...new Set(rows.map((r) => r[k]))];
    if (view[k] && !values.includes(view[k])) values.push(view[k]);
    el.innerHTML = '<option value="">' + filterFields[k] + '</option>' + opts(values, view[k]);
    el.value = view[k] || '';
  }
}
function setGallerySize(size) {
  const board = step === 5,
    root = $(board ? '.boardGrid' : '.versions'),
    range = $('.cardScale input');
  root.style.setProperty('--card-size', (board ? [218, 260, 332, 460, 700] : [96, 140, 186, 242, 340])[size] + 'px');
  root.dataset.size = size;
  range.setAttribute('aria-valuetext', ['Rất nhỏ', 'Nhỏ', 'Vừa', 'Lớn', 'Rất lớn'][size]);
  range.style.setProperty('--fill', size * 25 + '%');
  $('.cardScale button:first-child').disabled = size === 0;
  $('.cardScale button:last-child').disabled = size === 4;
}
const normalizeSearch = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .trim();
function filterCards() {
  const board = step === 5,
    rows = records(),
    view = galleryView(),
    q = normalizeSearch(view.q || ''),
    keys = Object.keys(filterFields).filter((k) => view[k]);
  const count = keys.length + Number(!!q) + Number(!!view.chosen);
  for (const row of rows) {
    const hide = !!(
      (view.chosen && !row.selected) ||
      !normalizeSearch(row.text).includes(q) ||
      keys.some((k) => row[k] !== view[k])
    );
    row.el.hidden = hide;
    if (!board && row.el.parentElement.classList.contains('versionTile')) row.el.parentElement.hidden = hide;
    if (hide) row.el.querySelector('video')?.pause();
  }
  const visible = rows.filter((r) => !r.el.hidden);
  $('.filterButton span').textContent = count || '';
  $('.filterButton').classList.toggle('applied', count > 0);
  $('.galleryCount').textContent = count ? visible.length + ' / ' + rows.length : rows.length;
  $('.emptyGallery').hidden = !!visible.length;
  for (const el of document.querySelectorAll('#galleryFilters select'))
    el.classList.toggle('selectedFilter', !!el.value);
  if (!board) return;
  const all = $('.batch [data-act=all]'),
    run = $('.batch [data-act=batchRun]'),
    selected = selectedVisible();
  if (all) {
    all.disabled = !visible.length;
    all.lastChild.textContent =
      (selected.length === visible.length && visible.length ? 'Bỏ chọn' : 'Chọn') + (count ? ' kết quả' : ' tất cả');
  }
  paintReady();
  if (run) {
    run.disabled = !selected.length;
    run.lastChild.textContent = 'Tạo ' + kindName(state.tab) + ' · ' + selected.length;
    run.title = 'Chạy các hook đang chọn trong kết quả lọc';
  }
  updatePrices();
}
function browseAct(a, s) {
  if (!$('.filterBar')) return false;
  const view = galleryView();
  if (a === 'toggleFilters') {
    view.open = !view.open;
    $('#galleryFilters').hidden = !view.open;
    $('.filterButton').setAttribute('aria-expanded', String(view.open));
    if (view.open) {
      $('.findCard input').focus({ preventScroll: true });
      $('#galleryFilters').scrollIntoView({ block: 'nearest' });
    }
    return true;
  }
  if (a === 'resetFilters') {
    for (const k of Object.keys(view)) if (k !== 'open') delete view[k];
    $('.findCard input').value = '';
    if ($('.chosenOnly input')) $('.chosenOnly input').checked = false;
    fillOptions();
    filterCards();
    $('.filterButton').focus({ preventScroll: true });
    return true;
  }
  if (a === 'scale') {
    const range = $('.cardScale input');
    range.value = +range.value + (s === 'up' ? 1 : -1);
    range.oninput();
    save();
    return true;
  }
  if (step === 5 && (a === 'mark' || a === 'all')) {
    const ids =
      a === 'all'
        ? records()
            .filter((r) => !r.el.hidden)
            .map((r) => r.id)
        : [+s];
    const remove = ids.every((id) => state.group.includes(id));
    state.group = remove
      ? state.group.filter((id) => !ids.includes(id))
      : [...new Set([...state.group, ...ids])].sort((a, b) => a - b);
    paintMarks();
    return true;
  }
  return false;
}

function filmCard(i, k) {
  const v = forHook(i, k),
    j = jobFor(i, k),
    on = state.group.includes(i),
    made = !!(v.outputUrl || v.imageAsset),
    live = !!j && busy(j),
    health = refHealth(i, k);
  const media = v.outputUrl
    ? '<video muted playsinline preload="metadata" src="' +
      esc(v.outputUrl) +
      '"></video>' +
      btn('', 'playCard:' + i, 'play', 'play', 'Phát video')
    : v.imageAsset
      ? imageTag(v.imageAsset)
      : refBoard(i, v, k);
  return (
    '<article id="job' +
    i +
    '" class="boardCard ' +
    (on ? 'on' : '') +
    (live ? (queued.has(j) ? ' waiting' : ' running') : '') +
    '" data-run="' +
    runKey(j) +
    '"><div class="bar"><button class="mark ' +
    (on ? 'chosen' : '') +
    '" data-act="mark:' +
    i +
    '" aria-pressed="' +
    on +
    '" aria-label="Chọn hook ' +
    num(i) +
    '">' +
    (on ? ico('check') : '') +
    '</button><b class="grow">Hook ' +
    num(i) +
    '</b>' +
    (j && (made || j.status !== 'stopped')
      ? live
        ? runTag(j)
        : tag(statusMsg(j))
      : made
        ? tag(outputKind(v))
        : tag(health.label, health.state === 'ready' ? 'check' : '', health.cls)) +
    '</div><div class="media">' +
    (live ? '<div class="runBehind" inert>' + media + '</div>' + runView(j) : media) +
    '</div><div class="body"><div class="bar"><h2>' +
    esc(sel('script').title) +
    '</h2>' +
    tag('V' + v.n) +
    '</div><div class="row modelLine">' +
    emblem(lookupModel(v.id, kind(k))) +
    '<span>' +
    esc(stamp(v, k)) +
    '</span><span class="costLabel" data-bill="' +
    i +
    '"></span></div>' +
    (made ? refStrip(v) : '') +
    (live ? '' : refNote(i, v, k, health)) +
    (!live && j?.reason
      ? '<div class="cardFail">' +
        ico('circle-alert') +
        '<span><b>' +
        esc(j.reason) +
        '</b>' +
        esc(failKinds[failCode(j)].fix) +
        '</span></div>'
      : '') +
    '<div class="bar">' +
    btn('Chỉnh sửa', 'open:' + i, 'sliders-horizontal') +
    (live
      ? queued.has(j)
        ? btn('Dừng', 'stop:' + i, 'square')
        : ''
      : v.outputUrl || v.imageAsset
        ? btn('Tạo lại', 'again:' + i, 'rotate-ccw')
        : btn('Tạo', 'again:' + i, 'sparkles')) +
    (v.outputUrl || v.imageAsset ? sq('download', 'dl:' + i, 'Tải bản đang dùng', '') : '') +
    '</div></div></article>'
  );
}
