// Bảng body ở bước 3: mỗi body một hàng: tên · số video (A/B/C chia đều) · min–max (ô mm:ss + thanh kéo hai đầu) · xóa.
// Dưới bảng: Thêm body + tổng số video đã chia / số video của batch (lệch thì tô cảnh báo).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { rangeDual } from '../../components/ui/range-dual.js';
import { stepper } from '../../components/ui/stepper.js';
import { i18nText } from '../../components/ui/text.js';
import { addBody, canAddBody, clock, parseClock, removeBody, TYPES } from './wizard-model.js';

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

// onChange(bodies, rebuild): rebuild = số body đổi (thêm/xóa) → bước vẽ lại cả bảng
export function bodyTable(draft, perBody, onChange) {
  const total = h('span.body-foot__sum.mono');
  const syncSum = () => {
    const sum = draft.bodies.reduce((n, b) => n + b.outputs, 0);
    total.textContent = t('wizard.req.bodySum', { n: sum, total: draft.count });
    total.dataset.off = String(sum !== draft.count);
  };
  const commit = () => { onChange(draft.bodies.map((b) => ({ ...b }))); syncSum(); };
  const rows = draft.bodies.map((b, i) => {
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
      h('td.body-act', {}, draft.bodies.length > 1
        ? button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Trash2', tooltipKey: 'wizard.req.bodyRemove', onClick: () => onChange(removeBody(draft, i), true) })
        : null),
    ]);
  });
  const add = button({ size: 'sm', icon: 'Plus', labelKey: 'wizard.req.bodyAdd', disabled: !canAddBody(draft), onClick: () => onChange(addBody(draft), true) });
  if (!canAddBody(draft)) { add.dataset.tip = t('wizard.req.bodyAddMax'); add.dataset.i18nAttr = 'data-tip:wizard.req.bodyAddMax'; }
  syncSum();
  return h('div.body-wrap', {}, [
    h('table.body-table', {}, [
      h('thead', {}, h('tr', {}, [...['body', 'outputs', 'types', 'length'].map((k) => i18nText(`wizard.req.col.${k}`, 'th', { scope: 'col' })), h('th', { scope: 'col', 'aria-label': t('wizard.req.col.actions') })])),
      h('tbody', {}, rows),
    ]),
    h('div.body-foot', {}, [add, total]),
  ]);
}
