'use strict';
const $ = (q) => document.querySelector(q),
  esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
const ico = (n) => '<i data-lucide="' + n + '"></i>',
  btn = (s, act, i = '', cls = '', title = '') =>
    '<button class="' +
    cls +
    '" data-act="' +
    act +
    '" title="' +
    esc(title || s) +
    '">' +
    (i ? ico(i) : '') +
    esc(s) +
    '</button>',
  sq = (i, a, t, c = 'ghost') => btn('', a, i, 'sq ' + c, t);
const tag = (t, icon = '', cls = '') => '<span class="tag ' + cls + '">' + (icon ? ico(icon) : '') + esc(t) + '</span>',
  opts = (arr, val) => arr.map((x) => '<option ' + (x == val ? 'selected' : '') + '>' + esc(x) + '</option>').join('');
const steps = ['Nguồn phim', 'Phân tích', 'Ý tưởng', 'Hình ảnh', 'Video'],
  icons = ['folder-open', 'scan-line', 'sparkles', 'images', 'clapperboard'];
const writers = {
  'OpenAI · GPT': [
    'GPT-6.3 Astra',
    'GPT-6.2 Astra',
    'GPT-6.2 Sol',
    'GPT-6.1 Terra',
    'GPT-6.1 Sol',
    'GPT-6 Astra',
    'GPT-6 Sol',
    'GPT-6 Luna',
    'GPT-5.6 Luna',
  ],
  'Google · Gemini': ['Gemini 4 Carbon', 'Gemini 4 Neon', 'Gemini 4 Hydrogen'],
};
const titleOf = (k) =>
  k.startsWith('im')
    ? items()[+k[2]]
    : { src: 'Nguồn phim', story: 'Phân tích kịch bản', script: 'Hook & kịch bản', video: 'Video' }[k];
const key = 'dramacut-hook-ai',
  dialog = $('dialog');
let state, catalog;
state ??= { h: 0, sets: {}, a: 0, locks: {} };
let route = ['source', 'story', 'hook', 'image', 'video'],
  step = location.hash ? Math.max(0, route.indexOf(location.hash.slice(1))) : 0,
  draft,
  timer;
const idea = () => state.film?.hooks[state.h] || {},
  activeKey = () =>
    step === 2 && !state.film?.hooks.length ? 'story' : ['src', 'story', 'script', 'im' + state.a, 'video'][step],
  kind = (k) => (k === 'video' ? 'video' : k.startsWith('im') ? 'image' : 'text'),
  setKey = (k) =>
    (state.film && k !== 'src' ? state.film.id + ':' : '') + (['src', 'story'].includes(k) ? k : state.h + '_' + k);
function toast(t, label, undo) {
  clearTimeout(timer);
  $('#toast').textContent = t;
  if (label) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = undo;
    $('#toast').append(b);
  }
  timer = setTimeout(() => ($('#toast').textContent = ''), label ? 8000 : 3200);
}
function lookupModel(id, type) {
  return (
    catalog[type].find((m) => m.id === id) || {
      id,
      name: id + ' · Tạm ngừng',
      parameters: [],
      medias: [],
      aspect_ratios: [],
      output_type: type,
      unavailable: true,
    }
  );
}
function initial(k, num) {
  let v = {
    n: num,
    stamp: 'Bản đầu',
    writer:
      k === 'src' ? state.prefs[0] : k === 'story' ? state.prefs[1] : k === 'script' ? state.prefs[1] : state.prefs[2],
  };
  v.effort = k === 'script' ? state.efforts[1] : state.efforts[k === 'src' ? 0 : k === 'story' ? 1 : 2];
  if (k === 'src')
    return {
      ...v,
      folder: '',
      note: '$drama-hook-director\nPhân tích mạch truyện, động cơ nhân vật và những cảnh có xung đột mạnh. Ghi rõ tập, mốc thời gian và gợi ý hook giữ kín đoạn kết.',
    };
  if (state.film && k === 'story')
    return {
      ...v,
      writer: state.film.writer,
      effort: state.film.effort || 'medium',
      story: state.film.story,
      evidence: state.film.evidence,
      limits: state.film.limits,
      source: sel('src').n,
    };
  if (state.film && k === 'script')
    return compileScript({
      ...v,
      ...structuredClone(state.film.hooks[state.h]),
      locks: idea().beats.map((_, i) => !!idea().locks?.[i]),
      story: idea().storyVersion || sel('story').n,
      seconds: idea().seconds || 12,
      lens: idea().lens,
    });
  if (kind(k) === 'image') {
    let a = +k[2];
    const photo = {
      ...v,
      id: a === 2 ? 'gpt_image_2_6' : 'nano_banana_3',
      ratio: a < 2 ? '3:2' : '16:9',
      res: '2k',
      frames: [],
      checked: [],
      script: sel('script').n,
      prompt: imgPrompt(a, null, a === 2 ? 'gpt_image_2_6' : 'nano_banana_3'),
      inputs: a === 3 ? [0, 1, 2].map((i) => sel('im' + i).n) : [],
    };
    return setupPhoto(photo, a);
  }
  const order = initialOrder(),
    seconds = lengthOf(sel('script'));
  return {
    ...v,
    id: 'seedance_2_5',
    ratio: '16:9',
    res: '1080p',
    duration: seconds,
    script: sel('script').n,
    inputs: [0, 1, 2, 3].map((i) => sel('im' + i).n),
    order,
    prompt: videoPrompt('seedance_2_5', order, seconds),
  };
}
function set(k = activeKey()) {
  const s = setKey(k);
  if (!state.sets[s]) {
    let len = 1;
    state.sets[s] = { pos: len - 1, items: Array.from({ length: len }, (_, n) => initial(k, n + 1)) };
  }
  return state.sets[s];
}
function sel(k) {
  let d = set(k);
  return d.items[d.pos];
}
function isOld(k, v) {
  return (
    (k === 'story' && v.source !== sel('src').n) ||
    (k === 'script' && v.story !== sel('story').n) ||
    (v.script && (v.script !== sel('script').n || (k !== 'video' && v.inputs.some((n, i) => sel('im' + i).n !== n))))
  );
}
function commit(next = draft) {
  if (step === 2 && activeKey() === 'script') compileScript(next);
  let d = set();
  let v = structuredClone(next);
  delete v.followed;
  if (step === 3 && v.imageAsset) {
    const previous = sel(activeKey());
    if (
      JSON.stringify(v.imageAsset) === JSON.stringify(previous.imageAsset) &&
      ['prompt', 'photoRefs', 'id', 'ratio', 'res'].some((k) => JSON.stringify(v[k]) !== JSON.stringify(previous[k]))
    ) {
      delete v.imageAsset;
    }
  }
  if (step === 4 && v.outputUrl && JSON.stringify(v) !== JSON.stringify(sel('video'))) {
    delete v.outputUrl;
    delete v.jobID;
    delete v.actual;
    delete v.quoted;
  }
  v.n = d.items.length + 1;
  v.stamp = new Date().toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
  d.items.push(v);
  d.pos = d.items.length - 1;
  draft = structuredClone(v);
  if (step === 2) followTranslation(next, v, draft);
  delete d.pending;
  if (step === 3) syncLinked();
  save();
}
function dirty() {
  return step !== 5 && JSON.stringify(draft) !== JSON.stringify(sel(activeKey()));
}
function keep() {
  // A prompt that only followed its source waits in place, so a finished result is not replaced by visiting.
  if (draft?.followed && JSON.stringify(draft) === JSON.stringify(set().pending)) return;
  if (dirty()) commit();
}
function go(s) {
  if (!ready) return;
  if (!analyzing && s > 0 && !state.film && result) return activateResult();
  const gate = stepGate(s);
  if (gate) return showFlowGuide(s, gate);
  closeFlowGuide();
  if (s !== step && step > 1 && step < 5 && draft && translating(draft)) return whenSynced(() => go(s));
  if (step !== 5) keep();
  step = s;
  history.replaceState(null, '', '#' + route[step]);
  render();
  toTop();
}
function field(label, k, arr, val, disabled = false) {
  return (
    '<label class="field grow"><span>' +
    label +
    '</span><select data-field="' +
    k +
    '" ' +
    (disabled ? 'disabled' : '') +
    '>' +
    opts(arr, val) +
    '</select></label>'
  );
}
const area = (k, val, cl = '', n = '') =>
  '<textarea aria-label="' + esc(n || k) + '" class="' + cl + '" data-field="' + k + '">' + esc(val) + '</textarea>';
function front() {
  if (step === 0) return sourceScreen();
  if (state.film) return step === 1 ? filmStory() : filmHook();
}
function params(m) {
  let get = (k) => m.parameters.find((x) => x.name === k),
    d = get('duration') || m.duration_range || {},
    r = get('resolution') || get('quality') || get('mode');
  let ds =
    d.options ||
    m.durations ||
    (d.min && d.max && d.max - d.min < 240 ? Array.from({ length: d.max - d.min + 1 }, (_, i) => i + d.min) : []);
  return {
    ratio: m.aspect_ratios,
    res: r?.options || [],
    duration: ds,
    label: { resolution: 'Độ phân giải', quality: 'Chất lượng', mode: 'Chế độ' }[r?.name] || 'Độ phân giải',
  };
}
const asName = (m) => (m.id === 'auto' ? 'Auto · Higgsfield' : m.name);
// The script opens each cast line with a name, e.g. "Haruto, tóc đen rủ lệch…".
function castName(i) {
  const d = state.sets[setKey('script')],
    line = ((d && (d.pending || d.items[d.pos])) || idea()).cast?.[i]?.[1] || '',
    name = line.split(/[,.;:(–—]/)[0].trim();
  return name && name.length <= 32 && name.split(/\s+/).length <= 4 ? name : '';
}
const items = () =>
  [0, 1]
    .map((i) => {
      const versions = state.sets[setKey('im' + i)];
      const current = versions?.pending || versions?.items[versions?.pos];
      const name = current ? current.identity?.name : idea().identities?.[i]?.name;
      return name || castName(i) || 'Nhân vật ' + (i + 1);
    })
    .concat('Bối cảnh', 'Khung đầu');
const oldAsset = (a, n) => set('im' + a).items[n - 1] || sel('im' + a);
function stamp(v, k = activeKey()) {
  return [asName(lookupModel(v.id, kind(k))), v.ratio, v.res, v.duration ? v.duration + 's' : '']
    .filter(Boolean)
    .join('  ·  ');
}
function canRef(m) {
  return m.medias.some((x) => x.roles?.includes('image_references'));
}
function controls() {
  let v = draft,
    isV = step === 4,
    m = lookupModel(v.id, kind(activeKey())),
    p = params(m);
  let bar =
    '<div class="bar"><h2>' +
    esc(isV ? 'Tạo video' : titleOf(activeKey())) +
    '</h2>' +
    tag('Higgsfield', 'zap', 'green') +
    '</div>';
  let param = (label, k) =>
    field(
      label,
      k,
      k === 'duration' && !supported(v, +v.duration) && v.duration
        ? [v.duration, ...p[k]]
        : p[k].length
          ? p[k]
          : ['Mặc định'],
      v[k],
      !p[k].length,
    );

  return (
    '<aside class="panel controls">' +
    bar +
    '<div class="field"><span>Model ' +
    (isV ? 'video' : 'ảnh') +
    '</span><button class="model" data-act="models">' +
    emblem(m) +
    '<b class="grow">' +
    esc(asName(m)) +
    '</b>' +
    ico('chevron-down') +
    '</button></div>' +
    '<div class="' +
    (isV ? 'settings' : 'setup') +
    '">' +
    param('Tỉ lệ', 'ratio') +
    param(p.label, 'res') +
    (isV ? param('Giây', 'duration') : '') +
    '</div>' +
    (isV ? rack(v) : '') +
    '<div class="field"><div class="bar"><div class="row">' +
    ico('wand-sparkles') +
    ' Super Prompt</div><div class="row">' +
    btn('Viết lại bằng AI', 'rewrite', 'sparkles', 'mini editAction') +
    sq('expand', 'expand', 'Mở trình sửa prompt') +
    '</div></div>' +
    promptBox(v) +
    '<div class="bar writerRow"><small>Viết bởi</small>' +
    btn(v.writer + ' · ' + levelName(v.effort), 'writer', 'chevron-down', 'mini ghost') +
    '</div>' +
    quotaNote('draft') +
    '</div>' +
    '<div class="spacer"></div>' +
    (isV && !supported(v, +v.duration)
      ? '<small class="gold">Chưa xác nhận thời lượng ' +
        v.duration +
        's cho model này. Chọn lại số giây hoặc model.</small>'
      : isV && +v.duration !== lengthOf(sel('script'))
        ? '<small class="gold">Kịch bản dài ' +
          lengthOf(sel('script')) +
          ' giây. Kiểm tra lại nhịp và thoại trước khi dùng.</small>'
        : '') +
    (!isV && !canRef(m)
      ? '<small class="gold">Cần kiểm tra đầu vào của model này. Bộ ảnh có thể chưa tương thích.</small>'
      : '') +
    '<div class="createBar">' +
    (isV ? guideReminder(v) : '') +
    '<div class="uploadHint" role="status"></div>' +
    btn(isV ? 'Tạo video' : 'Tạo ảnh', 'regen', 'sparkles', 'primary') +
    '</div></aside>'
  );
}
function refresh() {
  lucide.createIcons();
}
function render(reset = true) {
  closeRefPop();
  if (step > 2 && !state.film?.hooks.length) step = state.film ? 2 : 0;
  $('main').dataset.phase = step;
  $('#toast').textContent = '';
  if (step === 5) {
    followSources();
    renderBoard();
    announceSources();
    return;
  }
  if (step !== 4) currentVideoDraft = null;
  if (reset) {
    followSources();
    const current = set().pending?.n === sel(activeKey()).n ? set().pending : sel(activeKey());
    draft = structuredClone(current);
    if (step === 2 && syncPending(current)) followTranslation(current, draft);
    if (step === 3 && state.a === 3) updateOpeningRefs(draft);
  }
  const panes = panePositions();
  $('main').innerHTML = head() + (step < 3 ? front() : realMedia());
  upgrade();
  bindCreative();
  if (step === 3) {
    mountPhotoRail();
    imageTools();
  }
  if (step === 3 || step === 4) versionTools();
  hydrateTiles();
  paintJob();
  updatePrices();
  refresh();
  if (step === 3 || step === 4) {
    paintTokens();
    mountPrompt();
  }
  paintQuotaNotes();
  restorePanes(panes);
  save();
  announceSources();
}
function modal(title, body, wide = false) {
  dialog.className = wide ? 'wide' : '';
  dialog.innerHTML = '<div class="bar"><h2>' + esc(title) + '</h2>' + sq('x', 'close', 'Đóng') + '</div>' + body;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  refresh();
}
function choose() {
  let type = kind(activeKey()),
    list = catalog[type];
  modal(
    'Chọn model ' + (step === 4 ? 'video' : 'ảnh'),
    '<div class="stack"><div class="row"><input id="find" type="search" class="grow" placeholder="Tìm theo tên, hãng hoặc mã model…" aria-label="Tìm model"><select style="width:150px" aria-label="Bộ lọc" id="filter"><option>Tất cả</option><option>Nhận ảnh ref</option>' +
      (step === 4 ? '<option>Nhận video ref</option>' : '') +
      [...new Set(list.map((x) => x.provider_name).filter(Boolean))]
        .sort()
        .map((s) => '<option>' + esc(s) + '</option>')
        .join('') +
      '</select></div><div class="bar"><small id="count"></small>' +
      tag(catalog.synced ? 'Đồng bộ · ' + clock(catalog.synced) : 'Danh mục lưu sẵn', 'database') +
      '</div></div><div class="models"></div><small>Model chuyên dụng có thể cần đầu vào khác. Tạo ngay sẽ dùng credit Higgsfield.</small>',
  );
  function show() {
    let f = $('#filter').value,
      q = $('#find').value.toLowerCase(),
      filtered = list.filter(
        (m) =>
          (f === 'Tất cả' ||
            m.provider_name === f ||
            (f === 'Nhận ảnh ref' && canRef(m)) ||
            (f === 'Nhận video ref' && clipRules(m).max)) &&
          [m.name, m.provider_name, m.id, ...(m.tags || [])].join(' ').toLowerCase().includes(q),
      );
    $('#count').textContent = filtered.length + ' / ' + list.length + ' mục';
    $('.models').innerHTML =
      filtered
        .map((m) => {
          let p = params(m);
          return (
            '<button class="' +
            (m.id === draft.id ? 'active' : '') +
            '" data-act="model:' +
            m.id +
            '">' +
            emblem(m) +
            '<div class="grow"><b>' +
            esc(asName(m)) +
            '</b><small>' +
            esc(
              [
                m.provider_name,
                p.duration.length
                  ? (p.duration.length < 6 ? p.duration.join(' / ') : p.duration[0] + '–' + p.duration.at(-1)) + 's'
                  : '',
                p.res.join(' / '),
                canRef(m) ? 'Ảnh ref' : '',
                step === 4 && clipRules(m).max ? 'Video ref' : '',
                canPair(m) ? 'Start / End' : '',
              ]
                .filter(Boolean)
                .join(' · '),
            ) +
            '</small></div>' +
            modelCost(m) +
            (m.id === draft.id ? ico('check') : ico('chevron-right')) +
            '</button>'
          );
        })
        .join('') || '<p>Không tìm thấy. Thử tên hãng hoặc bỏ bộ lọc.</p>';
    refresh();
  }
  $('#find').oninput = show;
  $('#filter').onchange = show;
  show();
  $('#find').focus();
}
function historyRow(d, v) {
  const removed = d.removed?.includes(v.n),
    current = d.pos + 1 === v.n,
    media = v.outputUrl
      ? '<video muted playsinline preload="metadata" src="' + esc(v.outputUrl) + '"></video>'
      : v.imageAsset
        ? imageTag(v.imageAsset)
        : ico('file-text');
  return (
    '<div class="row history' +
    (current ? ' current' : '') +
    '"><span class="historyThumb">' +
    media +
    '</span><div class="grow"><b>V' +
    v.n +
    ' · ' +
    esc(v.stamp) +
    '</b><p class="sub">' +
    esc(step >= 3 ? stamp(v) : v.writer) +
    '</p>' +
    (v.instruction ? '<p class="sub">Yêu cầu · ' + esc(shortText(v.instruction, 90)) + '</p>' : '') +
    '</div>' +
    sq('download', 'download:' + v.n, 'Tải V' + v.n) +
    (removed
      ? btn('Khôi phục', 'restoreVersion:' + v.n, 'undo-2', 'mini')
      : (d.items.length - (d.removed?.length || 0) > 1
          ? sq('trash-2', 'archiveVersion:' + v.n, 'Gỡ V' + v.n + ' khỏi danh sách', 'mini removeBranch')
          : '') + (current ? tag('Đang dùng', 'check', 'green') : btn('Dùng bản này', 'pick:' + v.n, '', 'mini enabled'))) +
    '</div>'
  );
}
function historyList() {
  const d = set(),
    k = activeKey(),
    all = [...d.items].reverse(),
    media = step >= 3,
    done = (v) => !media || v.outputUrl || v.imageAsset || d.pos + 1 === v.n,
    kept = all.filter((v) => !d.removed?.includes(v.n)),
    groups = [
      [kept.filter(done), ''],
      [kept.filter((v) => !done(v)), 'Bản nháp chưa có kết quả'],
      [all.filter((v) => d.removed?.includes(v.n)), 'Đã gỡ'],
    ];
  modal(
    'Lịch sử · ' + titleOf(k),
    groups
      .filter(([list]) => list.length)
      .map(([list, title]) => {
        const rows = list.map((v) => historyRow(d, v)).join('');
        return title
          ? '<details class="historyDrafts"><summary>' + title + ' · ' + list.length + '</summary>' + rows + '</details>'
          : rows;
      })
      .join(''),
  );
  hydrateTiles();
}
function compare(n) {
  if (set().items.length < 2) return;
  let d = set(),
    v = sel(activeKey()),
    old = n ? d.items[n - 1] : d.items.findLast((x) => x.n !== v.n);
  modal(
    'Đối chiếu phiên bản',
    '<div class="diff">' +
      [old, v]
        .map(
          (x, i) =>
            '<div class="stack">' +
            (i
              ? tag('Đang chọn · V' + x.n, 'check', 'green')
              : '<select aria-label="Bản so sánh" id="vs">' +
                opts(
                  d.items.filter((y) => y.n !== v.n).map((y) => 'V' + y.n),
                  'V' + x.n,
                ) +
                '</select>') +
            resultPreview(x) +
            '<b>' +
            esc(stamp(x)) +
            '</b><div class="row">' +
            btn('Tải xuống', 'download:' + x.n, 'download') +
            (!i ? btn('Dùng bản này', 'pick:' + x.n, 'check', 'primary') : '') +
            '</div><small>Shot list V' +
            x.script +
            ' · ' +
            (x.inputs.map((a, i) => esc(items()[i]) + ' V' + a).join(', ') || 'Ảnh nguồn') +
            '</small><pre>' +
            esc(x.prompt) +
            '</pre></div>',
        )
        .join('') +
      '</div>',
    true,
  );
  hydrateTiles();
  $('#vs').onchange = (e) => compare(+e.target.value.slice(1));
}
function download(v, json = false) {
  const k = activeKey(),
    name = 'Hook-' + num(state.h) + '-' + k + '-V' + v.n;
  if (!json && v.outputUrl) return saveUrl(v.outputUrl, name);
  if (!json && v.imageAsset) return saveImage(v.imageAsset);
  const blob = new Blob(
    [
      JSON.stringify(
        {
          project: state.film?.name,
          stage: k,
          hook: state.h,
          version: v,
          review: state.reviews?.[setKey('video') + '-' + v.n],
        },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  saveUrl(url, name + '.json');
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function rewrite() {
  rebuild(draft, activeKey());
}
async function act(action) {
  if (!ready) return;
  if (creativeAction(action) || special(action)) return;
  let [a, id] = action.split(':'),
    v = draft,
    n = +id,
    d = set();
  if (!['json', 'download', 'up'].includes(a)) dialog.close();
  switch (a) {
    case 'close':
      break;
    case 'go':
      go(n);
      break;
    case 'save':
      commit();
      render();
      toast('Đã lưu V' + draft.n);
      break;
    case 'hist':
      historyList();
      break;
    case 'pick':
      keep();
      if(d.removed?.includes(n))return toast('Khôi phục bản này trong Lịch sử trước.');
      d.pos = n - 1;
      delete d.pending;
      // An older version chosen on purpose keeps the script it was made with.
      if (step > 2 && isOld(activeKey(), sel(activeKey()))) sel(activeKey()).fixedRefs = true;
      if (step === 3) syncLinked();
      render();
      toast('Đang dùng V' + n);
      break;
    case 'hook':
      keep();
      state.h = n;
      state.a = 0;
      state.focusShot = 0;
      render();
      roomScroll();
      break;
    case 'lock': {
      let ls = (v.locks ??= []);
      ls[n] = !ls[n];
      render(false);
      break;
    }
    case 'asset':
      keep();
      state.a = n;
      step = 3;
      history.replaceState(null, '', '#image');
      render();
      break;
    case 'toVideo':
      go(4);
      break;
    case 'useSource':
      useSource();
      break;
    case 'models':
      choose();
      break;
    case 'model': {
      if (v.id === id) break;
      const candidate = lookupModel(id, kind(activeKey()));
      if (candidate.unknown) {
        try {
          Object.assign(candidate, await readLocal('/catalog/' + kind(activeKey()) + '/' + id));
          if (v !== draft) return;
        } catch {
          return toast('Không đọc được cấu hình của model này.');
        }
      }
      keep();
      v = draft;
      let m = lookupModel(id, kind(activeKey())),
        p = params(m);
      v.id = id;
      for (let k of ['ratio', 'res', 'duration']) {
        if (k === 'duration' && step === 3) continue;
        v[k] = p[k].find((x) => x == v[k]) ?? p[k][0] ?? '';
      }
      if (step === 4 && !modeOK(v)) v.mode = canRef(m) ? 'refs' : canPair(m) ? 'frames' : 'refs';
      rewrite();
      render(false);
      toast('Đã soạn nháp theo ' + asName(m) + ' · Bản trước vẫn được giữ');
      break;
    }
    case 'play': {
      let el = $('video');
      el.controls = true;
      $('.view').classList.add('playing');
      el.onended = () => {
        el.controls = false;
        $('.view').classList.remove('playing');
        el.load();
      };
      el.play().catch(() => toast('Trình duyệt chưa hỗ trợ MP4. Dùng Tải MP4 để xem.'));
      break;
    }
    case 'compare':
      compare();
      break;
    case 'qa': {
      let item = sel('video'),
        review = state.reviews?.[setKey('video') + '-' + item.n] || {};
      modal(
        'Duyệt video · V' + item.n,
        '<div class="stack"><p>Phát thử và dừng ở đoạn cần xem kỹ. Các tiêu chí do anh tự xác nhận trên video.</p><video style="width:100%;max-height:32vh" controls muted src="' +
          esc(item.outputUrl) +
          '"></video>' +
          [
            'Gương mặt và trang phục khớp sheet',
            'Bối cảnh, hướng nhìn và trục máy nhất quán',
            'Đúng thứ tự hành động, thoại và điểm cắt',
            'Đúng tỉ lệ, thời lượng và chất lượng xuất',
          ]
            .map(
              (t, i) =>
                '<label class="row"><input type="checkbox" class="review" style="width:17px;min-height:17px;accent-color:var(--lime)" ' +
                (review.checks?.[i] ? 'checked' : '') +
                '>' +
                t +
                '</label>',
            )
            .join('') +
          '<input aria-label="Ghi chú" placeholder="Ghi chú cần sửa, ví dụ 00:05 · lệch hướng nhìn" id="memo" value="' +
          esc(review.note) +
          '">' +
          btn('Lưu đánh giá', 'review', 'check', 'primary') +
          '</div>',
      );
      break;
    }
    case 'review': {
      let rev = (state.reviews ??= {});
      rev[setKey('video') + '-' + sel('video').n] = {
        checks: [...dialog.querySelectorAll('.review')].map((e) => e.checked),
        note: $('#memo').value,
      };
      save();
      toast('Đã lưu đánh giá riêng cho V' + sel('video').n);
      break;
    }

    case 'download':
    case 'json':
      download(n ? d.items[n - 1] : sel(activeKey()), a === 'json');
      break;
    case 'rewrite':
      editRequest();
      break;
    case 'expand':
      openReader();
      break;
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-act]');
  if (b) act(b.dataset.act);
});
document.addEventListener('input', (e) => {
  let t = e.target;
  if (dialog.contains(t)) return;
  if (!draft) return;
  if (t.dataset.shot != null) draft.shots[+t.dataset.shot] = t.value;
  if (t.matches('.controls .prompt')) editPrompt(t);
  else if (t.dataset.field) draft[t.dataset.field] = t.value;
});
document.addEventListener('change', (e) => {
  if (dialog.contains(e.target)) return;
  if (step === 4 && ['duration', 'ratio'].includes(e.target.dataset.field)) {
    const dur = +draft.duration || 12;
    let i = 0;
    draft.prompt = draft.prompt
      .replace(
        /\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/g,
        () => +((i * dur) / 4).toFixed(2) + '–' + +((++i * dur) / 4).toFixed(2) + 's  ',
      )
      .replace(/^(?:[0-9]+:[0-9]+|auto) · [0-9]+s · /m, (draft.ratio || 'auto') + ' · ' + dur + 's · ');
    render(false);
  }
});
dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.querySelectorAll('video').forEach((el) => el.pause());
});
window.addEventListener('hashchange', () => go(Math.max(0, route.indexOf(location.hash.slice(1)))));
