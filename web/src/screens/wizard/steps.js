// Thanh 4 bước của Wizard. Bước bấm được khi mọi bước trước nó hợp lệ; bước đã qua có dấu ✓.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from '../../components/ui/text.js';
import { STEPS } from './wizard-model.js';

// canOpen(step) → bool; onPick(step)
export function stepBar(current = 'source', { canOpen = (s) => s === current, onPick } = {}) {
  const at = STEPS.indexOf(current);
  return h('ol.steps', { dataset: { i18nAttr: 'aria-label:wizard.stepsLabel' } }, STEPS.map((id, i) => {
    const on = id === current;
    const open = on || canOpen(id);
    const done = i < at;
    return h(`li.steps__item${on ? '.is-current' : ''}${done ? '.is-done' : ''}`, {}, h('button.steps__btn', {
      type: 'button',
      'aria-current': on ? 'step' : null,
      disabled: !open,
      onclick: () => !on && onPick?.(id),
    }, [
      h('span.steps__num.mono', {}, done ? icon('Check') : String(i + 1)),
      i18nText(`wizard.step.${id}`, 'span', { class: 'steps__label' }),
    ]));
  }));
}
