// Cột bảng Thư viện. Cột "is-opt" ẩn khi vùng làm việc hẹp (1280 + Inspector mở) để bảng không tràn ngang.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { getLang } from '../../lib/i18n.js';
import { formatDuration, formatDate, cacheUrl } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { progress } from '../../components/ui/progress.js';
import { i18nText } from '../../components/ui/text.js';

const dash = () => h('span.lib-dash', {}, '–');
const mono = (v) => h('span.mono', {}, String(v));

function poster(row) {
  const url = cacheUrl(row.videoDir, row.poster);
  return url ? h('img.lib-poster', { src: url, alt: '', loading: 'lazy' }) : h('span.lib-poster.is-empty', {}, icon('Clapperboard'));
}

function nameCell(row) {
  let sub;
  if (row.state === 'ready') {
    sub = h('span.lib-name__sub', {}, [
      h('span.mono', {}, row.code), ' · ', i18nText(`series.kind.${row.kind}`), ' · ',
      ...(row.subSource === 'burned' ? [i18nText('wizard.subSource.burned'), ' · '] : []), i18nText('library.episodeCount', 'span', {}, { n: row.episodes }),
    ]);
  } else {
    sub = i18nText(`library.state.${row.state}`, 'span', { class: `lib-name__sub${row.state === 'missing' ? ' is-warn' : ''}` });
  }
  return h('div.lib-name', {}, [poster(row), h('div.lib-name__text', {}, [h('span.lib-name__title', { title: row.title }, row.title), sub])]);
}

export function libraryColumns({ scanForQuota, open }) {
  return [
    { id: 'title', labelKey: 'library.col.series', sortable: true, class: 'is-grow', render: nameCell },
    {
      id: 'analyzed', labelKey: 'library.col.analyzed', sortable: true, width: '144px',
      render: (r) => {
        if (r.state === 'quota') return button({ labelKey: 'library.scanFolder', variant: 'ghost', size: 'sm', icon: 'FolderSearch', class: 'lib-scan', onClick: (e) => { e.stopPropagation(); scanForQuota(r); } });
        return r.state === 'ready' ? progress({ value: r.analyzed, max: r.episodes, labelKey: 'library.col.analyzed' }) : dash();
      },
    },
    { id: 'totalDur', labelKey: 'library.col.duration', sortable: true, align: 'end', class: 'is-opt', render: (r) => (r.state === 'ready' ? mono(formatDuration(r.totalDur)) : dash()) },
    {
      id: 'warnings', labelKey: 'library.col.warnings', sortable: true, align: 'end',
      render: (r) => (r.warnings ? h('span.lib-warn', {}, [icon('TriangleAlert'), h('span.mono', {}, r.warnings)]) : dash()),
    },
    { id: 'quota', labelKey: 'library.col.creative', sortable: true, align: 'end', render: (r) => (r.quota != null ? mono(`${r.made ?? '–'}/${r.quota}`) : dash()) },
    {
      id: 'batch', labelKey: 'library.col.batch', align: 'end', class: 'is-opt',
      render: (r) => (r.batches?.latest ? h('span.lib-batch', { title: r.batches.latest.batchDir ?? '' }, [mono(r.batches.latest.batch), r.batches.count > 1 ? h('span.lib-batch__more.mono', {}, `+${r.batches.count - 1}`) : null]) : dash()),
    },
    { id: 'scannedAt', labelKey: 'library.col.updated', sortable: true, align: 'end', class: 'is-opt', render: (r) => (r.scannedAt ? mono(formatDate(r.scannedAt, getLang())) : dash()) },
    // Đi tiếp: hiện ở hàng đang chọn / đang rê, vẫn bấm được bằng bàn phím (Tab)
    {
      id: 'go', align: 'end', width: '1%', class: 'lib-go-cell',
      render: (r) => (r.state === 'ready'
        ? button({ labelKey: 'library.createOutput', variant: 'secondary', size: 'sm', class: 'lib-go', onClick: (e) => { e.stopPropagation(); open(r); } })
        : ''),
    },
  ];
}
