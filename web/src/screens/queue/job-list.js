// Danh sách job dạng thẻ (F15, thay bảng): poster phim, tên + batch · chế độ, trạng thái, thanh tiến độ + %, còn lại
// hoặc giờ tạo. Job đang chạy có viền chạy (border-trail). ↑↓ / ←→ chuyển thẻ, Enter/Space chọn.
// Tiến độ SSE chỉ sửa thanh + chữ của thẻ, không dựng lại danh sách.
import { h } from '../../lib/dom.js';
import { getLang, t } from '../../lib/i18n.js';
import { formatDate } from '../../lib/format.js';
import { icon } from '../../lib/icons.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { STATUS_TONE, jobProgress, etaLabel } from './queue-model.js';

const pctText = (r) => `${Math.round(r * 100)}%`;

function card(s, { posterOf, onSelect }) {
  const poster = posterOf(s.seriesId);
  const fill = h('i');
  const pct = h('span.qjob__pct.mono');
  const meta = h('span.qjob__meta');
  const el = h('button.qjob', { type: 'button', role: 'option', dataset: { key: s.jobId, status: s.status }, onclick: () => onSelect(s.jobId) }, [
    h('span.qjob__poster', {}, poster ? h('img', { src: poster, alt: '', loading: 'lazy' }) : icon('Clapperboard')),
    h('span.qjob__body', {}, [
      h('span.qjob__top', {}, [h('span.qjob__title', { title: s.title }, s.title), badge({ tone: STATUS_TONE[s.status], labelKey: `queue.status.${s.status}` })]),
      h('span.qjob__sub', {}, [h('span.mono', {}, s.batch), ' · ', i18nText(s.mode === 'hooks' ? 'wizard.req.modeHooks' : 'wizard.req.modeFull')]),
      h('span.qjob__bar', { 'aria-hidden': 'true' }, fill),
      h('span.qjob__foot', {}, [pct, meta]),
    ]),
  ]);
  const sync = (next) => {
    const p = jobProgress(next);
    fill.style.inlineSize = pctText(p.ratio);
    pct.textContent = pctText(p.ratio);
    const e = etaLabel(next);
    meta.replaceChildren(e
      ? i18nText(e.key, 'span', {}, e.vars)
      : h('span.mono', {}, `${formatDate(next.createdAt, getLang())} ${new Date(next.createdAt).toTimeString().slice(0, 5)}`));
    if (next.status === 'running') el.dataset.trail = 'live';
    else delete el.dataset.trail;
  };
  sync(s);
  el.sync = sync;
  return el;
}

export function jobList({ onSelect, posterOf }) {
  const el = h('div.qjobs', { role: 'listbox', 'aria-orientation': 'horizontal', 'aria-label': t('queue.tableLabel'), dataset: { i18nAttr: 'aria-label:queue.tableLabel' } });
  let cards = new Map();
  let selected = null;

  el.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const keys = [...cards.keys()];
    const next = keys[(keys.indexOf(selected) + step + keys.length) % keys.length];
    cards.get(next)?.focus();
    onSelect(next);
  });

  return {
    el,
    // Dựng lại khi danh sách đổi (thêm / bớt job, đổi trạng thái)
    setRows(list) {
      cards = new Map(list.map((s) => [s.jobId, card(s, { posterOf, onSelect })]));
      el.replaceChildren(...cards.values());
      this.select(selected);
    },
    select(id) {
      selected = id;
      for (const [k, c] of cards) {
        c.setAttribute('aria-selected', String(k === id));
        c.tabIndex = k === id ? 0 : -1;
      }
    },
    // Tiến độ SSE: chỉ sửa thanh / chữ
    progress(list) {
      for (const s of list ?? []) cards.get(s.jobId)?.sync(s);
    },
  };
}
