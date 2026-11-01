import { h, nextId } from '../../lib/dom.js';
import { i18nText } from './text.js';

// format(v) trả chuỗi hiển thị (vd. "8 giây"); gọi lại khi đổi ngôn ngữ qua refresh()
export function slider({ labelKey, min = 0, max = 100, step = 1, value = 0, format = String, onInput } = {}) {
  const id = nextId('slider');
  const out = h('output.slider__value.mono', { for: id });
  const input = h('input.slider__input', { id, type: 'range', min, max, step, value });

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
  paint();

  const el = h('div.slider', {}, [
    h('div.slider__head', {}, [i18nText(labelKey, 'label', { class: 'field__label', for: id }), out]),
    input,
  ]);
  el.refresh = paint;
  return el;
}
