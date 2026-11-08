// "Tiếp tục làm" (dashboard Thư viện, F13 đợt 2): thẻ ngang poster trái + thông tin phải trên nền đặc,
// chữ không đè lên poster nên đọc rõ ở cả sáng / tối; nút luôn đủ chữ (nút hàng dưới, co giãn theo thẻ).
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { cacheUrl } from '../../lib/format.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { latestDoneJob } from './overview-model.js';

function card(row, { jobs, onSelect, onOpen }) {
  const url = cacheUrl(row.videoDir, row.poster);
  const job = latestDoneJob(jobs, row.id);
  const pct = row.quota ? Math.min(100, Math.round(((row.made ?? 0) / row.quota) * 100)) : null;
  // Phim đang có job chạy: viền chạy (F15) để thấy ngay phim nào máy đang làm
  const live = (jobs ?? []).some((j) => j.seriesId === row.id && (j.status === 'running' || j.status === 'queued'));
  return h('article.dash-card', { dataset: { key: row.key, ...(live ? { trail: 'live' } : {}) } }, [
    h('button.dash-card__poster', { type: 'button', 'aria-label': row.title, onclick: () => onSelect(row.key), ondblclick: () => onOpen(row) },
      url ? h('img', { src: url, alt: '', loading: 'lazy' }) : icon('Clapperboard', { size: 20 })),
    h('div.dash-card__body', {}, [
      h('div.dash-card__meta', {}, [h('span.mono', {}, row.code ?? ''), ' · ', i18nText('library.episodeCount', 'span', {}, { n: row.episodes })]),
      h('h3.dash-card__title', { title: row.title }, row.title),
      pct != null
        ? h('div.dash-card__quota', { dataset: pct >= 100 ? { full: 'true' } : {} }, [
          h('span.dash-card__bar', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct}%` } })),
          h('span.mono', {}, `${row.made ?? 0}/${row.quota}`),
        ])
        : i18nText('library.dash.noQuota', 'span', { class: 'dash-card__hint' }),
      row.batches?.latest ? h('span.dash-card__hint', {}, [i18nText('library.dash.lastBatch', 'span'), ' ', h('span.mono', {}, row.batches.latest.batch)]) : null,
      h('div.dash-card__actions', {}, [
        button({ size: 'sm', variant: 'primary', icon: 'CirclePlus', labelKey: 'library.createOutput', onClick: () => onOpen(row) }),
        job ? button({ size: 'sm', variant: 'secondary', icon: 'Clapperboard', labelKey: 'library.openStudio', onClick: () => navigate('studio', { id: job.jobId }) }) : null,
      ]),
    ]),
  ]);
}

export function continueCards(rows, ctx) {
  if (!rows.length) return null;
  return h('section.dash-continue', {}, [
    h('header.dash-section__head', {}, i18nText('library.continue', 'h2', { class: 'dash-section__title' })),
    h('div.dash-continue__list', {}, rows.map((r) => card(r, ctx))),
  ]);
}
