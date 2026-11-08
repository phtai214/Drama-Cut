// Tab Creative: bảng mọi creative của mọi batch như sheet lead. Thanh công cụ: tìm, lọc Phim / Tuần / Loại /
// Trạng thái (có số đếm), Copy cột Scenario, Xuất CSV (đúng các dòng đang xem). Chọn dòng → Inspector chi tiết.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { alert, loadError } from '../../components/ui/alert.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { dataTable } from '../../components/ui/data-table.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { facetedFilter, searchInput, tableToolbar } from '../../components/ui/table-toolbar.js';
import { creativeSummary } from './creative-summary.js';
import { CSV_COLUMNS, STATES, TYPES, typeOf, dateText, facetCounts, filmOptions, filterRows, isFiltering, rowState, scenarioColumn, sortRows, toCsv, weekOptions } from './creative-model.js';

const memory = { selected: null, sort: {}, filters: { q: '', films: new Set(), weeks: new Set(), types: new Set(), states: new Set() } };

const sub = (main, second) => h('span.rp-cell', {}, [h('span.rp-cell__main', { title: main }, main || '–'), second ? h('span.rp-cell__sub', { title: second }, second) : null]);

const COLUMNS = [
  { id: 'output', labelKey: 'reports.col.output', sortable: true, class: 'rp-col-output', render: (r) => sub(r.output, r.title) },
  // Dòng chỉ hook (F15): loại A/B lấy từ tên file, kèm chữ "hook" nhỏ
  { id: 'type', labelKey: 'reports.col.type', sortable: true, width: '72px', render: (r) => (typeOf(r) ? h('span.rp-type', {}, [badge({ tone: typeOf(r) }), r.hooksOnly ? i18nText('reports.state.hooksShort', 'span', { class: 'rp-type__tag' }) : null]) : '–') },
  { id: 'scenario', labelKey: 'reports.col.scenario', sortable: true, class: 'rp-col-scenario', render: (r) => h('span.rp-scenario', { title: r.scenario }, r.scenario || '–') },
  { id: 'body', labelKey: 'reports.col.body', class: 'is-opt', render: (r) => sub(r.body || '–', r.bodyEps.replace(/\s*\(.*\)$/, '')) },
  { id: 'hookEp', labelKey: 'reports.col.hookEp', class: 'is-opt', render: (r) => h('span.mono', {}, r.hookEp || '–') },
  // Một cột độ dài: timeline (số chính) + body (dòng phụ), để bảng vừa vùng làm việc 1280 khi Inspector mở
  {
    id: 'timelineLen', labelKey: 'reports.col.length', sortable: true, align: 'end', class: () => 'rp-col-mono',
    render: (r) => h('span.rp-cell.is-end', {}, [h('span.rp-cell__main', {}, r.timelineLen || '–'), r.bodyLen ? i18nText('reports.col.bodyOf', 'span', { class: 'rp-cell__sub' }, { len: r.bodyLen }) : null]),
  },
  {
    id: 'batch', labelKey: 'reports.col.batch', sortable: true, class: 'rp-col-batch', render: (r) => h('span.rp-cell', {}, [
      h('span.rp-cell__main.mono', {}, r.batch),
      // "Đã giao" là mặc định nên không ghi; chỉ hiện trạng thái khác (chưa xuất / chỉ hook)
      h('span.rp-cell__sub', {}, [h('span.mono', {}, dateText(r.date).slice(0, 5)), ...(rowState(r) === 'delivered' ? [] : [' · ', i18nText(`reports.state.${rowState(r)}`, 'span', { class: `rp-state rp-state--${rowState(r)}` })])]),
    ]),
  },
];

export function creativeTab({ reports, onInspect }) {
  const f = memory.filters;
  const search = searchInput({ placeholderKey: 'reports.search', onInput: (v) => { f.q = v; render(); } });
  search.input.value = f.q;
  const filters = {
    films: null,
    weeks: null,
    types: facetedFilter({ labelKey: 'reports.filter.type', options: TYPES.map((v) => ({ value: v, label: v })), onChange: (v) => { f.types = v; render(); } }),
    states: facetedFilter({ labelKey: 'reports.filter.state', options: STATES.map((v) => ({ value: v, labelKey: `reports.state.${v}` })), onChange: (v) => { f.states = v; render(); } }),
  };
  const filmSlot = h('span');
  const weekSlot = h('span');
  const copyBtn = button({ labelKey: 'reports.copyScenario', icon: 'Copy', onClick: () => copy() });
  const csvBtn = button({ labelKey: 'reports.exportCsv', icon: 'FileText', variant: 'primary', onClick: () => download() });
  const toolbar = tableToolbar({
    start: [search, filmSlot, weekSlot, filters.types, filters.states],
    end: [copyBtn, csvBtn],
    onReset: () => resetAll(),
  });
  function resetAll() {
    Object.assign(f, { q: '', films: new Set(), weeks: new Set(), types: new Set(), states: new Set() });
    search.input.value = '';
    Object.values(filters).forEach((x) => x?.reset());
    render();
  }

  const table = dataTable({
    columns: COLUMNS,
    getKey: (r) => r.id,
    labelKey: 'reports.tabs.creative',
    class: 'rp-table',
    onSelect: (r) => { memory.selected = r.id; onInspect(r); },
    onSort: (s) => { memory.sort = s; table.setSort(s); render(); },
  });
  table.setSort(memory.sort);
  const issues = h('div.rp-issues');
  // Bấm một loại trên thanh A/B/C: bật / tắt lọc loại đó
  const summary = creativeSummary({
    onType: (k) => {
      const next = new Set(f.types);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      filters.types.setValue([...next]);
    },
  });
  const body = h('div.rp-tab__body', {}, skeleton({ rows: 6 }));
  const el = h('div.rp-tab.rp-creative', {}, [body]);

  let sig = '';
  // Bộ lọc Phim / Tuần dựng theo dữ liệu (tên phim là dữ liệu, tuần hiện "T45 · 02/11")
  function syncDynamic(rows) {
    const films = filmOptions(rows);
    const weeks = weekOptions(rows);
    const next = JSON.stringify([films, weeks.map((w) => w.value)]);
    if (next === sig) return;
    sig = next;
    filters.films = facetedFilter({ labelKey: 'reports.filter.film', options: films, onChange: (v) => { f.films = v; render(); } });
    filters.weeks = facetedFilter({
      labelKey: 'reports.filter.week',
      options: weeks.map((w) => ({ value: w.value, label: t('reports.weekLabel', { n: w.week, d: `${String(w.start.getDate()).padStart(2, '0')}/${String(w.start.getMonth() + 1).padStart(2, '0')}` }) })),
      onChange: (v) => { f.weeks = v; render(); },
    });
    filmSlot.replaceChildren(filters.films);
    weekSlot.replaceChildren(filters.weeks);
  }

  let shown = [];
  function render() {
    const { rows, loading, error, issues: problems } = reports.get();
    if (error && !rows) return body.replaceChildren(loadError(() => reports.load()));
    if (!rows) return body.replaceChildren(loading ? skeleton({ rows: 6 }) : '');
    if (!rows.length) {
      onInspect(null);
      return body.replaceChildren(emptyState({ illustration: 'reports', titleKey: 'screens.reports.emptyTitle', bodyKey: 'screens.reports.emptyBody', actionKey: 'reports.emptyAction', actionIcon: 'Clapperboard', onAction: () => { location.hash = '#/queue'; } }));
    }
    syncDynamic(rows);
    shown = sortRows(filterRows(rows, f), memory.sort);
    const counts = facetCounts(rows, f);
    Object.entries(filters).forEach(([k, x]) => x?.setCounts(counts[k]));
    toolbar.setState({ filtering: isFiltering(f), shown: shown.length, total: rows.length });
    copyBtn.disabled = !shown.length;
    csvBtn.disabled = !shown.length;
    issues.replaceChildren(...(problems ?? []).map((p) => alert({ tone: 'warn', titleKey: `reports.issue.${p.code}`, titleVars: { batch: p.batch ?? '', title: p.title ?? '' } })));
    summary.update(shown, rows.length, f.types);
    if (!body.contains(table.el)) body.replaceChildren(issues, summary.el, toolbar, h('div.rp-scroll', {}, table.el));
    table.setRows(shown, { empty: h('div.rp-empty-row', {}, [i18nText('reports.noMatch'), button({ labelKey: 'table.reset', variant: 'ghost', size: 'sm', onClick: resetAll })]) });
    const keep = shown.find((r) => r.id === memory.selected) ?? shown[0];
    if (keep) table.select(keep.id);
    else onInspect(null);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(scenarioColumn(shown));
      toast({ messageKey: 'reports.copied', messageVars: { n: shown.length }, tone: 'ok', duration: 2500 });
    } catch {
      toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
    }
  }

  function download() {
    const csv = toCsv(shown, CSV_COLUMNS.map((c) => t(`reports.csv.${c}`)));
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `DramaCut_Creative_${dateText(new Date().toISOString()).replace(/\//g, '')}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast({ messageKey: 'reports.csvSaved', messageVars: { n: shown.length }, tone: 'ok', duration: 2500 });
  }

  return { el, render };
}
