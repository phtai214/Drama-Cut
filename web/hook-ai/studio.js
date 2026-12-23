steps.push('Đa luồng');
icons.push('layout-grid');
route.push('batch');
if (location.hash === '#batch') step = 5;
state.efforts ??= ['medium', 'medium', 'medium'];
state.count ??= 4;
state.group ??= [0, 1, 2, 3];
state.parallel ??= 3;
state.jobs ??= [];
state.prefs ??= ['Gemini 4 Carbon', 'GPT-6.3 Astra', 'Gemini 4 Neon'];
const within = (i, fn) => {
  let prev = state.h;
  try {
    state.h = i;
    return fn();
  } finally {
    state.h = prev;
  }
};
const forHook = (i, k) => within(i, () => set(k).pending || sel(k));
const num = (i) => String(i + 1).padStart(2, '0');
const brands = {
  Bytedance: 'bytedance-color',
  Kling: 'kling-color',
  Meta: 'meta-color',
  Higgsfield: 'higgsfield',
  'Black Forest Labs': 'flux',
  xAI: 'grok',
  Hailuo: 'hailuo-color',
  MiniMax: 'minimax-color',
  Wan: 'alibaba-color',
  topaz: 'topazlabs',
  'Happy Horse': 'happyhorse',
  Google: 'google-color',
  OpenAI: 'openai',
  Recraft: 'recraft',
  'Tongyi-MAI': 'alibaba-color',
  Ideogram: 'ideogram',
};
function logo(name) {
  return (
    '<img alt="" class="brandicon ' +
    (name.includes('color') || name === 'higgsfield' ? '' : 'monoLogo') +
    '" src="logos/' +
    name +
    (name === 'higgsfield' ? '.png' : '.svg') +
    '">'
  );
}
// Product marks win over the provider, because many Higgsfield tools list no provider at all.
const productMarks = [
  [/nano_banana/, 'nanobanana-color'],
  [/^gemini/, 'gemini-color'],
  [/^topaz/, 'topazlabs'],
  [/^kling/, 'kling-color'],
  [/^(bytedance|seed(ance|ream))/, 'bytedance-color'],
  [/^happy_wan/, 'hf-happy-wan'],
  [/^wan/, 'wan-color'],
  [/^magi_/, 'hf-magi-2'],
  [/soul|^auto$/, 'higgsfield'],
];
const toolIcons = [
  [/upscale/, 'image-upscale'],
  [/background|sam_3/, 'eraser'],
  [/deflicker/, 'sun-medium'],
  [/outpaint/, 'expand'],
  [/fps/, 'gauge'],
  [/depth/, 'layers'],
  [/sprite/, 'grid-3x3'],
  [/voice|dubb|sync/, 'audio-lines'],
  [/reframe/, 'crop'],
  [/draw/, 'pencil'],
];
const markFor = (list, id) => list.find(([pattern]) => pattern.test(id))?.[1];
function emblem(m) {
  const id = m.id || '',
    mark = markFor(productMarks, id) || brands[m.provider_name];
  return '<span class="emblem">' + (mark ? logo(mark) : ico(markFor(toolIcons, id) || 'wand-sparkles')) + '</span>';
}
const wIcon = (x) => logo(x.startsWith('GPT') ? 'openai' : 'gemini-color');
function writer(label = 'Model viết kịch bản') {
  return (
    '<div class="field grow"><span>' +
    label +
    '</span><button class="model writer" data-act="writer">' +
    wIcon(draft.writer) +
    '<b class="grow">' +
    esc(draft.writer) +
    '</b>' +
    effortBadge(draft.effort) +
    ico('chevron-down') +
    '</button></div>'
  );
}
function writerMenu(slot) {
  chooseWriter(slot);
}
function head() {
  flowHeader();
  const crumb =
    step === 0
      ? 'Nguồn trên máy'
      : step < 2
        ? state.film
          ? 'Trên máy'
          : 'Dự án mẫu'
        : step === 5
          ? 'Đa luồng'
          : step === 2
            ? 'Ý tưởng'
            : sel('script').title;
  return (
    '<div class="bar crumb"><div class="row">' +
    ico('film') +
    '<b>' +
    esc(step === 0 ? 'Dự án' : state.film?.name || 'Dự án') +
    '</b>' +
    ico('chevron-right') +
    '<span class="muted">' +
    esc(crumb) +
    '</span>' +
    (step === 3 || step === 4
      ? '<select aria-label="Chuyển hook" id="branch">' +
        visibleIds()
          .map(
            (i) =>
              '<option value="' +
              i +
              '" data-note="' +
              esc(state.film.hooks[i].title) +
              '" ' +
              (state.h === i ? 'selected' : '') +
              '>Hook ' +
              num(i) +
              '</option>',
          )
          .join('') +
        '</select>'
      : '') +
    '</div><div class="row"><span id="taskSlot">' +
    taskPill() +
    '</span>' +
    (step === 5
      ? '<span id="boardTotal"></span>'
      : step === 0 || (step === 2 && (!state.film.hooks.length || state.film.showPitches))
        ? ''
        : sourceStatus() +
          btn('Lưu bản mới', 'save', 'save', 'mini saveAction') +
          btn('Lịch sử · ' + (set().items.length - (set().removed?.length || 0)), 'hist', 'history', 'ghost')) +
    '</div></div>'
  );
}
function upgrade() {
  if (step === 0) {
    bindSource();
    return;
  }
  if (step === 2) {
    sizeRoom();
    if ($('#syncNotice'))
      $('[data-act=retrySync]').disabled = syncPending(draft) || !Object.keys(draft.unpaired || {}).length;
    if (state.film.hooks.length && issuesScript(draft)) statusRoom();
    return;
  }
  if (step >= 3) {
    const el = $('.controls [data-act=writer]');
    el.innerHTML = wIcon(draft.writer) + esc(draft.writer) + effortBadge(draft.effort) + ico('chevron-down');
    if (draft.instruction)
      $('.controls .spacer').insertAdjacentHTML(
        'beforebegin',
        '<small class="note">Yêu cầu · ' + esc(draft.instruction) + '</small>',
      );
  }
}
function special(action) {
  const [a, s, z] = action.split(':'),
    i = +s,
    v = draft;
  if (
    liveAction(a, s) ||
    referenceAction(a, s, z) ||
    photoAction(a, s, z) ||
    browseAct(a, s) ||
    linkAct(a, s, z) ||
    effortAct(a, s, z) ||
    workAction(a, s, z) ||
    beatAction(a, s, z) ||
    flowAction(a, s) ||
    taskAction(a, s) ||
    roomAction(a, s, z) ||
    readerAction(a, s) ||
    energyAct(a) ||
    failAction(a, s) ||
    usageAction(a, s) ||
    flowGuideAction(a, s) ||
    quotaAct(a, s) ||
    promptAction(a, s) ||
    guideAct(a, s) ||
    directorAct(a, s)
  )
    return true;
  if (a === 'go') {
    dialog.close();
    go(i);
    return true;
  }
  if (a === 'connect') {
    connections();
    return true;
  }
  if (a === 'pref') {
    writerMenu(i);
    return true;
  }
  if (a === 'writer') {
    writerMenu(null);
    return true;
  }
  if (a === 'setwriter') {
    if (s === 'null') v.writer = z;
    else state.prefs[i] = z;
    save();
    if (s === 'null') {
      dialog.close();
      render(false);
    } else connections();
    return true;
  }
  if (a === 'close') {
    dialog.close();
    return true;
  }
  if (a === 'mark' || a === 'all') {
    state.group =
      a === 'all'
        ? state.group.length === state.count
          ? []
          : visibleIds()
        : state.group.includes(i)
          ? state.group.filter((x) => x !== i)
          : [...state.group, i].sort();
    if (step === 5) renderBoard();
    else render(false);
    return true;
  }
  if (a === 'regen') {
    generateMedia();
    return true;
  }
  if (step === 5) {
    boardAction(a, i, z);
    return true;
  }
  return false;
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'branch') {
    keep();
    state.h = +e.target.value;
    render();
  }
  if (e.target.id === 'parallel') {
    state.parallel = +e.target.value;
    save();
    pump();
  }
});
