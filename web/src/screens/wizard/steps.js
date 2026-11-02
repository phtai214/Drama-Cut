// Thanh 4 bước của Wizard. F04 chỉ có bước 1 (Nguồn); bước 2–4 hiện để user biết đường đi nhưng chưa bấm được.
import { h } from '../../lib/dom.js';
import { i18nText } from '../../components/ui/text.js';

const STEPS = ['source', 'episodes', 'request', 'review'];

export function stepBar(current = 'source') {
  return h('ol.steps', { dataset: { i18nAttr: 'aria-label:wizard.stepsLabel' } }, STEPS.map((id, i) => {
    const on = id === current;
    return h(`li.steps__item${on ? '.is-current' : ''}`, { 'aria-current': on ? 'step' : null, 'aria-disabled': on ? null : 'true' }, [
      h('span.steps__num.mono', {}, String(i + 1)),
      i18nText(`wizard.step.${id}`, 'span', { class: 'steps__label' }),
    ]);
  }));
}
