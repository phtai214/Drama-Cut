// Đầu Thư viện (F13): dải 4 chỉ số (mẫu SectionCards của shadcn, một hàng kẻ dọc, không bóng) + hàng
// "Tiếp tục làm" bằng poster lớn (bố cục phá lưới chỉ dùng ở Thư viện). Số đếm tăng dần khi mở màn.
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { cacheUrl } from '../../lib/format.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { latestDoneJob } from './overview-model.js';

// Sparkline 7 ngày: cột mảnh, ngày cuối (hôm nay) tô màu nhấn
function spark(days) {
  const max = Math.max(1, ...days);
  const wrap = document.createElement('span');
  wrap.className = 'lib-stat__spark';
  wrap.innerHTML = `<svg viewBox="0 0 ${days.length * 8} 24" aria-hidden="true">${days.map((v, i) => {
    const hh = Math.max(2, (v / max) * 22);
    return `<rect x="${i * 8}" y="${24 - hh}" width="5" height="${hh}" rx="1.5" class="${i === days.length - 1 ? 'is-today' : ''}"/>`;
  }).join('')}</svg>`;
  return wrap;
}

function countUp(el, to) {
  if (prefersReducedMotion() || !to) {
    el.textContent = String(to);
    return;
  }
  animate(0, to, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
}

function stat({ labelKey, value, of, subKey, subVars, extra, onClick, tone }) {
  const num = h('span.lib-stat__num.mono', {}, '0');
  const tag = onClick ? 'button.lib-stat' : 'div.lib-stat';
  const el = h(tag, { ...(onClick ? { type: 'button', onclick: onClick } : {}), dataset: tone ? { tone } : {} }, [
    i18nText(labelKey, 'span', { class: 'lib-stat__label' }),
    h('span.lib-stat__value', {}, [num, of != null ? h('span.lib-stat__of.mono', {}, `/${of}`) : null, extra]),
    i18nText(subKey, 'span', { class: 'lib-stat__sub' }, subVars),
  ]);
  countUp(num, value);
  return el;
}

export function overviewStrip(s, { onWarnings }) {
  return h('section.lib-overview', { 'aria-label': t('library.ov.label'), dataset: { i18nAttr: 'aria-label:library.ov.label' } }, [
    stat({ labelKey: 'library.ov.delivered', value: s.delivered.week, extra: spark(s.delivered.days), subKey: 'library.ov.deliveredSub', subVars: { done: s.delivered.quota.done, target: s.delivered.quota.target, pct: s.delivered.quota.pct } }),
    stat({ labelKey: 'library.ov.jobs', value: s.jobs.active, subKey: s.jobs.review ? 'library.ov.jobsReview' : 'library.ov.jobsSub', subVars: { n: s.jobs.review }, onClick: () => navigate('queue'), tone: s.jobs.active ? 'live' : null }),
    stat({ labelKey: 'library.ov.warnings', value: s.warnings.total, subKey: 'library.ov.warningsSub', subVars: { n: s.warnings.films }, onClick: s.warnings.total ? onWarnings : null, tone: s.warnings.total ? 'warn' : null }),
    stat({ labelKey: 'library.ov.analyzed', value: s.analyzed.done, of: s.analyzed.total, subKey: 'library.ov.analyzedSub', subVars: { pct: s.analyzed.total ? Math.round((s.analyzed.done / s.analyzed.total) * 100) : 0 } }),
  ]);
}

function continueCard(row, { jobs, onSelect, onOpen }) {
  const url = cacheUrl(row.videoDir, row.poster);
  const job = latestDoneJob(jobs, row.id);
  const pct = row.quota ? Math.min(100, Math.round(((row.made ?? 0) / row.quota) * 100)) : null;
  return h('article.lib-card', { dataset: { key: row.key } }, [
    h('button.lib-card__hit', { type: 'button', 'aria-label': row.title, onclick: () => onSelect(row), ondblclick: () => onOpen(row) }),
    url ? h('img.lib-card__poster', { src: url, alt: '', loading: 'lazy' }) : h('span.lib-card__poster.is-empty', {}, icon('Clapperboard', { size: 20 })),
    h('div.lib-card__shade', { 'aria-hidden': 'true' }),
    h('div.lib-card__body', {}, [
      h('span.lib-card__code.mono', {}, row.code ?? ''),
      h('h3.lib-card__title', { title: row.title }, row.title),
      pct != null ? h('div.lib-card__quota', {}, [
        h('span.lib-card__bar', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct}%` } })),
        h('span.mono', {}, `${row.made ?? '–'}/${row.quota}`),
      ]) : i18nText('library.episodeCount', 'span', { class: 'lib-card__meta' }, { n: row.episodes }),
      h('div.lib-card__actions', {}, [
        button({ size: 'sm', variant: 'primary', icon: 'CirclePlus', labelKey: 'library.createOutput', onClick: () => onOpen(row) }),
        job ? button({ size: 'sm', variant: 'secondary', icon: 'Clapperboard', labelKey: 'library.openStudio', onClick: () => navigate('studio', { id: job.jobId }) }) : null,
      ]),
    ]),
  ]);
}

export function continueRow(rows, ctx) {
  if (!rows.length) return null;
  return h('section.lib-continue', {}, [
    i18nText('library.continue', 'h2', { class: 'lib-continue__title' }),
    h('div.lib-continue__list', {}, rows.map((r) => continueCard(r, ctx))),
  ]);
}
