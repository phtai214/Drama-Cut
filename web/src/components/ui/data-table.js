// Bảng dữ liệu kiểu shadcn Data Table: header dính, bấm tiêu đề cột để sắp xếp (tăng → giảm → bỏ),
// chọn hàng bằng chuột hoặc ↑↓, Enter mở. Chỉ hàng đang chọn nằm trong thứ tự Tab (roving tabindex).
// columns: [{ id, labelKey, align: 'end', sortable, width, render(row) → node | string, class | class(row) }]
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from './text.js';

const SORT_ICON = { asc: 'ArrowUp', desc: 'ArrowDown' };
const NEXT_DIR = { none: 'asc', asc: 'desc', desc: null };

export function dataTable({ columns, getKey, onSelect, onOpen, onSort, labelKey, class: extraClass } = {}) {
  let rows = [];
  let selected = null;
  let sort = {};
  const body = h('tbody');

  const headCell = (col) => {
    const th = h(`th${col.align === 'end' ? '.is-end' : ''}`, { scope: 'col', class: typeof col.class === 'string' ? col.class : null, style: col.width ? { width: col.width } : null });
    if (!col.sortable) {
      if (col.labelKey) th.append(i18nText(col.labelKey));
      return th;
    }
    const cycle = () => {
      const dir = NEXT_DIR[sort.id === col.id ? sort.dir : 'none'];
      onSort?.(dir ? { id: col.id, dir } : {});
    };
    const btn = h('button.dt__sort', { type: 'button', onclick: cycle }, [i18nText(col.labelKey), h('span.dt__sort-icon')]);
    th.append(btn);
    th.syncSort = () => {
      const dir = sort.id === col.id ? sort.dir : null;
      th.setAttribute('aria-sort', dir ? `${dir}ending` : 'none');
      btn.querySelector('.dt__sort-icon').replaceChildren(icon(SORT_ICON[dir] ?? 'ArrowUpDown'));
      btn.classList.toggle('is-active', Boolean(dir));
    };
    th.syncSort();
    return th;
  };
  const heads = columns.map(headCell);

  const table = h(`table.dt${extraClass ? `.${extraClass}` : ''}`, {}, [h('thead', {}, h('tr', {}, heads)), body]);
  if (labelKey) {
    table.dataset.i18nAttr = `aria-label:${labelKey}`;
    table.setAttribute('aria-label', t(labelKey));
  }

  const trs = () => [...body.querySelectorAll('tr[data-key]')];

  function select(key, { focus = false, notify = true } = {}) {
    selected = key;
    for (const tr of trs()) {
      const on = tr.dataset.key === key;
      tr.setAttribute('aria-selected', String(on));
      tr.tabIndex = on ? 0 : -1;
      if (on && focus) tr.focus();
    }
    if (!trs().some((tr) => tr.tabIndex === 0)) trs()[0]?.setAttribute('tabindex', '0');
    const row = rows.find((r) => getKey(r) === key);
    if (notify && row) onSelect?.(row);
  }

  function rowEl(row) {
    const key = getKey(row);
    return h('tr', {
      dataset: { key },
      tabindex: '-1',
      'aria-selected': 'false',
      onclick: () => select(key),
      ondblclick: () => onOpen?.(row),
    }, columns.map((col) => {
      const v = col.render(row);
      const cls = typeof col.class === 'function' ? col.class(row) : col.class;
      return h(`td${col.align === 'end' ? '.is-end' : ''}`, { class: cls || null }, v instanceof Node ? v : [v ?? '–']);
    }));
  }

  body.addEventListener('keydown', (e) => {
    const list = trs();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'Enter') return onOpen?.(rows.find((r) => getKey(r) === list[i].dataset.key));
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (next === undefined || !list[next]) return;
    e.preventDefault();
    select(list[next].dataset.key, { focus: true });
  });

  return {
    el: table,
    // empty: node hiện trong một hàng khi không có dữ liệu (đang tải, trống, lọc không ra)
    setRows(next, { empty } = {}) {
      rows = next;
      if (!rows.length && empty) {
        body.replaceChildren(h('tr.dt__empty', {}, h('td', { colspan: columns.length }, empty)));
        return;
      }
      body.replaceChildren(...rows.map(rowEl));
      select(rows.some((r) => getKey(r) === selected) ? selected : null, { notify: false });
    },
    setSort(next) {
      sort = next ?? {};
      heads.forEach((th) => th.syncSort?.());
    },
    select,
    get selected() {
      return selected;
    },
  };
}
