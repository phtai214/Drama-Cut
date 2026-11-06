// Thư viện dạng Lưới poster (F13, Bảng | Lưới): mỗi phim một thẻ 9:16 có tên, mã, số tập, cảnh báo, chỉ tiêu.
// Bấm chọn (Inspector như bảng), bấm đúp / Enter mở Tạo output. Hàng chỉ tiêu chưa có folder là thẻ viền gạch.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { cacheUrl } from '../../lib/format.js';
import { i18nText } from '../../components/ui/text.js';

function tile(row, { selected, onSelect, onOpen }) {
  const url = row.state === 'ready' ? cacheUrl(row.videoDir, row.poster) : null;
  return h('li', {}, h('button.lib-tile', {
    type: 'button',
    'aria-pressed': String(selected),
    dataset: { key: row.key, state: row.state },
    onclick: () => onSelect(row),
    ondblclick: () => row.state === 'ready' && onOpen(row),
    onkeydown: (e) => { if (e.key === 'Enter' && row.state === 'ready') { e.preventDefault(); onOpen(row); } },
  }, [
    h('span.lib-tile__poster', {}, url ? h('img', { src: url, alt: '', loading: 'lazy' }) : icon(row.state === 'quota' ? 'FolderSearch' : 'Clapperboard', { size: 20 })),
    row.warnings ? h('span.lib-tile__warn', {}, [icon('TriangleAlert'), h('span.mono', {}, row.warnings)]) : null,
    h('span.lib-tile__title', { title: row.title }, row.title),
    row.state === 'ready'
      ? h('span.lib-tile__meta', {}, [h('span.mono', {}, row.code), ' · ', i18nText('library.episodeCount', 'span', {}, { n: row.episodes })])
      : i18nText(`library.state.${row.state}`, 'span', { class: 'lib-tile__meta' }),
    row.quota != null ? h('span.lib-tile__quota.mono', {}, `${row.made ?? '–'}/${row.quota}`) : null,
  ]));
}

export function libraryGallery({ onSelect, onOpen }) {
  const el = h('ul.lib-gallery');
  return {
    el,
    setRows(rows, selectedKey) {
      el.replaceChildren(...rows.map((r) => tile(r, { selected: r.key === selectedKey, onSelect, onOpen })));
    },
    select(key) {
      el.querySelectorAll('.lib-tile').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === key)));
    },
  };
}
