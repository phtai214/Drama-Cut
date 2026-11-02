// #/wizard chưa chọn phim: danh sách phim để tạo output, phim mở gần đây nhất lên đầu (settings.recentSeries),
// phim chưa mở lần nào xếp sau theo ngày quét. Bấm hoặc Enter mở bước 1 của phim đó.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { watch } from '../../lib/watch.js';
import { cacheUrl, formatDuration } from '../../lib/format.js';
import { matchScore } from '../../lib/fuzzy.js';
import { navigate } from '../../router.js';
import { dataTable } from '../../components/ui/data-table.js';
import { searchInput } from '../../components/ui/table-toolbar.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { findQuota } from '../library/quota-model.js';

// Phim đã quét (có folder) + lần mở gần nhất; mới nhất trước
export function pickerRows(list, recent) {
  const at = new Map(recent.map((r) => [r.id, r.at]));
  return list
    .filter((s) => s.id && !s.missing)
    .map((s) => ({ ...s, openedAt: at.get(s.id) ?? null }))
    .sort((a, b) => (b.openedAt ?? '').localeCompare(a.openedAt ?? '') || (b.scannedAt ?? '').localeCompare(a.scannedAt ?? ''));
}

// "2 giờ trước", "hôm qua"… theo ngôn ngữ đang chọn
function ago(iso) {
  if (!iso) return '–';
  // Đồng hồ lệch (mốc trong tương lai) thì coi như vừa xong
  const sec = Math.min(0, Math.round((new Date(iso).getTime() - Date.now()) / 1000));
  const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(sec) >= size) return rtf.format(Math.round(sec / size), unit);
  }
  return rtf.format(0, 'minute');
}

export function renderSeriesPicker({ series, prefs }) {
  let query = '';
  const name = (r) => h('div.lib-name', {}, [
    r.poster ? h('img.lib-poster', { src: cacheUrl(r.videoDir, r.poster), alt: '', loading: 'lazy' }) : h('span.lib-poster.is-empty', {}, icon('Clapperboard')),
    h('div.lib-name__text', {}, [h('span.lib-name__title', { title: r.title }, r.title), h('span.lib-name__sub', {}, [h('span.mono', {}, r.code), ' · ', i18nText(`series.kind.${r.kind}`)])]),
  ]);
  const table = dataTable({
    labelKey: 'wizard.pick.tableLabel',
    getKey: (r) => r.id,
    // Enter mở phim; ↑↓ chỉ di chuyển (không mở), bấm chuột mở luôn (bắt ở dưới)
    onOpen: (r) => navigate('wizard', { id: r.id }),
    columns: [
      { id: 'title', labelKey: 'library.col.series', class: 'is-grow', render: name },
      { id: 'episodes', labelKey: 'wizard.pick.episodes', align: 'end', render: (r) => h('span.mono', {}, String(r.episodes)) },
      { id: 'dur', labelKey: 'library.col.duration', align: 'end', class: 'is-opt', render: (r) => h('span.mono', {}, formatDuration(r.totalDur)) },
      { id: 'quota', labelKey: 'library.insp.quota', align: 'end', render: (r) => { const q = findQuota(prefs.get().quotas, { seriesId: r.id, title: r.title }); return q ? h('span.mono', {}, `0/${q.target}`) : '–'; } },
      { id: 'warn', labelKey: 'library.col.warnings', align: 'end', render: (r) => (r.warnings ? h('span.lib-warn', {}, [icon('TriangleAlert'), h('span.mono', {}, r.warnings)]) : h('span.map-status.is-ok', {}, icon('Check'))) },
      { id: 'opened', labelKey: 'wizard.pick.opened', align: 'end', render: (r) => h('span.pick-ago', { title: r.openedAt ?? '' }, ago(r.openedAt)) },
      { id: 'go', align: 'end', width: '40px', render: () => h('span.pick-go', {}, icon('ChevronRight')) },
    ],
  });

  table.el.addEventListener('click', (e) => {
    const key = e.target.closest('tr[data-key]')?.dataset.key;
    if (key) navigate('wizard', { id: key });
  });

  const body = h('div.pick-body');
  function render() {
    const { list } = series.get();
    if (!list) return body.replaceChildren(skeleton({ rows: 4 }));
    const rows = pickerRows(list, prefs.get().recentSeries).filter((r) => matchScore(query, r.title, r.code));
    if (!list.some((s) => s.id && !s.missing)) {
      return body.replaceChildren(emptyState({ illustration: 'library', titleKey: 'wizard.pick.emptyTitle', bodyKey: 'wizard.pick.emptyBody', actionKey: 'wizard.backToLibrary', onAction: () => navigate('library') }));
    }
    table.setRows(rows, { empty: i18nText('library.noMatch', 'p', { class: 'lib-insp__muted' }) });
    if (!body.contains(table.el)) body.replaceChildren(h('div.lib-table', {}, table.el));
  }

  const search = searchInput({ placeholderKey: 'library.search', onInput: (q) => { query = q; render(); } });
  const el = h('div.sheet.wizard', {}, [
    h('header.sheet__head', {}, [i18nText('screens.wizard.title', 'h1', { class: 'sheet__title' })]),
    i18nText('wizard.pick.intro', 'p', { class: 'sheet__intro' }),
    h('div.toolbar', {}, [h('div.toolbar__start', {}, [search])]),
    body,
  ]);
  watch(series, el, (n, p) => n.list !== p.list && render());
  render();
  series.load();
  return el;
}
