// S4 · Studio kết quả (#/studio/:jobId): danh sách B1/B2 + creative bên trái, player preview 540p có sub,
// timeline (Hook / Body / Sub / Sóng âm), so sánh B1 | B2, Inspector đoạn đang chọn (F08).
// Sửa plan, QA, Xuất (F09): studio-edit.js; so sánh B1 | B2 chỉ xem.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { formatDuration } from '../../lib/format.js';
import { navigate, toHash } from '../../router.js';
import { alert, loadError } from '../../components/ui/alert.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { dataTable } from '../../components/ui/data-table.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { kbd } from '../../components/ui/kbd.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { compareBodies, cueAt, fpsOf, listRow, pieceView } from './studio-model.js';
import { createStudioData } from './studio-data.js';
import { createDeck } from './deck.js';
import { segmentInspector, timelineInspector } from './studio-inspector.js';
import { bindStudioKeys } from './studio-keys.js';
import { createStudioEdit } from './studio-edit.js';
import { openAddSegment } from './add-segment-dialog.js';
import { openHookPicker } from './hook-picker.js';
import { openExport } from './export-dialog.js';
import { renderCheckButton } from './render-check.js';
import { registerStudioCommands } from './studio-commands.js';

const memory = { byJob: {} };

// Hook Lab "Mở trong Studio": mở job ở đúng creative (hook nằm ở đầu timeline)
export function focusStudio(jobId, name) {
  memory.byJob[jobId] = name;
}
const PICKABLE = ['done', 'review'];

function listColumns() {
  return [
    { id: 'tag', labelKey: 'studio.col.type', class: 'st-col-tag', render: (r) => (r.kind === 'body' ? h('span.st-tag.mono', {}, r.tag) : badge({ tone: r.tag })) },
    {
      id: 'name',
      labelKey: 'studio.col.timeline',
      render: (r) => h('div.st-name', {}, [h('span.st-name__title.mono', { title: r.name }, r.name), r.scenario ? h('span.st-name__sub', { title: r.scenario }, r.scenario) : i18nText('studio.bodyShared', 'span', { class: 'st-name__sub' })]),
    },
    { id: 'len', labelKey: 'studio.col.length', align: 'end', render: (r) => h('span.mono', {}, formatDuration(r.len)) },
  ];
}

const KEYS = [['Space', 'studio.key.play'], ['J K L', 'studio.key.jkl'], ['↑ ↓', 'studio.key.cut'], ['← →', 'studio.key.frame'], ['⌘ + −', 'studio.key.zoom']];

export function renderStudio(ctx, { id } = {}) {
  const { jobs, inspector } = ctx;
  const data = createStudioData({ api });
  const title = h('div.st-heading');
  const actions = h('div.st-actions');
  const body = h('div.st-body', {}, skeleton({ rows: 6 }));
  const el = h('div.sheet.studio', {}, [h('header.sheet__head.st-head', {}, [title, actions]), body]);

  let model = null;
  let current = null;
  let decks = [];
  let compare = false;
  let liveCue = null;
  // Piece đang chọn trên timeline đang sửa (-1: không chọn)
  let sel = -1;
  let mainEditor = null;

  const list = dataTable({ columns: listColumns(), getKey: (r) => r.name, labelKey: 'studio.listLabel', class: 'st-list', onSelect: (r) => open(r.name) });
  const compareBtn = button({ variant: 'secondary', size: 'sm', icon: 'Columns2', labelKey: 'studio.compare', class: 'st-compare', 'aria-label': t('studio.compare'), dataset: { i18nAttr: 'aria-label:studio.compare' }, onClick: () => setCompare(!compare) });
  const playBoth = button({ variant: 'secondary', size: 'sm', icon: 'Play', labelKey: 'studio.playBoth', onClick: () => togglePlay() });
  const renderTarget = () => (model && current && !compare ? { jobId: model.job.jobId, name: current } : null);
  const renderBtn = renderCheckButton({ target: renderTarget, events: ctx.events });
  const top = h('div.st-top');
  const tracks = h('div.st-tracks');
  const now = h('div.st-now');

  const find = (name) => model.timelines.find((t) => t.name === name);
  const meta = (tl) => ({ name: tl.name, type: tl.type ?? null });
  const editing = () => edit.active && !compare;

  const edit = createStudioEdit({
    model: () => model,
    timeline: () => (compare ? null : find(current)),
    deck: () => (compare ? null : decks[0]),
    selected: () => sel,
    select: (i) => selectPiece(i),
    applyModel,
    openErrors: () => showInspector(find(current)),
    openAdd: () => openAddSegment({ model, edit: edit.actions.edit, timeline: find(current), selectedPath: find(current)?.pieces?.[sel]?.path, onInsert: (seg) => edit.actions.insert(seg) }),
    openHook: (tl) => openHookPicker({ model, edit: edit.actions.edit, timeline: tl, onPick: (seg, desc) => edit.actions.replaceHook(tl, seg, desc) }),
    openExport: () => openExport({ model, flush: () => edit.flush() }),
    seek: (sec) => decks[0]?.player.seek(sec),
    onQa: (name) => {
      if (compare || name !== current) return;
      syncMarks(find(current));
      if (sel < 0) showInspector(find(current));
    },
  });

  // compact (so sánh): i là đoạn đã gộp; đang sửa: i là piece
  function showInspector(tl, i = -1) {
    const ed = editing() ? edit.actions : null;
    if (i < 0) return inspector.setContent(timelineInspector(model, tl, ed));
    const seg = ed ? pieceView(tl, i) : tl.segments[i];
    inspector.setContent(seg ? segmentInspector(model, tl, seg, i, ed) : timelineInspector(model, tl, ed));
  }

  function selectPiece(i) {
    const tl = find(current);
    sel = tl?.pieces?.[i] ? i : -1;
    decks[0]?.selectSegment(sel);
    showInspector(tl, sel);
  }

  function syncMarks(tl) {
    mainEditor?.setMarks(edit.marksFor(tl));
    decks[0]?.timeline.redraw();
  }

  // Server trả plan đã dựng lại sau mỗi lần sửa: cùng timeline, giữ playhead/zoom/chọn
  function applyModel(m, renames) {
    model = m;
    if (renames?.has(current)) current = renames.get(current);
    const usable = model.timelines.filter((t) => t.segments);
    list.setRows(usable.map(listRow));
    if (!find(current)) current = usable[0]?.name;
    memory.byJob[model.job.jobId] = current;
    list.select(current, { notify: false });
    if (compare) return layout();
    const tl = find(current);
    decks[0].update(tl);
    nowPanel(tl);
    syncMarks(tl);
    selectPiece(Math.min(sel, (tl.pieces?.length ?? 0) - 1));
  }

  function nowPanel(tl) {
    liveCue = h('p.st-now__cue');
    now.replaceChildren(
      h('div.st-now__head', {}, [tl.kind === 'body' ? h('span.st-tag.mono', {}, tl.body) : badge({ tone: tl.type }), h('h2.st-now__name.mono', {}, tl.name)]),
      tl.summary?.scenario ? h('p.st-now__scenario', {}, tl.summary.scenario) : i18nText('studio.bodyShared', 'p', { class: 'st-now__scenario' }),
      h('dl.st-now__stats', {}, [
        h('div', {}, [i18nText('studio.insp.length', 'dt'), h('dd.mono', {}, formatDuration(tl.len))]),
        h('div', {}, [i18nText('studio.insp.cuts', 'dt'), h('dd.mono', {}, String(tl.segments.length))]),
        h('div', {}, [i18nText('studio.insp.cues', 'dt'), h('dd.mono', {}, String(tl.cues.length))]),
      ]),
      h('div.st-now__live', {}, [i18nText('studio.liveCue', 'span', { class: 'st-now__live-label' }), liveCue]),
      h('dl.st-keys', {}, KEYS.map(([k, key]) => h('div', {}, [h('dt', {}, kbd(k.split(' '))), i18nText(key, 'dd')]))),
    );
  }

  function clearDecks() {
    decks.forEach((d) => d.destroy());
    decks = [];
  }

  function makeDeck(tl, compact, sharedLen = null) {
    const deck = createDeck({
      data, jobId: model.job.jobId, fps: fpsOf(model.plan.fps), episodes: model.episodes, compact,
      // Đọc model mới nhất: tập vừa chèn khi sửa cũng có đường dẫn
      files: () => Object.fromEntries(Object.entries(model.plan.clips).map(([c, v]) => [c, v.path])),
      editor: compact ? null : mainEditor,
      onSelect: (t, i) => {
        if (!compact) sel = i;
        showInspector(t, i);
      },
      onSeekAll: compact ? (sec, { scrub, from }) => decks.forEach((d) => d !== from && (scrub ? d.player.scrub(sec) : d.player.seek(sec))) : null,
      // Câu thoại đang phát hiện to bên cạnh player để soát sub nhanh
      onTime: compact ? null : (sec) => { if (liveCue) liveCue.textContent = cueAt(tl, sec)?.t.replace(/\n/g, ' ') ?? ''; },
    });
    deck.show(tl, meta(tl), { sharedLen });
    return deck;
  }

  function layout() {
    clearDecks();
    const pair = compare ? compareBodies(model.timelines) : null;
    if (pair) {
      const longest = Math.max(...pair.map((t) => t.len));
      decks = pair.map((tl) => makeDeck(tl, true, longest));
      top.classList.add('is-compare');
      top.replaceChildren(...decks.map((d) => d.el));
      tracks.replaceChildren(...decks.map((d, i) => h('div.st-track-row', {}, [h('span.st-track-row__name.mono', {}, pair[i].name), d.timelineEl])));
      showInspector(pair[0]);
    } else {
      const tl = find(current);
      sel = -1;
      mainEditor = edit.active ? edit.editor() : null;
      decks = [makeDeck(tl, false)];
      syncMarks(tl);
      nowPanel(tl);
      top.classList.remove('is-compare');
      top.replaceChildren(decks[0].el, now);
      tracks.replaceChildren(decks[0].timelineEl);
      showInspector(tl);
    }
    playBoth.hidden = !pair;
    compareBtn.setAttribute('aria-pressed', String(Boolean(pair)));
    renderHead();
  }

  function open(name) {
    if (!model || (name === current && !compare && decks.length)) return;
    current = name;
    memory.byJob[model.job.jobId] = name;
    compare = false;
    list.select(name, { notify: false });
    layout();
  }

  function setCompare(on) {
    compare = on;
    list.el.classList.toggle('is-muted', on);
    layout();
  }

  function togglePlay() {
    const playing = decks.some((d) => d.player.playing);
    decks.forEach((d) => (playing ? d.player.pause() : d.player.play()));
  }

  function renderHead() {
    const j = model?.job;
    title.replaceChildren(i18nText('screens.studio.title', 'h1', { class: 'sheet__title' }), j ? h('span.st-heading__job', {}, [h('span', {}, j.title ?? ''), h('span.mono', {}, j.batch ?? '')]) : '');
    const canCompare = model && compareBodies(model.timelines);
    const tb = edit.toolbar;
    actions.replaceChildren(...[
      editing() ? tb.history : null,
      edit.active ? tb.status : null,
      editing() ? tb.errors : null,
      editing() ? tb.sub : null,
      canCompare ? playBoth : null,
      canCompare ? compareBtn : null,
      model && !compare ? renderBtn : null,
      edit.active ? tb.more : null,
      edit.active ? tb.exportBtn : null,
    ].filter(Boolean));
    playBoth.hidden = !compare;
  }

  function renderReview() {
    const errs = (model.result?.errors ?? []).filter((e) => e.level !== 'warning');
    body.replaceChildren(h('div.st-review', {}, [
      alert({ tone: 'warn', titleKey: model.buildError ? 'studio.buildError' : 'studio.noPlan', body: h('div', {}, [
        model.buildError ? h('p.mono', {}, model.buildError) : null,
        errs.length ? h('ul.st-notes', {}, errs.slice(0, 8).map((e) => h('li', {}, e.message ?? e.rule))) : null,
      ]) }),
      button({ variant: 'secondary', labelKey: 'studio.openQueue', icon: 'ListOrdered', onClick: () => navigate('queue', { id: model.job.jobId }) }),
    ]));
    inspector.setContent(null);
  }

  async function load(jobId) {
    try {
      model = await data.load(jobId);
    } catch (err) {
      model = null;
      renderHead();
      body.replaceChildren(err.code === 'JOB_NOT_FOUND'
        ? emptyState({ illustration: 'studio', titleKey: 'studio.notFoundTitle', bodyKey: 'studio.notFoundBody', actionKey: 'screens.studio.emptyAction', onAction: () => navigate('queue') })
        : loadError(() => load(jobId)));
      return;
    }
    edit.start(model);
    renderHead();
    const usable = model.timelines.filter((t) => t.segments);
    if (!usable.length) return renderReview();
    list.setRows(usable.map(listRow));
    const keep = usable.find((t) => t.name === memory.byJob[jobId]) ?? usable.find((t) => t.kind === 'output') ?? usable[0];
    body.replaceChildren(h('aside.st-side', {}, [
      model.result?.status === 'review' ? alert({ tone: 'warn', titleKey: 'studio.reviewNote' }) : null,
      h('div.st-list-wrap', {}, list.el),
    ]), top, tracks);
    current = null;
    open(keep.name);
  }

  // Không có id: mở job xong gần nhất; không có job nào → màn trống chỉ sang Hàng đợi
  async function pickJob() {
    if (!jobs.get().list) await jobs.load();
    const job = (jobs.get().list ?? []).find((j) => PICKABLE.includes(j.status));
    if (!job) {
      renderHead();
      inspector.setContent(null);
      return body.replaceChildren(emptyState({ illustration: 'studio', titleKey: 'screens.studio.emptyTitle', bodyKey: 'screens.studio.emptyBody', actionKey: 'screens.studio.emptyAction', onAction: () => navigate('queue') }));
    }
    history.replaceState(null, '', toHash('studio', { id: job.jobId }));
    return load(job.jobId);
  }

  bindStudioKeys(el, {
    decks: () => decks,
    toggle: togglePlay,
    edit: () => (editing() ? edit.keys() : null),
  });
  // Rời màn: dừng video, bỏ nghe SSE preview
  const onLeave = () => setTimeout(() => {
    if (el.isConnected) return;
    edit.flush();
    clearDecks();
    removeEventListener('hashchange', onLeave);
  });
  addEventListener('hashchange', onLeave);

  // Tab khác (hoặc Claude chạy lại) vừa lưu plan của job đang mở: chưa sửa dở thì tải lại im lặng;
  // đang sửa dở thì để phiên sửa báo xung đột như cũ (không ghi đè phần đang sửa)
  const offPlan = ctx.events?.on('plan-saved', ({ jobId, rev }) => {
    if (!el.isConnected) return offPlan?.();
    if (!model || model.job.jobId !== jobId || model.rev === rev || edit.hasPending()) return;
    load(jobId);
  });

  registerStudioCommands({
    el, target: renderTarget, events: ctx.events,
    scenario: () => find(current)?.summary?.scenario ?? null,
    canExport: () => edit.active,
    openExport: () => openExport({ model, flush: () => edit.flush() }),
  });

  if (id) load(id);
  else pickJob();
  return el;
}
