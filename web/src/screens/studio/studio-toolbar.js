// Thanh trên của Studio khi sửa (F09): Undo · Redo · trạng thái lưu · số lỗi · Sub 1/2 dòng · "…" (Về bản Claude) · Xuất.
// Một nút chính duy nhất (Xuất) ở cuối hàng, như mọi màn khác.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { dropdownMenu } from '../../components/ui/dropdown-menu.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';

const STATUS_ICON = { saved: 'Check', saving: 'LoaderCircle', offline: 'CircleAlert', conflict: 'CircleAlert', invalid: 'TriangleAlert' };

export function studioToolbar({ onUndo, onRedo, onErrors, onSingleLine, onRestore, onExport }) {
  const undo = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Undo2', tooltipKey: 'studio.edit.undo', onClick: onUndo });
  const redo = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Redo2', tooltipKey: 'studio.edit.redo', onClick: onRedo });
  const status = h('span.st-save', { role: 'status', 'aria-live': 'polite' });
  const errors = button({ variant: 'ghost', size: 'sm', icon: 'CircleAlert', label: '', class: 'st-errors', onClick: onErrors });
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
    history, status, errors, sub, more, exportBtn,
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
    // n lỗi chặn (đỏ) / chỉ nhắc (vàng)
    setErrors(blocking, warnings) {
      const n = blocking || warnings;
      errors.hidden = !n;
      errors.dataset.tone = blocking ? 'err' : 'warn';
      errors.querySelector('.btn__label').replaceChildren(i18nText(blocking ? 'studio.edit.errors' : 'studio.edit.warnings', 'span', {}, { n }));
    },
    setSingleLine(single) {
      sub.setValue(single ? '1' : '2');
    },
    setRestorable(on) {
      more.hidden = !on;
    },
  };
}
