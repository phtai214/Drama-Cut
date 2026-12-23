'use strict';
// Every select keeps its value, options and events. Only the list it opens is drawn here, because the list
// of macOS and iOS ignores the page's look. One place covers all current and future selects.
let pickMenu = null;
const pickNames = () => Object.values(writers).flat();
function closePick(focus) {
  if (!pickMenu) return;
  const { box, select } = pickMenu;
  pickMenu = null;
  box.remove();
  select.removeAttribute('aria-expanded');
  if (focus && select.isConnected) select.focus({ preventScroll: true });
}
function openPick(select) {
  closePick();
  const options = [...select.options].filter((o) => !o.hidden),
    box = document.createElement('div'),
    known = pickNames();
  let group = null;
  box.className = 'pickMenu';
  box.setAttribute('popover', 'manual');
  box.innerHTML =
    (options.length > 12
      ? '<label class="pickFind">' +
        ico('search') +
        '<input type="search" placeholder="Tìm nhanh…" aria-label="Tìm trong danh sách"></label>'
      : '') +
    '<div class="pickList" role="listbox" tabindex="-1" aria-label="' +
    esc(select.getAttribute('aria-label') || select.closest('label')?.firstChild?.textContent || 'Chọn') +
    '">' +
    options
      .map((o, i) => {
        const head = o.parentElement.label && o.parentElement !== group ? o.parentElement.label : '';
        group = o.parentElement;
        return (
          (head ? '<small class="pickGroup">' + esc(head) + '</small>' : '') +
          '<div role="option" id="pick-' +
          i +
          '" data-pick="' +
          i +
          '" aria-selected="' +
          o.selected +
          '" aria-disabled="' +
          o.disabled +
          '">' +
          (known.includes(o.text) ? wIcon(o.text) : '') +
          '<span>' +
          esc(o.text) +
          (o.dataset.note ? '<small>' + esc(o.dataset.note) + '</small>' : '') +
          '</span>' +
          ico('check') +
          '</div>'
        );
      })
      .join('') +
    '<p class="pickNone" hidden>Không có mục phù hợp</p></div>';
  // A modal dialog makes everything outside it inert, so its lists open inside it.
  (select.closest('dialog') || document.body).append(box);
  box.showPopover?.();
  select.setAttribute('aria-expanded', 'true');
  pickMenu = { box, select, options, active: -1, typed: '', typedAt: 0 };
  refresh();
  seatPick();
  const find = box.querySelector('input');
  if (find) find.oninput = () => filterPick(find.value);
  (find || box.querySelector('.pickList')).focus({ preventScroll: true });
  activePick(options.findIndex((o) => o.selected));
  box.onkeydown = pickKey;
  box.onmousemove = (e) => {
    const row = e.target.closest('[data-pick]');
    if (row && +row.dataset.pick !== pickMenu.active) activePick(+row.dataset.pick, false);
  };
  box.onclick = (e) => {
    const row = e.target.closest('[data-pick]');
    e.stopPropagation();
    if (row) takePick(+row.dataset.pick);
  };
}
function seatPick() {
  const { box, select } = pickMenu,
    r = select.getBoundingClientRect(),
    room = { below: innerHeight - r.bottom - 14, above: r.top - 14 };
  box.style.minWidth = Math.max(r.width, 148) + 'px';
  box.style.maxHeight = '';
  const up = room.below < Math.min(box.offsetHeight, 220) && room.above > room.below;
  box.style.maxHeight = Math.min(360, up ? room.above : room.below) + 'px';
  box.classList.toggle('up', up);
  box.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - box.offsetWidth - 8)) + 'px';
  box.style.top = (up ? r.top - box.offsetHeight - 6 : r.bottom + 6) + 'px';
}
const pickRows = () => [...pickMenu.box.querySelectorAll('[data-pick]')];
function activePick(i, scroll = true) {
  const { box } = pickMenu;
  pickMenu.active = i;
  for (const row of pickRows()) row.classList.toggle('active', +row.dataset.pick === i);
  const row = box.querySelector('.active');
  (box.querySelector('input') || box.querySelector('.pickList')).setAttribute('aria-activedescendant', row?.id || '');
  if (row && scroll) row.scrollIntoView({ block: 'nearest' });
}
const plainText = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd');
function filterPick(text) {
  const words = plainText(text).split(/\s+/).filter(Boolean),
    rows = pickRows();
  for (const row of rows) row.hidden = !words.every((w) => plainText(row.textContent).includes(w));
  for (const head of pickMenu.box.querySelectorAll('.pickGroup')) head.hidden = !!words.length;
  const first = rows.find((row) => !row.hidden);
  pickMenu.box.querySelector('.pickNone').hidden = !!first;
  activePick(first ? +first.dataset.pick : -1);
}
function takePick(i) {
  const { select, options } = pickMenu,
    option = options[i];
  if (!option || option.disabled) return;
  const changed = !option.selected;
  closePick(true);
  if (!changed) return;
  option.selected = true;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  // Some choices redraw the page, so the keyboard returns to the new copy of the same field.
  if (!select.isConnected && select.id) document.getElementById(select.id)?.focus({ preventScroll: true });
}
function pickKey(e) {
  const midWord = pickMenu.typed && Date.now() - pickMenu.typedAt < 700;
  const typing = e.target.matches('input'),
    rows = pickRows().filter((row) => !row.hidden && row.getAttribute('aria-disabled') !== 'true'),
    at = rows.findIndex((row) => +row.dataset.pick === pickMenu.active),
    to = (n) => rows.length && activePick(+rows[Math.max(0, Math.min(rows.length - 1, n))].dataset.pick);
  e.stopPropagation();
  if (e.key === 'Tab') return closePick(true);
  if (e.key === 'ArrowDown') to(at + 1);
  else if (e.key === 'ArrowUp') to(at - 1);
  else if (e.key === 'Home' && !typing) to(0);
  else if (e.key === 'End' && !typing) to(rows.length - 1);
  else if (e.key === 'Escape') closePick(true);
  else if (e.key === 'Enter' || (e.key === ' ' && !typing && !midWord)) takePick(pickMenu.active);
  else if (!typing && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
    pickMenu.typed = (Date.now() - pickMenu.typedAt < 700 ? pickMenu.typed : '') + plainText(e.key);
    pickMenu.typedAt = Date.now();
    const hit = rows.findIndex((row) => plainText(row.textContent).startsWith(pickMenu.typed));
    if (hit >= 0) to(hit);
  } else return;
  e.preventDefault();
}
const pickable = (e) => {
  const select = e.target.closest?.('select');
  return select && !select.disabled && !select.multiple && select.size < 2 ? select : null;
};
document.addEventListener(
  'mousedown',
  (e) => {
    const select = pickable(e),
      open = pickMenu?.select;
    if (pickMenu && !pickMenu.box.contains(e.target)) closePick();
    if (!select || e.button) return;
    e.preventDefault();
    if (select === open) select.focus({ preventScroll: true });
    else openPick(select);
  },
  true,
);
document.addEventListener(
  'keydown',
  (e) => {
    const select = pickable(e);
    if (!select || ![' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    openPick(select);
  },
  true,
);
addEventListener('resize', () => closePick());
document.addEventListener('scroll', (e) => pickMenu && !pickMenu.box.contains(e.target) && closePick(), true);
