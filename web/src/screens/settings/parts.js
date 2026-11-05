// Mảnh dùng chung của màn Cài đặt: hàng nhãn | điều khiển, ô nhập trần, theo dõi store tự hủy khi rời màn.
import { h, nextId } from '../../lib/dom.js';
import { onLangChange } from '../../lib/i18n.js';
import { watch } from '../../lib/watch.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';

// fn(state, prev) chạy ngay và mỗi lần store đổi. Hủy theo lib/watch.js: chỉ khi node đã gắn rồi bị gỡ,
// nên store đổi trong lúc màn đang dựng (chưa gắn vào trang) không làm mất đăng ký.
export function live(store, el, fn) {
  fn(store.get());
  watch(store, el, fn);
}

export function liveLang(el, fn) {
  let mounted = false;
  const off = onLangChange(() => {
    if (el.isConnected) mounted = true;
    else if (mounted) return off();
    fn();
  });
}

// Hàng Cài đặt: nhãn + gợi ý bên trái, điều khiển bên phải. control(labelId) nhận id nhãn để gắn aria.
export function settingRow({ labelKey, hintKey, control, wide = false }) {
  const labelId = nextId('set');
  const node = control(labelId);
  return h(`div.set-row${wide ? '.is-wide' : ''}`, {}, [
    h('div.set-row__text', {}, [
      i18nText(labelKey, 'label', { class: 'set-row__label', id: labelId, for: node.id || node.querySelector?.('input')?.id || null }),
      hintKey ? i18nText(hintKey, 'p', { class: 'set-row__hint' }) : null,
    ]),
    h('div.set-row__control', {}, node),
  ]);
}

export function section(titleKey, descKey, children, actions = null) {
  return h('section.set-section', {}, [
    h('header.set-section__head', {}, [
      h('div', {}, [
        i18nText(titleKey, 'h2', { class: 'set-section__title' }),
        descKey ? i18nText(descKey, 'p', { class: 'set-section__desc' }) : null,
      ]),
      actions,
    ]),
    h('div.set-section__body', {}, children),
  ]);
}

// Ô nhập không kèm nhãn (nhãn ở cột trái). onCommit chạy khi rời ô hoặc Enter, không chạy theo từng phím.
export function textInput({ value = '', mono = false, type = 'text', onCommit, ...rest }) {
  const input = h(`input.field__input${mono ? '.mono' : ''}${type === 'number' ? '.is-numeric' : ''}`, {
    id: nextId('input'),
    type,
    value: String(value),
    spellcheck: 'false',
    autocomplete: 'off',
    ...rest,
  });
  input.addEventListener('change', () => onCommit?.(input.value));
  input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());
  return input;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ messageKey: 'ui.copied', tone: 'ok', duration: 2500 });
  } catch {
    toast({ messageKey: 'errors.copyFailed', tone: 'warn' });
  }
}
