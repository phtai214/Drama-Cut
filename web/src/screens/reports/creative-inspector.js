// Inspector của tab Creative (kiểu Sheet): loại + output, phim · batch; scenario (copy), hook, body, độ dài,
// cliffhanger, thư mục batch; job trong tool có nút Mở Studio.
import { h } from '../../lib/dom.js';
import { shortPath } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { TYPES, dateText, rowState } from './creative-model.js';

const row = (key, value, mono = false) => h('div.insp-list__row', {}, [
  i18nText(key, 'dt', { class: 'insp-list__key' }),
  h(`dd.insp-list__value${mono ? '.mono' : ''}`, {}, value || '–'),
]);
const section = (key, children, end = null) => h('section.lib-insp__section', {}, [h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end]), ...children]);

export function creativeInspector(r, { onCopy, onOpenStudio }) {
  const state = rowState(r);
  return h('div.lib-insp.rp-insp', {}, [
    h('header.lib-insp__head', {}, [
      h('div.lib-insp__tags', {}, [TYPES.includes(r.type) ? badge({ tone: r.type }) : null, i18nText(`reports.state.${state}`, 'span', { class: `rp-state rp-state--${state}` })]),
      h('h3.lib-insp__title.mono', {}, r.output),
      h('p.lib-insp__path', {}, [r.title, ' · ', h('span.mono', {}, r.batch), ' · ', h('span.mono', {}, dateText(r.date))]),
    ]),
    section('reports.col.scenario', [h('p.rp-insp__scenario', {}, r.scenario || '–')],
      r.scenario ? button({ variant: 'ghost', size: 'sm', icon: 'Copy', labelKey: 'ui.copy', onClick: () => onCopy(r.scenario) }) : null),
    h('dl.insp-list', {}, [
      row('reports.col.hookEp', r.hookEp, true),
      row('reports.col.body', r.body, true),
      row('reports.col.bodyEps', r.bodyEps, true),
      row('reports.col.bodyLen', r.bodyLen, true),
      row('reports.col.timelineLen', r.timelineLen, true),
    ]),
    r.hook ? section('reports.col.hook', [h('p.rp-insp__prose', {}, r.hook)]) : null,
    r.cliff ? section('reports.col.cliff', [h('p.rp-insp__prose', {}, r.cliff)]) : null,
    r.batchDir ? section('reports.insp.folder', [h('p.lib-insp__path.mono', {}, shortPath(r.batchDir))]) : null,
    h('footer.lib-insp__foot', {}, [
      r.jobId ? button({ labelKey: 'reports.insp.openStudio', variant: 'primary', icon: 'Film', onClick: () => onOpenStudio(r) }) : null,
      i18nText(r.source === 'legacy' ? 'reports.insp.legacyHint' : state === 'pending' ? 'reports.insp.pendingHint' : 'reports.insp.jobHint', 'p', { class: 'lib-insp__muted' }),
    ]),
  ]);
}
