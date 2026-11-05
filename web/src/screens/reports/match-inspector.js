// Inspector của tab Quét ngược: một video export → scenario (sửa tay được), các đoạn với vai trò (đổi được: máy
// nhầm payoff/body, thẻ chữ giữa video…), về kết quả máy. Mọi sửa lưu ở server (PUT /exports/match/:id/videos/:i).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { i18nText } from '../../components/ui/text.js';
import { matchStrip } from './match-strip.js';
import { mmss, rolesFor, secText, shownScenario, sourceText } from './match-model.js';

const section = (key, children, end = null) => h('section.lib-insp__section', {}, [h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end]), ...children]);

export function matchInspector(rec, index, { onEdit, onCopy }) {
  const v = rec.videos[index];
  const input = h('input.field__input.rp-scenario-input', {
    value: shownScenario(v), maxlength: 300, 'aria-label': t('reports.col.scenario'), dataset: { i18nAttr: 'aria-label:reports.col.scenario' },
    onchange: () => onEdit({ scenario: input.value.trim() === v.scenario ? null : input.value }),
    onkeydown: (e) => e.key === 'Enter' && input.blur(),
  });
  const segs = h('ol.mseg-list', {}, v.segments.map((s, i) => h('li.mseg', { dataset: { role: s.role, ...(s.label ? {} : { none: 'true' }) } }, [
    h('span.mseg__time.mono', {}, `${mmss(s.t0)}–${mmss(s.t1)}`),
    h('span.mseg__src', {}, s.label ? h('span.mono', {}, sourceText(s)) : i18nText('reports.match.noMatch', 'span', { class: 'rp-muted' })),
    menuSelect({
      ariaKey: 'reports.match.roleLabel', variant: 'compact', align: 'end', value: s.role,
      options: rolesFor(s).map((r) => ({ value: r, labelKey: `reports.match.role.${r}`, short: t(`reports.match.role.${r}`) })),
      onChange: (role) => onEdit({ roles: v.segments.map((x, k) => (k === i ? role : x.role)) }),
    }),
  ])));
  return h('div.lib-insp.rp-insp', {}, [
    h('header.lib-insp__head', {}, [
      h('div.lib-insp__tags', {}, [v.exportId ? h('span.lib-insp__code.mono', {}, v.exportId) : null, v.edited ? i18nText('reports.match.edited', 'span', { class: 'rp-state rp-state--pending' }) : null]),
      h('h3.lib-insp__title.rp-insp__file', { title: v.name }, v.name),
      h('p.lib-insp__path', {}, [rec.title, ' · ', h('span.mono', {}, mmss(v.dur))]),
    ]),
    matchStrip(v, v.dur),
    section('reports.col.scenario', [input, i18nText('reports.match.scenarioHint', 'p', { class: 'lib-insp__muted' })],
      button({ variant: 'ghost', size: 'sm', icon: 'Copy', labelKey: 'ui.copy', onClick: () => onCopy(shownScenario(v)) })),
    h('dl.insp-list', {}, [
      h('div.insp-list__row', {}, [i18nText('reports.match.aiLen', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value.mono', {}, secText(v.aiLen))]),
      h('div.insp-list__row', {}, [i18nText('reports.match.payoff', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value.mono', {}, v.payoff?.length ? v.payoff.map(sourceText).join(', ') : '–')]),
      h('div.insp-list__row', {}, [i18nText('reports.col.bodyEps', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value.mono', {}, v.bodyEps?.join(' → ') || '–')]),
      h('div.insp-list__row', {}, [i18nText('reports.match.endCard', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value.mono', {}, secText(v.endCard))]),
    ]),
    section('reports.match.segments', [segs], h('span.mono', {}, String(v.segments.length))),
    h('footer.lib-insp__foot', {}, [
      v.edited ? button({ labelKey: 'reports.match.reset', icon: 'RotateCcw', onClick: () => onEdit({ reset: true }) }) : null,
      i18nText('reports.match.rolesHint', 'p', { class: 'lib-insp__muted' }),
    ]),
  ]);
}
