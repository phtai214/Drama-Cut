import { h } from '../../lib/dom.js';
import { labelNode } from './text.js';

// Loại hook: tone A | B | C (ô vuông 22px). Trạng thái: done | running | queued | error | warning (chấm + chữ).
const HOOK_TONES = ['A', 'B', 'C'];

export function badge({ tone = 'queued', labelKey, label } = {}) {
  if (HOOK_TONES.includes(tone)) {
    return h(`span.hook-badge.hook-badge--${tone}`, { title: `Hook ${tone}` }, tone);
  }
  return h(`span.badge.badge--${tone}`, {}, [h('span.badge__dot', { 'aria-hidden': 'true' }), labelNode({ labelKey, label })]);
}
