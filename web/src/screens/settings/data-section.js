// Cài đặt › Dữ liệu: phim đã biết (settings.knownSeries) và nút bỏ khỏi Thư viện.
// Bỏ chỉ xóa khỏi danh sách: video và .dramacut/ trong folder phim giữ nguyên. Xóa cache phân tích làm ở F06.
import { h } from '../../lib/dom.js';
import { shortPath } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';
import { failToast } from '../library/series-actions.js';
import { watch } from '../../lib/watch.js';
import { section } from './parts.js';

export function dataSection(series) {
  const body = h('tbody');
  const table = h('table.set-table.set-data', {}, [
    h('thead', {}, h('tr', {}, [
      i18nText('settings.data.series', 'th', { scope: 'col' }),
      i18nText('settings.data.folder', 'th', { scope: 'col' }),
      h('th', { scope: 'col', class: 'is-action' }, i18nText('settings.data.actions', 'span', { class: 'visually-hidden' })),
    ])),
    body,
  ]);

  const row = (s) => h('tr', {}, [
    h('td.set-data__title', {}, [s.title ?? '–', s.missing ? i18nText('library.state.missing', 'span', { class: 'set-data__missing' }) : null]),
    h('td', {}, h('span.set-data__path.mono', { title: s.videoDir }, shortPath(s.videoDir))),
    h('td.is-action', {}, button({
      labelKey: 'library.removeFromLibrary', variant: 'ghost', size: 'sm',
      onClick: () => series.remove(s.videoDir).then(() => toast({ messageKey: 'library.removed', tone: 'ok' }), failToast),
    })),
  ]);

  const sync = ({ list }) => {
    if (!list) return;
    body.replaceChildren(...(list.length ? list.map(row) : [h('tr.set-table__empty', {}, h('td', { colspan: 3 }, i18nText('settings.data.empty')))]));
  };
  sync(series.get());
  // watch (không dùng live): series.load() đổi store ngay khi màn còn đang dựng
  watch(series, table, sync);
  series.load();
  return section('settings.data.title', 'settings.data.desc', [table]);
}
