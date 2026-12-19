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
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { compareBodies, fpsOf, listRow, pieceView } from './studio-model.js';
import { createStudioData, watchPlanSaved } from './studio-data.js';
import { createDeck } from './deck.js';
import { segmentInspector, timelineInspector } from './studio-inspector.js';
import { bindStudioKeys } from './studio-keys.js';
import { createStudioEdit } from './studio-edit.js';
import { openAddSegment } from './add-segment-dialog.js';
import { openHookPicker } from './hook-picker.js';
import { openExport } from './export-dialog.js';
import { renderCheckButton } from './render-check.js';
import { registerStudioCommands } from './studio-commands.js';
import { createStudioPanel } from './studio-panel.js';
import { compareLocked, compareView } from './compare-view.js';
import { studioTool, timelineToolbar } from './timeline-toolbar.js';
import { openShortcutSheet } from '../../components/ui/shortcut-sheet.js';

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

export function renderStudio(ctx, { id } = {}) {
  const { jobs, inspector, prefs } = ctx;
  const data = createStudioData({ api });
  const title = h('div.st-heading');
  const actions = h('div.st-actions');
  const body = h('div.st-body', {}, skeleton({ rows: 6 }));
  const el = h('div.sheet.studio', {}, [h('header.sheet__head.st-head', {}, [title, actions]), body]);

  let model = null;
  let current = null;
  let decks = [];
  let compare = false;
  // Piece đang chọn trên timeline đang sửa (-1: không chọn)
  let sel = -1;
  let mainEditor = null;

  const list = dataTable({ columns: listColumns(), getKey: (r) => r.name, labelKey: 'studio.listLabel', class: 'st-list', onSelect: (r) => open(r.name) });
  const compareBtn = button({ variant: 'secondary', size: 'sm', icon: 'Columns2', labelKey: 'studio.compare', class: 'st-compare', 'aria-label': t('studio.compare'), dataset: { i18nAttr: 'aria-label:studio.compare' }, onClick: () => setCompare(!compare) });
  let cmp = null;
  const renderTarget = () => (model && current && !compare ? { jobId: model.job.jobId, name: current } : null);
  const renderBtn = renderCheckButton({ target: renderTarget, events: ctx.events });
  const top = h('div.st-top');
  const tracks = h('div.st-tracks');
  const panel = createStudioPanel({
    jobId: () => model.job.jobId,
    fps: () => fpsOf(model.plan.fps),
    seek: (sec) => decks[0]?.player.seek(sec),
    position: () => decks[0]?.position ?? 0,
    actions: () => (editing() ? edit.actions : null),
    onMarkers: () => decks[0]?.timeline.redraw(),
  });
  const keysBtn = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Keyboard', tooltipKey: 'studio.shortcuts', class: 'st-keys-btn', onClick: () => openShortcutSheet({ screen: 'studio' }) });
  const toolbar = timelineToolbar({
    onJump: (sec) => decks[0]?.player.seek(sec),
    onMarker: () => panel.addMarker(),
    position: () => decks[0]?.position ?? 0,
    fps: () => fpsOf(model.plan.fps),
    len: () => find(current)?.len ?? 0,
  });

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
    // Inspector đang đóng thì mở ra, không thì bấm "Xem trong Chi tiết" như không có gì
    openErrors: () => {
      if (prefs && !prefs.get().inspectorOpen) prefs.set({ inspectorOpen: true });
      showInspector(find(current));
    },
    openAdd: () => openAddSegment({ model, edit: edit.actions.edit, timeline: find(current), selectedPath: find(current)?.pieces?.[sel]?.path, onInsert: (seg) => edit.actions.insert(seg) }),
    openHook: (tl) => openHookPicker({ model, edit: edit.actions.edit, timeline: tl, onPick: (seg, desc) => edit.actions.replaceHook(tl, seg, desc) }),
    openExport: () => openExport({ model, jobs, flush: () => edit.flush(), current: compare ? null : current }),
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
    panel.setSelection(sel);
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
    panel.setTimeline(tl);
    syncMarks(tl);
    selectPiece(Math.min(sel, (tl.pieces?.length ?? 0) - 1));
  }

  function clearDecks() {
    decks.forEach((d) => d.destroy());
    decks = [];
  }

  // i: thứ tự bàn xem khi so sánh (timeline dưới không có thước: hai timeline chung một thước ở trên)
  function makeDeck(tl, compact, sharedLen = null, i = 0) {
    const deck = createDeck({
      data, jobId: model.job.jobId, fps: fpsOf(model.plan.fps), episodes: model.episodes, compact, burned: model.job.subSource === 'burned',
      // Đọc model mới nhất: tập vừa chèn khi sửa cũng có đường dẫn
      files: () => Object.fromEntries(Object.entries(model.plan.clips).map(([c, v]) => [c, v.path])),
      editor: compact ? null : mainEditor,
      onSelect: (t, i) => {
        if (!compact) {
          sel = i;
          panel.setSelection(i);
        }
        showInspector(t, i);
      },
      onSeekAll: compact ? (sec, { scrub, from }) => compareLocked() && decks.forEach((d) => d !== from && (scrub ? d.player.scrub(sec) : d.player.seek(sec))) : null,
      // So sánh hai body: không có hook nên bỏ track Hook; timeline dưới bỏ thước (chung thước với trên)
      trackIds: compact ? (i === 0 ? ['ruler', 'body', 'sub'] : ['body', 'sub']) : undefined,
      onView: compact ? (z, x) => decks.forEach((d, j) => j !== i && d.timeline.syncView(z, x)) : null,
      // Câu thoại đang phát hiện to bên cạnh player để soát sub nhanh
      onTime: compact ? null : (sec) => panel.setTime(sec),
      tools: compact ? null : {
        toolbar: toolbar.el, tool: studioTool, markers: () => panel.markers(),
        onBlade: (at) => { decks[0].player.seek(at); edit.actions.cutAt(at); },
      },
    });
    deck.show(tl, meta(tl), { sharedLen });
    return deck;
  }

  function layout() {
    clearDecks();
    const pair = compare ? compareBodies(model.timelines) : null;
    if (pair) {
      const longest = Math.max(...pair.map((t) => t.len));
      decks = pair.map((tl, i) => makeDeck(tl, true, longest, i));
      cmp = compareView({ pair, decks, togglePlay });
      body.classList.add('is-compare');
      top.replaceChildren(cmp.top);
      tracks.replaceChildren(cmp.tracks);
      showInspector(pair[0]);
    } else {
      const tl = find(current);
      sel = -1;
      mainEditor = edit.active ? edit.editor() : null;
      decks = [makeDeck(tl, false)];
      syncMarks(tl);
      panel.setTimeline(tl);
      cmp = null;
      body.classList.remove('is-compare');
      top.replaceChildren(decks[0].el, panel.el);
      tracks.replaceChildren(decks[0].timelineEl);
      showInspector(tl);
    }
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
    cmp?.syncPlaying(!playing);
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
      editing() ? tb.errPanel : null,
      // F20: phim sub cứng không xuất SRT → không có nút chia dòng sub
      editing() && model?.job.subSource !== 'burned' ? tb.sub : null,
      canCompare ? compareBtn : null,
      model && !compare ? renderBtn : null,
      model ? keysBtn : null,
      edit.active ? tb.more : null,
      edit.active ? tb.exportBtn : null,
    ].filter(Boolean));
  }

  function renderReview() {
    const errs = (model.result?.errors ?? []).filter((e) => e.level !== 'warning');
    body.replaceChildren(h('div.st-review', {}, [
      alert({ tone: 'warn', titleKey: model.buildError ? 'studio.buildError' : 'studio.noPlan', body: h('div', {}, [
        model.buildError ? h('p.mono', {}, model.buildError) : null,
        errs.length ? h('ul.st-notes', {}, errs.slice(0, 8).map((e) => h('li', {}, e.message ?? e.rule))) : null,
      ]) }),
      button({ variant: 'secondary', labelKey: 'studio.openQueue', icon: 'ListTodo', onClick: () => navigate('queue', { id: model.job.jobId }) }),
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
    tools: () => (compare || !model ? null : { setTool: toolbar.setTool, toggleSnap: toolbar.toggleSnap, addMarker: () => panel.addMarker() }),
  });
  // Rời màn: dừng video, bỏ nghe SSE preview
  const onLeave = () => setTimeout(() => {
    if (el.isConnected) return;
    edit.flush();
    clearDecks();
    removeEventListener('hashchange', onLeave);
  });
  addEventListener('hashchange', onLeave);

  watchPlanSaved({ el, events: ctx.events, model: () => model, busy: (rev) => edit.hasPending() || edit.isOwnRev(rev), reload: load });

  registerStudioCommands({
    el, target: renderTarget, events: ctx.events,
    scenario: () => find(current)?.summary?.scenario ?? null,
    canExport: () => edit.active,
    openExport: () => openExport({ model, jobs, flush: () => edit.flush(), current: compare ? null : current }),
  });

  if (id) load(id);
  else pickJob();
  return el;
}
