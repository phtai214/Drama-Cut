// Cài đặt › Dữ liệu: phim trong Thư viện (mở Finder, quét lại, bỏ có xác nhận), tên phim đã lưu cho gợi ý,
// nơi tìm folder gợi ý. Bỏ phim chỉ xóa khỏi danh sách: video và .dramacut/ giữ nguyên. Xóa cache làm ở F06.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { watch } from '../../lib/watch.js';
import { shortPath, formatDate } from '../../lib/format.js';
import { button, setLoading } from '../../components/ui/button.js';
import { badge } from '../../components/ui/badge.js';
import { openModal } from '../../components/ui/modal.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';
import { failToast } from '../library/series-actions.js';
import { findQuota } from '../library/quota-model.js';
import { live, section, settingRow } from './parts.js';

function confirmRemove(s, series) {
  const ok = button({ labelKey: 'library.removeFromLibrary', variant: 'danger', onClick: async () => {
    setLoading(ok, true);
    try {
      await series.remove(s.videoDir);
      toast({ messageKey: 'library.removed', tone: 'ok' });
      modal.close();
    } catch (err) {
      failToast(err);
      setLoading(ok, false);
    }
  } });
  const modal = openModal({
    titleKey: 'settings.data.confirmTitle',
    body: [i18nText('settings.data.confirmBody', 'p', { class: 'modal__desc' }, { title: s.title ?? shortPath(s.videoDir) }), h('p.set-data__path.mono', { title: s.videoDir }, shortPath(s.videoDir))],
    footer: [button({ labelKey: 'addSeries.cancel', variant: 'ghost', onClick: () => modal.close() }), ok],
  });
}

function stateBadge(s) {
  if (s.missing) return badge({ tone: 'error', labelKey: 'library.state.missing' });
  if (s.unscanned) return badge({ tone: 'queued', labelKey: 'library.state.unscanned' });
  return s.warnings ? badge({ tone: 'warning', labelKey: 'settings.data.warnings' }) : badge({ tone: 'done', labelKey: 'settings.data.ok' });
}

function seriesTable({ series, prefs }) {
  const body = h('tbody');
  const table = h('table.set-table.set-data', {}, [
    h('thead', {}, h('tr', {}, [
      i18nText('library.col.series', 'th', { scope: 'col' }),
      i18nText('settings.data.folder', 'th', { scope: 'col' }),
      i18nText('wizard.pick.episodes', 'th', { scope: 'col', class: 'is-num is-opt' }),
      i18nText('library.insp.quota', 'th', { scope: 'col', class: 'is-num' }),
      i18nText('settings.data.scanned', 'th', { scope: 'col', class: 'is-num is-opt' }),
      i18nText('env.state', 'th', { scope: 'col' }),
      h('th', { scope: 'col', class: 'is-action' }, i18nText('settings.data.actions', 'span', { class: 'visually-hidden' })),
    ])),
    body,
  ]);

  const actions = (s) => h('div.set-data__actions', {}, [
    button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'ExternalLink', tooltipKey: 'settings.data.reveal', disabled: s.missing, onClick: () => series.reveal(s.videoDir).catch(failToast) }),
    button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'RefreshCw', tooltipKey: 'library.rescan', disabled: s.missing, onClick: async (e) => {
      const btn = e.currentTarget;
      setLoading(btn, true);
      try {
        await series.scan({ videoDir: s.videoDir });
        toast({ messageKey: 'library.rescanned', tone: 'ok' });
      } catch (err) {
        failToast(err);
      } finally {
        if (btn.isConnected) setLoading(btn, false);
      }
    } }),
    button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Trash2', tooltipKey: 'library.removeFromLibrary', onClick: () => confirmRemove(s, series) }),
  ]);
  // Hàng cuối bảng: tooltip canh mép phải để không tràn
  const row = (s) => {
    const q = findQuota(prefs.get().quotas, { seriesId: s.id, title: s.title });
    const tr = h('tr', {}, [
      h('td', {}, [h('span.set-data__title', {}, s.title ?? '–'), s.code ? h('span.set-data__code.mono', {}, s.code) : null]),
      h('td', {}, h('span.set-data__path.mono', { title: s.videoDir }, shortPath(s.videoDir))),
      h('td.is-num.is-opt.mono', {}, s.episodes ?? '–'),
      h('td.is-num.mono', {}, q ? String(q.target) : '–'),
      h('td.is-num.is-opt.mono', {}, formatDate(s.scannedAt, getLang())),
      h('td', {}, stateBadge(s)),
      h('td.is-action', {}, actions(s)),
    ]);
    tr.querySelectorAll('[data-tip]').forEach((b) => { b.dataset.tipSide = 'left'; });
    return tr;
  };

  const sync = () => {
    const { list } = series.get();
    if (!list) return;
    body.replaceChildren(...(list.length ? list.map(row) : [h('tr.set-table__empty', {}, h('td', { colspan: 7 }, i18nText('settings.data.empty')))]));
  };
  sync();
  // watch (không dùng live): series.load() đổi store ngay khi màn còn đang dựng
  watch(series, table, (n, p) => n.list !== p.list && sync());
  watch(prefs, table, (n, p) => n.quotas !== p.quotas && sync());
  series.load();
  return table;
}

// Tên đã lưu (gợi ý ở hộp thoại Thêm series): chip có nút ×, nút Xóa hết
function titlesRow(prefs) {
  const chips = h('div.set-titles');
  const clear = button({ labelKey: 'settings.data.clearTitles', size: 'sm', variant: 'ghost', onClick: () => prefs.set({ recentTitles: [] }) });
  const row = settingRow({ labelKey: 'settings.data.titles', hintKey: 'settings.data.titlesHint', wide: true, control: () => h('div.set-stack', {}, [chips, h('div', {}, clear)]) });
  live(prefs, row, ({ recentTitles }) => {
    clear.hidden = !recentTitles.length;
    chips.replaceChildren(...(recentTitles.length
      ? recentTitles.map((title) => h('span.set-title-chip', {}, [
        h('span', {}, title),
        h('button.set-title-chip__x', { type: 'button', 'aria-label': `${title} ×`, onclick: () => prefs.set({ recentTitles: prefs.get().recentTitles.filter((x) => x !== title) }) }, icon('X')),
      ]))
      : [i18nText('settings.data.noTitles', 'span', { class: 'set-row__hint' })]));
  });
  return row;
}

function searchRow(series) {
  const result = h('span.set-row__hint.mono');
  const refresh = button({ labelKey: 'settings.data.searchAgain', icon: 'RefreshCw', size: 'sm', onClick: async () => {
    setLoading(refresh, true);
    try {
      const folders = await series.folders({ refresh: true });
      result.replaceChildren(i18nText('settings.data.found', 'span', {}, { n: folders.length }));
    } catch (err) {
      failToast(err);
    } finally {
      setLoading(refresh, false);
    }
  } });
  return settingRow({
    labelKey: 'settings.data.searchRoot',
    hintKey: 'settings.data.searchRootHint',
    control: () => h('div.set-inline', {}, [h('span.mono.set-data__root', {}, '~/Downloads'), result, refresh]),
  });
}

export function dataSection(ctx) {
  return section('settings.data.title', 'settings.data.desc', [seriesTable(ctx), titlesRow(ctx.prefs), searchRow(ctx.series)]);
}
