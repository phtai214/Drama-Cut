// Bảng body ở bước 3 (09/11/2026: body theo loại hook): mỗi hàng một body: tên · loại A/B/C · số video · tập dùng
// (Tự động hoặc từ…đến trong dải miễn phí) · độ dài min–max (ô mm:ss + thanh kéo) · xóa. Dưới bảng: Thêm body + tổng.
// Đổi loại / số video / thêm / xóa → tỉ lệ A:B:C và tổng số video tính lại từ body, cả bước vẽ lại (vòng tỉ lệ đi theo).
// Độ dài và tập chỉ ghi vào body, không vẽ lại (đang kéo / gõ không mất focus). Luôn ghi theo chỉ số vào draft.bodies
// hiện tại (không giữ object cũ trong closure: bản nháp thay mảng body sau mỗi lần ghi).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { rangeDual } from '../../components/ui/range-dual.js';
import { segmented } from '../../components/ui/segmented.js';
import { stepper } from '../../components/ui/stepper.js';
import { i18nText } from '../../components/ui/text.js';
import { addBody, clock, parseClock, rangeStats, removeBody, TYPES, withBodies } from './wizard-model.js';

// Thanh kéo 1:00–8:00, nấc 5 giây (ngoài khoảng này vẫn gõ được trong ô)
const SLIDE = { min: 60, max: 480, step: 5 };
const toIdx = (sec) => Math.round((Math.max(SLIDE.min, Math.min(SLIDE.max, sec)) - SLIDE.min) / SLIDE.step);
const fromIdx = (i) => SLIDE.min + i * SLIDE.step;
const AUTO = '';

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

// Tập body: "Tự động" (Claude chọn trong dải miễn phí) hoặc từ…đến; đổi "từ" mà "đến" nhỏ hơn thì kéo "đến" theo
function rangeCell(body, labels, onCommit) {
  const opts = (from) => labels.slice(from).map((l) => ({ value: l, label: l }));
  const cell = h('div.body-eps');
  const paint = () => {
    const r = body().range;
    const start = menuSelect({ variant: 'field', ariaKey: 'wizard.req.bodyFrom', value: r?.[0] ?? AUTO, options: [{ value: AUTO, labelKey: 'wizard.req.bodyAuto' }, ...opts(0)], onChange: (v) => {
      if (v === AUTO) onCommit(null);
      else {
        const end = r && labels.indexOf(r[1]) >= labels.indexOf(v) ? r[1] : labels.at(-1);
        onCommit([v, end]);
      }
      paint();
    } });
    const parts = [start];
    if (r) {
      parts.push(h('span.body-len__sep', {}, '–'), menuSelect({ variant: 'field', ariaKey: 'wizard.req.bodyTo', value: r[1], options: opts(labels.indexOf(r[0])), onChange: (v) => { onCommit([r[0], v]); paint(); } }));
    }
    cell.replaceChildren(...parts);
  };
  paint();
  return cell;
}

export function bodyTable(series, draft, apply) {
  // apply(nextDraft, rebuild): rebuild = tỉ lệ / số video đổi → bước vẽ lại
  const set = (i, patch) => apply({ ...draft, bodies: draft.bodies.map((b, k) => (k === i ? { ...b, ...patch } : b)) }, false);
  const restructure = (bodies) => apply(withBodies(draft, bodies), true);
  const labels = rangeStats(series, draft.bodyRange).eps.map((e) => e.label);

  const rows = draft.bodies.map((b, i) => {
    const cur = () => draft.bodies[i];
    const minIn = timeInput('wizard.req.bodyMin', b.min, (v) => { set(i, { min: v }); slide.setValue([toIdx(cur().min), toIdx(cur().max)]); });
    const maxIn = timeInput('wizard.req.bodyMax', b.max, (v) => { set(i, { max: v }); slide.setValue([toIdx(cur().min), toIdx(cur().max)]); });
    const slide = rangeDual({
      count: (SLIDE.max - SLIDE.min) / SLIDE.step + 1, value: [toIdx(b.min), toIdx(b.max)], labelKey: 'wizard.req.bodyLen',
      format: (k) => clock(fromIdx(k)),
      onInput: ([a, z]) => { minIn.set(fromIdx(a)); maxIn.set(fromIdx(z)); },
      onChange: ([a, z]) => set(i, { min: fromIdx(a), max: fromIdx(z) }),
    });
    const type = segmented({
      size: 'sm', value: b.type, options: TYPES.map((ty) => ({ value: ty, label: ty })),
      onChange: (ty) => restructure(draft.bodies.map((x, k) => (k === i ? { ...x, type: ty } : x))),
    });
    type.setAttribute('aria-label', t('wizard.req.bodyType', { name: b.name }));
    type.classList.add('body-type');
    type.dataset.type = b.type;
    return h('tr', { dataset: { type: b.type } }, [
      h('th.mono', { scope: 'row' }, b.name),
      h('td', {}, type),
      h('td', {}, stepper({ labelKey: 'wizard.req.bodyOutputs', value: b.outputs, min: 1, max: 50, onChange: (n) => restructure(draft.bodies.map((x, k) => (k === i ? { ...x, outputs: n } : x))) })),
      h('td', {}, rangeCell(cur, labels, (range) => set(i, { range }))),
      h('td.body-len', {}, [h('div.body-len__inputs', {}, [minIn, h('span.body-len__sep', {}, '–'), maxIn]), slide]),
      h('td.body-act', {}, draft.bodies.length > 1
        ? button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Trash2', tooltipKey: 'wizard.req.bodyRemove', onClick: () => apply(removeBody(draft, i), true) })
        : null),
    ]);
  });

  const add = button({ size: 'sm', icon: 'Plus', labelKey: 'wizard.req.bodyAdd', onClick: () => apply(addBody(draft), true) });
  const sum = h('span.body-foot__sum.mono', {}, [
    ...TYPES.filter((ty) => draft.ratio[ty] > 0).map((ty) => typeSwatch(ty, draft.ratio[ty])),
    i18nText('wizard.req.bodySum', 'span', {}, { n: draft.bodies.length, total: draft.count }),
  ]);
  return h('div.body-wrap', {}, [
    h('table.body-table', {}, [
      h('thead', {}, h('tr', {}, [...['body', 'type', 'outputs', 'eps', 'length'].map((k) => i18nText(`wizard.req.col.${k}`, 'th', { scope: 'col' })), h('th', { scope: 'col', 'aria-label': t('wizard.req.col.actions') })])),
      h('tbody', {}, rows),
    ]),
    h('div.body-foot', {}, [add, sum]),
  ]);
}
