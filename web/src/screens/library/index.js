// S1 · Thư viện (#/library): bảng phim kiểu Sổ dựng + thanh lọc (shadcn), Inspector chi tiết, nền poster mờ.
import { h } from '../../lib/dom.js';
import { cacheUrl } from '../../lib/format.js';
import { watch } from '../../lib/watch.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { dataTable } from '../../components/ui/data-table.js';
import { searchInput, facetedFilter, tableToolbar } from '../../components/ui/table-toolbar.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { loadError } from '../../components/ui/alert.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { libraryRows, filterRows, sortRows, facetCounts } from './library-model.js';
import { libraryColumns } from './library-columns.js';
import { seriesInspector, quotaInspector, missingInspector } from './library-inspector.js';
import { defineShortcut } from '../../lib/shortcuts.js';
import { takeIntent } from '../../components/shell/app-commands.js';
import { withButton, failToast } from './series-actions.js';
import { openAddSeries } from './add-series-dialog.js';
import { upsertQuota, removeQuota, findQuota } from './quota-model.js';
import { quotaDone, seriesBatches } from '../../state/reports.js';

// Số creative đã giao theo chỉ tiêu + batch đã giao gần nhất (Báo cáo, F11)
const withReports = (rows, rep) => rows.map((r) => ({
  ...r,
  made: r.quota != null ? quotaDone(rep?.rows, { seriesId: r.id, title: r.quotaTitle ?? r.title }) : null,
  batches: r.id ? seriesBatches(rep?.batches, r.id) : null,
}));
import { scanStrip } from './scan-strip.js';
import { confirmClearCache } from './clear-cache-dialog.js';
import { segmented } from '../../components/ui/segmented.js';
import { getLang } from '../../lib/i18n.js';
import { libraryGallery } from './library-gallery.js';
import { dashboardKpis } from './dashboard-kpis.js';
import { dashboardQuota } from './dashboard-quota.js';
import { dashboardActivity } from './dashboard-activity.js';
import { continueCards } from './continue-cards.js';
import { activityItems } from './activity-model.js';
import { prefersReducedMotion, stagger } from '../../lib/motion.js';
import { continueRows, overviewStats } from './overview-model.js';

// Giữ lựa chọn khi quay lại màn (router dựng lại DOM mỗi lần)
// view: Bảng | Lưới poster (F13), nhớ qua reload ở trình duyệt
const VIEW_KEY = 'dramacut.libraryView';
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'table'; } catch { return 'table'; } };
const runningIds = (list) => new Set((list ?? []).filter((j) => j.status === 'running').map((j) => j.jobId));
const memory = { selected: null, sort: {}, query: '', view: readView() };

export function renderLibrary(ctx) {
  const { series, prefs, inspector, backdrop, reports, jobs } = ctx;
  const filters = { query: memory.query, kinds: new Set(), flags: new Set() };
  const details = new Map();
  let rows = [];

  const actions = {
    open: (row) => navigate('wizard', { id: row.id }),
    rescan: (row, btn) => withButton(btn, async () => {
      await series.scan({ videoDir: row.videoDir });
      details.delete(row.key);
      toast({ messageKey: 'library.rescanned', tone: 'ok' });
    }),
    remove: (row) => series.remove(row.videoDir).then(() => toast({ messageKey: 'library.removed', tone: 'ok' }), failToast),
    clearCache: (row) => confirmClearCache(row, () => series.clearCache(row.id).then(() => {
      details.delete(row.key);
      toast({ messageKey: 'library.cacheCleared', tone: 'ok' });
    })),
    // Hàng chỉ tiêu chưa có folder: mở hộp thoại với tên + số có sẵn, folder trùng tên được chọn sẵn
    scanForQuota: (row) => openAddSeries(ctx, { title: row.title, target: row.quota }, select),
    setQuota(row, target) {
      const quotas = prefs.get().quotas;
      const title = findQuota(quotas, { seriesId: row.id, title: row.quotaTitle ?? row.title })?.title ?? row.title;
      prefs.set({ quotas: upsertQuota(quotas, { title, target, seriesId: row.id ?? null }) });
    },
    removeQuota(row) {
      const quotas = prefs.get().quotas;
      const q = findQuota(quotas, { seriesId: row.id, title: row.quotaTitle ?? row.title });
      if (q) prefs.set({ quotas: removeQuota(quotas, q) });
    },
  };

  const select = (key) => {
    memory.selected = key;
    render();
  };
  const gallery = libraryGallery({ onSelect: (r) => { gallery.select(r.key); showInspector(r); }, onOpen: (r) => actions.open(r) });
  const viewToggle = segmented({
    labelKey: 'library.view.label', size: 'sm', value: memory.view,
    options: [{ value: 'table', labelKey: 'library.view.table' }, { value: 'grid', labelKey: 'library.view.grid' }],
    onChange: (v) => {
      memory.view = v;
      try { localStorage.setItem(VIEW_KEY, v); } catch { /* chế độ riêng tư */ }
      render();
    },
  });
  const top = h('div.dash');
  // Trace góp ý 07/11/2026: "Tất cả phim" lên ngay dưới KPI (thêm series nhanh), chỉ tiêu / hoạt động / tiếp tục làm xuống dưới
  const bottom = h('div.dash.dash--after');
  const allHead = h('header.dash-section__head', {}, i18nText('library.dash.all', 'h2', { class: 'dash-section__title' }));
  const addSeries = () => openAddSeries(ctx, {}, select);
  // Phím N mở hộp thoại khi đang ở Thư viện (⌘N là của trình duyệt)
  defineShortcut({ id: 'add-series', combo: 'n', group: 'library', labelKey: 'shortcuts.addSeries', when: () => el.isConnected && !document.querySelector('dialog[open]'), run: addSeries });
  // Palette "Thêm series" từ màn khác: sang Thư viện rồi mở hộp thoại; đang ở Thư viện thì mở ngay
  const onIntent = () => {
    if (!el.isConnected) return removeEventListener('dramacut:intent', onIntent);
    if (takeIntent('add-series')) addSeries();
  };
  addEventListener('dramacut:intent', onIntent);
  setTimeout(onIntent);

  const posterOf = (row) => (row?.poster ? cacheUrl(row.videoDir, row.poster) : null);

  async function showInspector(row) {
    memory.selected = row.key;
    backdrop.set(posterOf(row));
    if (row.state === 'quota') return inspector.setContent(quotaInspector(row, actions));
    if (row.state !== 'ready') return inspector.setContent(missingInspector(row, actions));
    const cached = details.get(row.key);
    const fresh = cached?.scannedAt === row.scannedAt && cached?.poster === row.poster;
    inspector.setContent(seriesInspector(row, fresh ? cached : null, actions));
    if (fresh) return;
    try {
      const detail = await series.detail(row.id);
      details.set(row.key, detail);
      if (memory.selected === row.key) inspector.setContent(seriesInspector(row, detail, actions));
    } catch (err) {
      failToast(err);
    }
  }

  const table = dataTable({
    columns: libraryColumns(actions),
    getKey: (r) => r.key,
    labelKey: 'library.tableLabel',
    onSelect: showInspector,
    onOpen: (r) => (r.state === 'ready' ? actions.open(r) : showInspector(r)),
    onSort: (s) => {
      memory.sort = s;
      render();
    },
  });
  table.setSort(memory.sort);

  // Rê chuột lên hàng: nền đổi theo poster phim đó; rời bảng thì về phim đang chọn
  table.el.addEventListener('pointerover', (e) => {
    const key = e.target.closest('tr[data-key]')?.dataset.key;
    if (key) backdrop.set(posterOf(rows.find((r) => r.key === key)));
  });
  table.el.addEventListener('pointerleave', () => backdrop.set(posterOf(rows.find((r) => r.key === memory.selected))));

  const search = searchInput({ placeholderKey: 'library.search', onInput: (q) => { filters.query = memory.query = q; render(); } });
  search.input.value = memory.query;
  const kindFilter = facetedFilter({ labelKey: 'library.filter.kind', options: [{ value: 'original', labelKey: 'series.kind.original' }, { value: 'supplied', labelKey: 'series.kind.supplied' }], onChange: (v) => { filters.kinds = v; render(); } });
  const flagFilter = facetedFilter({ labelKey: 'library.filter.state', options: ['needsQuota', 'warnings', 'unscanned'].map((v) => ({ value: v, labelKey: `library.filter.${v}` })), onChange: (v) => { filters.flags = v; render(); } });
  const toolbar = tableToolbar({
    start: [search, kindFilter, flagFilter],
    end: [viewToggle, button({ labelKey: 'library.addSeries', variant: 'primary', icon: 'Plus', onClick: addSeries })],
    onReset: () => {
      filters.query = memory.query = '';
      search.input.value = '';
      filters.kinds = new Set();
      filters.flags = new Set();
      kindFilter.reset();
      flagFilter.reset();
      render();
    },
  });

  const count = h('span.sheet__count.mono');
  const strip = scanStrip(series);
  const body = h('div.lib-body');

  function render() {
    const { list, loading, error } = series.get();
    const all = withReports(libraryRows(list ?? [], prefs.get().quotas), reports?.get());
    count.textContent = list ? String(all.length) : '';
    const counts = facetCounts(all);
    kindFilter.setCounts(counts.kinds);
    flagFilter.setCounts(counts.flags);

    renderTop(all);
    if (error && !list) return body.replaceChildren(loadError(() => series.load()));
    if (!list) return body.replaceChildren(loading ? skeleton({ rows: 4 }) : '');
    if (!all.length) {
      toolbar.hidden = true;
      return body.replaceChildren(emptyState({ illustration: 'library', titleKey: 'library.emptyTitle', bodyKey: 'library.emptyBody', actionKey: 'library.addSeries', actionIcon: 'Plus', onAction: addSeries }));
    }
    toolbar.hidden = false;
    rows = sortRows(filterRows(all, filters), memory.sort);
    const filtering = Boolean(filters.query || filters.kinds.size || filters.flags.size);
    toolbar.setState({ filtering, shown: rows.length, total: all.length });
    const keep = rows.find((r) => r.key === memory.selected) ?? rows[0];
    if (memory.view === 'grid') {
      gallery.setRows(rows, keep?.key);
      body.replaceChildren(rows.length ? gallery.el : i18nText('library.noMatch', 'p', { class: 'lib-insp__muted' }));
    } else {
      table.setSort(memory.sort);
      table.setRows(rows, { empty: i18nText('library.noMatch', 'p', { class: 'lib-insp__muted' }) });
      if (!body.contains(table.el)) body.replaceChildren(h('div.lib-table', {}, table.el));
      if (keep) table.select(keep.key, { notify: false });
    }
    if (keep) showInspector(keep);
  }

  // Dashboard (F13 đợt 2, mẫu dashboard-01 shadcn): KPI → Chỉ tiêu theo phim | Hoạt động gần đây → Tiếp tục làm → bảng.
  // Chỉ dựng lại khi số liệu đổi (gõ tìm / lọc không làm số đếm chạy lại); khối vào so le ở lần đầu.
  let topSig = '';
  let entered = false;
  function renderTop(all) {
    const list = series.get().list;
    allHead.hidden = !list?.length;
    if (!list?.length) {
      topSig = '';
      bottom.replaceChildren();
      return top.replaceChildren();
    }
    const jobList = jobs?.get().list ?? [];
    const rep = reports?.get();
    const stats = overviewStats({ rows: all, reportRows: rep?.rows ?? null, quotas: prefs.get().quotas, jobs: jobList });
    const recent = continueRows(all, prefs.get().recentSeries, 3);
    const feed = activityItems({ jobs: jobList, batches: rep?.batches ?? [], series: list });
    const sig = JSON.stringify([stats, all.map((r) => [r.key, r.made, r.quota]), recent.map((r) => [r.key, r.poster]), feed, getLang()]);
    if (sig === topSig) return;
    topSig = sig;
    const kpis = dashboardKpis(stats, { onWarnings: () => focusTable({ flags: ['warnings'] }), onAnalyzed: () => focusTable({ sort: { id: 'analyzed', dir: 'asc' } }), onDelivered: () => navigate('reports') });
    const after = [
      h('div.dash-row', {}, [dashboardQuota(all, { onSelect: select }), dashboardActivity(feed, { onSelect: select })]),
      continueCards(recent, { jobs: jobList, onSelect: select, onOpen: actions.open }),
    ].filter(Boolean);
    top.replaceChildren(kpis);
    bottom.replaceChildren(...after);
    if (!entered) stagger([kpis, allHead, ...after]);
    entered = true;
  }

  const el = h('div.sheet.library', {}, [
    h('header.sheet__head', {}, [i18nText('screens.library.title', 'h1', { class: 'sheet__title' }), count]),
    top,
    allHead,
    toolbar,
    strip,
    body,
    bottom,
  ]);

  // Bấm thẻ KPI: lọc / sắp bảng rồi cuộn tới bảng, nháy viền bảng để mắt thấy chỗ vừa đổi
  function focusTable({ flags, sort }) {
    if (flags) flagFilter.setValue(flags);
    if (sort) {
      memory.sort = sort;
      render();
    }
    allHead.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    body.classList.remove('is-flash');
    requestAnimationFrame(() => body.classList.add('is-flash'));
  }

  // Chỉ vẽ lại khi danh sách đổi (không theo tiến độ quét)
  watch(series, el, (next, prev) => (next.list !== prev.list || next.error !== prev.error || next.loading !== prev.loading) && render());
  watch(prefs, el, (next, prev) => next.quotas !== prev.quotas && render());
  // Realtime: số tập đã phân tích / cảnh báo nằm trong danh sách phim → job vừa xong một bước (hết chạy) thì tải lại
  // danh sách; tiến độ job đổi thì chỉ vẽ lại phần dashboard
  let running = runningIds(jobs?.get().list);
  if (jobs) watch(jobs, el, (next, prev) => {
    if (next.list === prev.list) return;
    const now = runningIds(next.list);
    const finished = [...running].some((id) => !now.has(id));
    running = now;
    if (finished) series.load();
    else renderTop(withReports(libraryRows(series.get().list ?? [], prefs.get().quotas), reports?.get()));
  });
  // Số liệu báo cáo về muộn: chỉ vẽ lại khi số đã làm / batch của các phim thật sự đổi (không đóng menu, hộp thoại đang mở)
  let reportSig = '';
  const sigOf = () => JSON.stringify(withReports(libraryRows(series.get().list ?? [], prefs.get().quotas), reports.get()).map((r) => [r.key, r.made, r.batches?.count, r.batches?.latest?.batch]));
  if (reports) {
    reportSig = sigOf();
    watch(reports, el, (next, prev) => {
      if (next.rows === prev.rows) return;
      const sig = sigOf();
      if (sig !== reportSig) {
        reportSig = sig;
        render();
      }
    });
  }
  render();
  series.load();
  reports?.reloadSoon();
  return el;
}
