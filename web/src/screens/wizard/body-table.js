// Bảng body ở bước 3: mỗi body một hàng: tên · số video (A/B/C chia đều) · min–max (ô mm:ss + thanh kéo hai đầu).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { rangeDual } from '../../components/ui/range-dual.js';
import { stepper } from '../../components/ui/stepper.js';
import { i18nText } from '../../components/ui/text.js';
import { clock, parseClock, TYPES } from './wizard-model.js';

// Thanh kéo 1:00–8:00, nấc 5 giây (ngoài khoảng này vẫn gõ được trong ô)
const SLIDE = { min: 60, max: 480, step: 5 };
const toIdx = (sec) => Math.round((Math.max(SLIDE.min, Math.min(SLIDE.max, sec)) - SLIDE.min) / SLIDE.step);
const fromIdx = (i) => SLIDE.min + i * SLIDE.step;

// Ô vuông loại hook 22px theo docs/03 + số
export const typeSwatch = (type, n) => h('span.type-count', {}, [badge({ tone: type }), h('span.mono', {}, String(n))]);

function timeInput(labelKey, sec, onCommit) {
  const input = h('input.field__input.mono.is-numeric.body-time', {
    type: 'text', inputmode: 'numeric', value: clock(sec), 'aria-label': t(labelKey), dataset: { i18nAttr: `aria-label:${labelKey}` },
  });
  input.addEventListener('change', () => {
    const v = parseClock(input.value);
    if (v == null) input.value = clock(sec);
    else onCommit(v);
  });
  input.set = (v) => { input.value = clock(v); };
  return input;
}

export function bodyTable(draft, perBody, onChange) {
  const commit = () => onChange(draft.bodies.map((b) => ({ ...b })));
  const rows = draft.bodies.map((b) => {
    const minIn = timeInput('wizard.req.bodyMin', b.min, (v) => { b.min = v; slide.setValue([toIdx(b.min), toIdx(b.max)]); commit(); });
    const maxIn = timeInput('wizard.req.bodyMax', b.max, (v) => { b.max = v; slide.setValue([toIdx(b.min), toIdx(b.max)]); commit(); });
    const slide = rangeDual({
      count: (SLIDE.max - SLIDE.min) / SLIDE.step + 1, value: [toIdx(b.min), toIdx(b.max)], labelKey: 'wizard.req.bodyLen',
      format: (i) => clock(fromIdx(i)),
      onInput: ([a, z]) => { minIn.set(fromIdx(a)); maxIn.set(fromIdx(z)); },
      onChange: ([a, z]) => { b.min = fromIdx(a); b.max = fromIdx(z); commit(); },
    });
    const types = perBody[b.name] ?? { A: 0, B: 0, C: 0 };
    return h('tr', {}, [
      h('th.mono', { scope: 'row' }, b.name),
      h('td', {}, stepper({ labelKey: 'wizard.req.bodyOutputs', value: b.outputs, min: 1, max: 50, onChange: (n) => { b.outputs = n; commit(); } })),
      h('td', {}, h('div.body-types', {}, TYPES.map((ty) => typeSwatch(ty, types[ty])))),
      h('td.body-len', {}, [h('div.body-len__inputs', {}, [minIn, h('span.body-len__sep', {}, '–'), maxIn]), slide]),
    ]);
  });
  return h('table.body-table', {}, [
    h('thead', {}, h('tr', {}, ['body', 'outputs', 'types', 'length'].map((k) => i18nText(`wizard.req.col.${k}`, 'th', { scope: 'col' })))),
    h('tbody', {}, rows),
  ]);
}
