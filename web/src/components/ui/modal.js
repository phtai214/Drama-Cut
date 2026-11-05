// Modal (shadcn Dialog) trên <dialog> gốc: showModal() lo khóa nền, giữ focus bên trong, Esc đóng.
// Luôn có tiêu đề (aria-labelledby). Bấm ra nền mờ cũng đóng. Đóng xong tự gỡ khỏi trang.
import { h, nextId } from '../../lib/dom.js';
import { enter } from '../../lib/motion.js';
import { button } from './button.js';
import { i18nText } from './text.js';

// body, footer: node; onClose chạy một lần khi đóng (Hủy, Esc, nền, close())
export function openModal({ titleKey, descKey, body, footer, onClose, width = 'md' } = {}) {
  const titleId = nextId('modal');
  const dialog = h(`dialog.modal.modal--${width}`, { 'aria-labelledby': titleId, 'data-liquid': '' }, [
    h('header.modal__head', {}, [
      h('div.modal__heading', {}, [
        i18nText(titleKey, 'h2', { class: 'modal__title', id: titleId }),
        descKey ? i18nText(descKey, 'p', { class: 'modal__desc' }) : null,
      ]),
      button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'X', tooltipKey: 'ui.close', onClick: () => dialog.close() }),
    ]),
    h('div.modal__body', {}, body),
    footer ? h('footer.modal__foot', {}, footer) : null,
  ]);

  // Bấm đúng vào nền (chính phần tử dialog, ngoài khung nội dung) thì đóng
  dialog.addEventListener('mousedown', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) dialog.close();
  });
  dialog.addEventListener('close', () => {
    onClose?.();
    dialog.remove();
  });

  document.body.append(dialog);
  dialog.showModal();
  enter(dialog);
  return { el: dialog, close: () => dialog.open && dialog.close() };
}
