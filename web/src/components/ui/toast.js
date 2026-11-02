import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { enter, exit } from '../../lib/motion.js';
import { i18nText, labelNode } from './text.js';

// Toast góc phải dưới (kính nổi). Chỉ UI ở F01: chưa nối SSE/thông báo macOS.
const ICON = { ok: 'CircleCheck', warn: 'TriangleAlert', err: 'CircleAlert', info: 'Info' };
const DURATION_MS = 5000;

let region;

function ensureRegion() {
  if (region?.isConnected) return region;
  region = h('div.toast-region', { role: 'region', 'aria-live': 'polite', 'aria-label': t('ui.notifications'), dataset: { i18nAttr: 'aria-label:ui.notifications' } });
  document.body.append(region);
  return region;
}

// action: { labelKey, onClick } → nút ngay trong toast (vd. "Tạo output →" sau khi thêm phim)
export function toast({ messageKey, message, messageVars, tone = 'info', duration = DURATION_MS, action } = {}) {
  const close = h('button.btn.btn--ghost.btn--sm.btn--icon.toast__close', {
    type: 'button',
    'aria-label': t('ui.dismiss'),
    dataset: { i18nAttr: 'aria-label:ui.dismiss' },
    onclick: () => dismiss(),
  }, icon('X'));

  const el = h(`div.toast.toast--${tone}`, { role: tone === 'err' ? 'alert' : 'status' }, [
    icon(ICON[tone]),
    messageVars ? i18nText(messageKey, 'p', { class: 'toast__msg' }, messageVars) : labelNode({ labelKey: messageKey, label: message }, 'p', { class: 'toast__msg' }),
    action ? h('button.btn.btn--secondary.btn--sm.toast__action', { type: 'button', onclick: () => { dismiss(); action.onClick(); } }, i18nText(action.labelKey)) : null,
    close,
  ]);

  let timer;
  const dismiss = async () => {
    clearTimeout(timer);
    await exit(el);
    el.remove();
  };
  // Rê chuột vào thì giữ lại để kịp đọc
  const arm = () => { timer = setTimeout(dismiss, duration); };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', arm);

  ensureRegion().append(el);
  enter(el, { y: 12 });
  arm();
  return { el, dismiss };
}
