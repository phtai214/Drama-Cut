import { h, nextId } from '../../lib/dom.js';
import { i18nText } from './text.js';

// format(v) trả chuỗi hiển thị (vd. "8 giây"); gọi lại khi đổi ngôn ngữ qua refresh().
// Không có labelKey (nhãn nằm ở chỗ khác, vd. hàng Cài đặt) thì truyền labelledBy. onChange chạy khi thả tay.
export function slider({ labelKey, labelledBy, min = 0, max = 100, step = 1, value = 0, format = String, onInput, onChange, disabled = false } = {}) {
  const id = nextId('slider');
  const out = h('output.slider__value.mono', { for: id });
  const input = h('input.slider__input', { id, type: 'range', min, max, step, value, disabled, 'aria-labelledby': labelKey ? null : labelledBy });

  const paint = () => {
    const pct = ((input.value - min) / (max - min)) * 100;
    input.style.setProperty('--pct', `${pct}%`);
    out.textContent = format(Number(input.value));
    input.setAttribute('aria-valuetext', out.textContent);
  };

  input.addEventListener('input', () => {
    paint();
    onInput?.(Number(input.value));
  });
  input.addEventListener('change', () => onChange?.(Number(input.value)));
  paint();

  const el = h('div.slider', {}, [
    h('div.slider__head', {}, [labelKey ? i18nText(labelKey, 'label', { class: 'field__label', for: id }) : null, out]),
    input,
  ]);
  el.refresh = paint;
  el.input = input;
  el.setValue = (v) => {
    input.value = v;
    paint();
  };
  return el;
}
