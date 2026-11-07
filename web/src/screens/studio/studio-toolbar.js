// Thanh trên của Studio khi sửa (F09): Undo · Redo · trạng thái lưu · số lỗi · Sub 1/2 dòng · "…" (Về bản Claude) · Xuất.
// Một nút chính duy nhất (Xuất) ở cuối hàng, như mọi màn khác.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { dropdownMenu } from '../../components/ui/dropdown-menu.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';
import { anchorBelow } from '../../lib/popover.js';

const STATUS_ICON = { saved: 'Check', saving: 'LoaderCircle', offline: 'CircleAlert', conflict: 'CircleAlert', invalid: 'TriangleAlert' };

export function studioToolbar({ onUndo, onRedo, onErrors, onSingleLine, onRestore, onExport }) {
  const undo = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Undo2', tooltipKey: 'studio.edit.undo', onClick: onUndo });
  const redo = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Redo2', tooltipKey: 'studio.edit.redo', onClick: onRedo });
  const status = h('span.st-save', { role: 'status', 'aria-live': 'polite' });
  // Nút lỗi/nhắc (F15: trước đây chỉ mở Inspector, Inspector đóng thì bấm như không có gì): rê thấy tóm tắt, bấm mở
  // danh sách ngay dưới nút; "Xem trong Chi tiết" mở Inspector của timeline
  const errors = button({ variant: 'ghost', size: 'sm', icon: 'CircleAlert', label: '', class: 'st-errors' });
  errors.setAttribute('popovertarget', 'st-errors-panel');
  errors.setAttribute('aria-haspopup', 'dialog');
  const errList = h('ul.st-errpanel__list');
  const errTitle = h('h3.st-errpanel__title');
  const errPanel = h('div.st-errpanel.popover-glass', { id: 'st-errors-panel', popover: 'auto', role: 'dialog' }, [
    errTitle, errList,
    h('footer.st-errpanel__foot', {}, button({ size: 'sm', variant: 'secondary', icon: 'PanelRight', labelKey: 'studio.edit.errorsOpen', onClick: () => { errPanel.hidePopover(); onErrors(); } })),
  ]);
  anchorBelow(errPanel, errors, { align: 'end' });
  errPanel.addEventListener('toggle', (e) => errors.setAttribute('aria-expanded', String(e.newState === 'open')));
  const sub = segmented({
    size: 'sm',
    value: '2',
    options: [{ value: '2', labelKey: 'studio.edit.sub2' }, { value: '1', labelKey: 'studio.edit.sub1' }],
    onChange: (v) => onSingleLine(v === '1'),
  });
  sub.classList.add('st-sub');
  const more = dropdownMenu({ tooltipKey: 'studio.edit.more', items: [{ labelKey: 'studio.edit.restore', icon: 'RotateCcw', onSelect: onRestore }] });
  const exportBtn = button({ variant: 'primary', size: 'sm', icon: 'FolderOutput', labelKey: 'studio.export.button', onClick: onExport });
  const history = h('div.st-history', {}, [undo, redo]);

  return {
    history, status, errors, errPanel, sub, more, exportBtn,
    setHistory(canUndo, canRedo) {
      undo.disabled = !canUndo;
      redo.disabled = !canRedo;
    },
    setStatus(s) {
      status.dataset.state = s;
      // Chữ ẩn khi thanh trên chật (container query): giữ nghĩa qua title
      status.title = t(`studio.save.${s}`);
      status.replaceChildren(icon(STATUS_ICON[s] ?? 'Check'), i18nText(`studio.save.${s}`, 'span', { class: 'st-save__text' }));
    },
    // n lỗi chặn (đỏ) / chỉ nhắc (vàng); list = model.errors (mỗi mục message + level)
    setErrors(blocking, warnings, list = []) {
      const n = blocking || warnings;
      errors.hidden = !n;
      errors.dataset.tone = blocking ? 'err' : 'warn';
      const key = blocking ? 'studio.edit.errors' : 'studio.edit.warnings';
      errors.querySelector('.btn__label').replaceChildren(i18nText(key, 'span', {}, { n }));
      const tipKey = blocking ? 'studio.edit.errorsTip' : 'studio.edit.warningsTip';
      errors.dataset.tip = t(tipKey, { n: blocking, w: warnings });
      errTitle.replaceChildren(i18nText(key, 'span', {}, { n }));
      // Lỗi chặn lên trước, rồi tới nhắc
      const sorted = [...list].sort((a, b) => (a.level === 'warning') - (b.level === 'warning'));
      errList.replaceChildren(...sorted.map((e) => h('li.st-errpanel__item', { dataset: { tone: e.level === 'warning' ? 'warn' : 'err' } }, [
        icon(e.level === 'warning' ? 'TriangleAlert' : 'CircleAlert'),
        h('span.st-errpanel__text', {}, [h('span', {}, e.message ?? e.rule), e.path ? h('span.st-errpanel__path.mono', {}, e.path) : null]),
      ])));
    },
    setSingleLine(single) {
      sub.setValue(single ? '1' : '2');
    },
    setRestorable(on) {
      more.hidden = !on;
    },
  };
}
