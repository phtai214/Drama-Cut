import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { enter, exit } from '../../lib/motion.js';
import { i18nText, labelNode } from './text.js';

// Toast góc phải dưới (kính nổi), một kiểu cho cả app. Tối đa 3 cái (cũ nhất tự đóng); cùng câu thì gộp (×2)
// thay vì xếp chồng; lỗi có nút hành động thì giữ tới khi user đóng.
const ICON = { ok: 'CircleCheck', warn: 'TriangleAlert', err: 'CircleAlert', info: 'Info' };
const DURATION_MS = 5000;
const MAX_VISIBLE = 3;
const live = new Map(); // khóa nội dung → toast đang hiện

let region;

function ensureRegion() {
  if (region?.isConnected) return region;
  region = h('div.toast-region', { role: 'region', 'aria-live': 'polite', 'aria-label': t('ui.notifications'), dataset: { i18nAttr: 'aria-label:ui.notifications' } });
  document.body.append(region);
  return region;
}

// action: { labelKey, onClick } → nút ngay trong toast (vd. "Tạo output →" sau khi thêm phim)
export function toast({ messageKey, message, messageVars, tone = 'info', duration = DURATION_MS, action } = {}) {
  const key = JSON.stringify([tone, messageKey, message, messageVars, action?.labelKey]);
  const same = live.get(key);
  if (same) {
    same.bump();
    return same;
  }
  const sticky = tone === 'err' && action;
  const count = h('span.toast__count.mono', { hidden: true });
  let n = 1;
  const close = h('button.btn.btn--ghost.btn--sm.btn--icon.toast__close', {
    type: 'button',
    'aria-label': t('ui.dismiss'),
    dataset: { i18nAttr: 'aria-label:ui.dismiss' },
    onclick: () => dismiss(),
  }, icon('X'));

  const el = h(`div.toast.toast--${tone}`, { role: tone === 'err' ? 'alert' : 'status', 'data-liquid': '' }, [
    icon(ICON[tone]),
    messageVars ? i18nText(messageKey, 'p', { class: 'toast__msg' }, messageVars) : labelNode({ labelKey: messageKey, label: message }, 'p', { class: 'toast__msg' }),
    count,
    action ? h('button.btn.btn--secondary.btn--sm.toast__action', { type: 'button', onclick: () => { dismiss(); action.onClick(); } }, i18nText(action.labelKey)) : null,
    close,
  ]);

  let timer;
  let gone = false;
  const dismiss = async () => {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    live.delete(key);
    await exit(el);
    el.remove();
  };
  // Rê chuột vào thì giữ lại để kịp đọc
  const arm = () => {
    clearTimeout(timer);
    if (!sticky) timer = setTimeout(dismiss, duration);
  };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', arm);
  const bump = () => {
    count.hidden = false;
    count.textContent = `×${++n}`;
    arm();
  };

  const reg = ensureRegion();
  const shown = [...reg.children];
  if (shown.length >= MAX_VISIBLE) shown.slice(0, shown.length - MAX_VISIBLE + 1).forEach((old) => old.dismiss?.());
  el.dismiss = dismiss;
  reg.append(el);
  enter(el, { y: 12 });
  arm();
  const handle = { el, dismiss, bump };
  live.set(key, handle);
  return handle;
}
