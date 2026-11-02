// Progress (shadcn): thanh mảnh 4px + số "x/y" mono bên phải
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

export function progress({ value, max, labelKey }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return h('div.progress', {}, [
    h('span.progress__track', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(value), 'aria-label': labelKey ? t(labelKey) : null, dataset: labelKey ? { i18nAttr: `aria-label:${labelKey}` } : {} },
      h('span.progress__bar', { style: { width: `${pct}%` } })),
    h('span.progress__value.mono', {}, `${value}/${max}`),
  ]);
}
