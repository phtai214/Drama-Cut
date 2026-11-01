import { h } from '../../lib/dom.js';
import { icon as iconEl } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { pressSpring } from '../../lib/motion.js';
import { labelNode } from './text.js';

// variant: primary | secondary | ghost | danger. iconOnly cần tooltipKey (vừa làm aria-label vừa làm tooltip).
export function button({ labelKey, label, variant = 'secondary', icon, iconOnly = false, size = 'md', tooltipKey, loading = false, onClick, type = 'button', class: extraClass, ...rest } = {}) {
  const classes = [iconOnly && 'btn--icon', extraClass].filter(Boolean).join(' ');
  const el = h(`button.btn.btn--${variant}.btn--${size}`, { type, ...rest, class: classes || null }, [
    icon ? iconEl(icon) : null,
    iconOnly ? null : labelNode({ labelKey, label }, 'span', { class: 'btn__label' }),
  ]);

  if (tooltipKey) {
    el.dataset.i18nAttr = `aria-label:${tooltipKey};data-tip:${tooltipKey}`;
    el.setAttribute('aria-label', t(tooltipKey));
    el.dataset.tip = t(tooltipKey);
  }

  el.addEventListener('click', (event) => {
    if (el.getAttribute('aria-busy') === 'true') return;
    if (variant === 'primary') pressSpring(el);
    onClick?.(event);
  });
  setLoading(el, loading);
  return el;
}

// Đang chạy: giữ nguyên bề rộng, hiện vòng quay, chặn bấm lặp
export function setLoading(el, loading) {
  el.setAttribute('aria-busy', String(loading));
  el.querySelector('.btn__spinner')?.remove();
  if (loading) el.prepend(h('span.btn__spinner', { 'aria-hidden': 'true' }, iconEl('LoaderCircle')));
}
