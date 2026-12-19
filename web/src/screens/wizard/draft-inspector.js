// Inspector Wizard bước 2–4 (nợ F05): tóm tắt nháp đang chỉnh (khoảng body/hook, số video, tỉ lệ, sub, định dạng, sub dịch F18).
// Bước 2 rê chuột lên dải thumbnail thì Inspector hiện tập đó (episode-inspector.js), rời dải thì về tóm tắt.
import { h } from '../../lib/dom.js';
import { formatDuration } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { isBurned, outFormats, rangeStats, subTargets } from './wizard-model.js';
import { LANGS } from '../../../../server/src/services/subs/langs.js';

// Chữ thường (tiếng Hàn/Việt) không đặt trong font mono; chỉ số, timecode, mã tập dùng mono
const row = (labelKey, value, mono = false) => h('div.insp-list__row', {}, [i18nText(labelKey, 'dt', { class: 'insp-list__key' }), h(`dd.insp-list__value${mono ? '.mono' : ''}`, {}, value)]);

function rangeValue(series, range) {
  if (!range) return i18nText('wizard.ep.none', 'span');
  const { n, dur } = rangeStats(series, range);
  return h('span', {}, [h('span.mono', {}, `${range[0]}–${range[1]}`), ' · ', i18nText('wizard.review.eps', 'span', {}, { n }), ' · ', h('span.mono', {}, formatDuration(dur))]);
}

export function draftInspector(series, draft) {
  const hooksOnly = draft.mode === 'hooks';
  const targets = subTargets(series, draft);
  const ratio = h('span.wiz-insp__ratio', {}, ['A', 'B', 'C'].filter((k) => !hooksOnly || k !== 'C').map((k) => h('span.wiz-insp__part', {}, [badge({ tone: k }), h('span.mono', {}, String(draft.ratio[k]))])));
  return h('div.wiz-insp', {}, [
    h('header.lib-insp__head', {}, [h('h3.lib-insp__title', {}, series.title), h('p.lib-insp__path.mono', {}, series.code ?? '')]),
    h('dl.insp-list', {}, [
      row('wizard.ep.body', rangeValue(series, hooksOnly ? null : draft.bodyRange)),
      row('wizard.ep.hook', rangeValue(series, draft.hookRange)),
      row('wizard.insp.videos', i18nText('wizard.review.videos', 'span', {}, { n: draft.count })),
      row('wizard.insp.ratio', ratio),
      hooksOnly ? null : row('wizard.insp.aiHook', `${draft.aiHookLen}s`, true),
      row('wizard.insp.sub', isBurned(series) ? i18nText('wizard.subSource.burned', 'span') : i18nText(draft.sub.singleLine ? 'wizard.review.subOne' : 'wizard.review.subTwo', 'span', {}, { n: draft.sub.maxChars })),
      row('wizard.insp.formats', outFormats(series, draft).map((f) => f.toUpperCase()).join(' · '), true),
      row('wizard.review.subLangs', targets.length ? targets.map((l) => LANGS[l].suffix).join(' · ') : i18nText('wizard.review.none', 'span'), Boolean(targets.length)),
    ]),
    i18nText('wizard.insp.hint', 'p', { class: 'lib-insp__muted' }),
  ]);
}
