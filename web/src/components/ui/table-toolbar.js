// Thanh công cụ của bảng (shadcn DataTableToolbar): ô tìm có icon, bộ lọc nhiều lựa chọn có số đếm
// (DataTableFacetedFilter), nút "Xóa lọc" khi đang lọc, số kết quả "3 / 4".
import { h, nextId } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { anchorBelow } from '../../lib/popover.js';
import { button } from './button.js';
import { i18nText, labelNode } from './text.js';

export function searchInput({ placeholderKey, onInput }) {
  const input = h('input.search__input', {
    type: 'search',
    placeholder: t(placeholderKey),
    'aria-label': t(placeholderKey),
    dataset: { i18nAttr: `placeholder:${placeholderKey};aria-label:${placeholderKey}` },
    oninput: (e) => onInput(e.target.value),
  });
  const el = h('label.search', {}, [icon('Search'), input]);
  el.input = input;
  return el;
}

// Mỗi bộ lọc một icon (F13, hết lặp SlidersHorizontal): theo đuôi labelKey, truyền `icon` để đổi
const FACET_ICONS = { film: 'Film', series: 'Film', week: 'CalendarRange', type: 'Shapes', kind: 'Shapes', state: 'CircleDashed', tag: 'Flame', batch: 'Package' };
const facetIcon = (labelKey) => FACET_ICONS[labelKey.split('.').pop()] ?? 'CirclePlus';

// options: [{ value, labelKey }] hoặc { value, label } (tên phim: chữ có sẵn, không qua i18n); setCounts({value: n}) cập nhật số đếm; onChange(Set)
export function facetedFilter({ labelKey, options, onChange, icon: iconName = facetIcon(labelKey) }) {
  const id = nextId('facet');
  let selected = new Set();
  const chips = h('span.facet__chips');
  const trigger = h('button.facet__trigger', { type: 'button', popovertarget: id, 'aria-haspopup': 'true', 'aria-expanded': 'false' }, [
    icon(iconName), i18nText(labelKey), chips,
  ]);

  const rows = options.map((o) => {
    const box = h('input.facet__check', { type: 'checkbox', value: o.value, onchange: () => toggle(o.value, box.checked) });
    const count = h('span.facet__count.mono');
    return { o, box, count, el: h('label.facet__option', {}, [box, labelNode(o, 'span', { class: 'facet__label' }), count]) };
  });
  const clear = button({ labelKey: 'table.clearFilter', variant: 'ghost', size: 'sm', class: 'facet__clear', onClick: () => set(new Set(), true) });
  const panel = h('div.facet__panel.popover-glass', { id, popover: 'auto' }, [h('div.facet__list', {}, rows.map((r) => r.el)), clear]);
  anchorBelow(panel, trigger, { align: 'start' });

  function sync() {
    rows.forEach((r) => { r.box.checked = selected.has(r.o.value); });
    clear.hidden = !selected.size;
    trigger.classList.toggle('is-active', selected.size > 0);
    // ≤2 lựa chọn: hiện tên ngay trên nút; nhiều hơn: "3 đã chọn"
    const picked = rows.filter((r) => selected.has(r.o.value));
    chips.replaceChildren(...(picked.length > 2
      ? [i18nText('table.selected', 'span', { class: 'facet__chip' }, { n: picked.length })]
      : picked.map((r) => labelNode(r.o, 'span', { class: 'facet__chip' }))));
  }

  function set(next, notify) {
    selected = next;
    sync();
    if (notify) onChange(new Set(selected));
  }

  function toggle(value, on) {
    const next = new Set(selected);
    if (on) next.add(value);
    else next.delete(value);
    set(next, true);
  }

  sync();
  const el = h('div.facet', {}, [trigger, panel]);
  el.setCounts = (counts) => rows.forEach((r) => { r.count.textContent = String(counts[r.o.value] ?? 0); });
  el.reset = () => set(new Set(), false);
  // Đặt lựa chọn từ ngoài (vd. bấm ô "Cảnh báo" ở dải tổng quan Thư viện) và báo onChange
  el.setValue = (values) => set(new Set(values), true);
  return el;
}

// Gom các phần thành một hàng: [tìm][lọc…][Xóa lọc] ……… [số kết quả][nút chính]
export function tableToolbar({ start, end, onReset }) {
  const reset = button({ labelKey: 'table.reset', variant: 'ghost', size: 'sm', icon: 'X', onClick: onReset });
  const count = h('span.toolbar__count.mono', { 'aria-live': 'polite' });
  const el = h('div.toolbar', {}, [h('div.toolbar__start', {}, [...start, reset]), h('div.toolbar__end', {}, [count, ...end])]);
  el.setState = ({ filtering, shown, total }) => {
    reset.hidden = !filtering;
    count.textContent = filtering ? `${shown} / ${total}` : '';
  };
  el.setState({ filtering: false });
  return el;
}
