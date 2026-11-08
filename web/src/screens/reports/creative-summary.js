// Dải thẻ tóm tắt đầu tab Creative (F15, mẫu SectionCards dashboard-01 như Thư viện): số creative đang xem / tổng,
// tỉ lệ A/B/C (thanh chồng, bấm một loại để lọc nhanh), trạng thái giao, tổng thời lượng. Chạy theo bộ lọc.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from '../../components/ui/text.js';
import { TYPES, clockLen, summarize } from './creative-model.js';

function card(labelKey, iconName, body, foot) {
  return h('div.rp-sum', {}, [
    h('div.rp-sum__head', {}, [i18nText(labelKey, 'span', { class: 'rp-sum__label' }), h('span.rp-sum__icon', {}, icon(iconName))]),
    h('div.rp-sum__body', {}, body),
    foot ? h('div.rp-sum__foot', {}, foot) : null,
  ]);
}

export function creativeSummary({ onType }) {
  const el = h('section.rp-sums', { 'aria-label': t('reports.sum.label'), dataset: { i18nAttr: 'aria-label:reports.sum.label' } });
  return {
    el,
    // rows: dòng đang xem; total: tổng dòng; active: Set loại đang lọc
    update(rows, total, active) {
      const s = summarize(rows);
      const typed = TYPES.reduce((n, k) => n + s.types[k], 0) || 1;
      el.replaceChildren(
        card('reports.sum.creative', 'Clapperboard',
          [h('span.rp-sum__num.mono', {}, String(s.total)), s.total !== total ? h('span.rp-sum__of.mono', {}, `/${total}`) : null],
          i18nText('reports.sum.scope', 'span', {}, { films: s.films, batches: s.batches })),
        card('reports.sum.types', 'Shapes',
          h('div.rp-mix', { role: 'group', 'aria-label': t('reports.sum.types') }, TYPES.map((k) => h('button.rp-mix__seg', {
            type: 'button', dataset: { part: k, tip: t('reports.sum.typeTip', { k, n: s.types[k] }) }, 'aria-pressed': String(active.has(k)),
            style: { flexGrow: String(Math.max(s.types[k], 0.0001)) }, onclick: () => onType(k),
          }, s.types[k] / typed > 0.12 ? h('span.mono', {}, `${k} ${s.types[k]}`) : null))),
          i18nText('reports.sum.typesHint', 'span')),
        card('reports.sum.delivery', 'PackageCheck',
          h('ul.rp-states', {}, ['delivered', 'pending', 'hooks'].map((k) => h('li', { dataset: { state: k } }, [h('i'), i18nText(`reports.state.${k}`, 'span'), h('b.mono', {}, String(s.states[k]))])))),
        card('reports.sum.length', 'Timer',
          h('span.rp-sum__num.mono', {}, clockLen(s.seconds)),
          i18nText('reports.sum.avg', 'span', {}, { len: s.total ? clockLen(s.seconds / s.total) : '–' })),
      );
    },
  };
}
