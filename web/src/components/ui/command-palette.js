// Command palette ⌘K (mẫu shadcn CommandDialog): kính nổi, ô gõ trên cùng, danh sách chia nhóm có tiêu đề,
// mỗi dòng icon · nhãn (phần khớp tô) · dòng phụ · phím tắt bên phải. ↑↓ chọn, Enter chạy, Esc đóng.
// Lệnh lấy từ lib/commands.js lúc mở. Một palette mở một lúc; đóng thì trả focus về chỗ cũ.
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { matchRange } from '../../lib/fuzzy.js';
import { comboKeys } from '../../lib/shortcuts.js';
import { collectCommands, rankCommands, readRecent, pushRecent } from '../../lib/commands.js';
import { enter } from '../../lib/motion.js';
import { kbd } from './kbd.js';
import { i18nText } from './text.js';

let current = null;

function labelNode(label, query) {
  const r = matchRange(query, label);
  if (!r) return h('span.cmd__label', {}, label);
  return h('span.cmd__label', {}, [label.slice(0, r[0]), h('mark', {}, label.slice(r[0], r[1])), label.slice(r[1])]);
}

export const isPaletteOpen = () => Boolean(current);

export function openPalette({ query = '' } = {}) {
  if (current) return current.focus();
  const id = nextId('cmd');
  const listId = `${id}-list`;
  const returnTo = document.activeElement;
  let flat = [];
  let active = -1;

  const input = h('input.cmd__input', {
    type: 'text', value: query, autocomplete: 'off', spellcheck: 'false', role: 'combobox',
    'aria-expanded': 'true', 'aria-controls': listId, 'aria-autocomplete': 'list',
    'aria-label': t('palette.label'), placeholder: t('palette.placeholder'),
  });
  const list = h('div.cmd__list', { id: listId, role: 'listbox', 'aria-label': t('palette.results') });
  const foot = h('footer.cmd__foot', { 'aria-hidden': 'true' }, [
    h('span.cmd__hint', {}, [kbd(['↑', '↓']), t('palette.hintMove')]),
    h('span.cmd__hint', {}, [kbd(['↵']), t('palette.hintRun')]),
    h('span.cmd__hint', {}, [kbd(['Esc']), t('palette.hintClose')]),
  ]);
  const dialog = h('dialog.cmd', { 'aria-label': t('palette.label'), 'data-liquid': '' }, [
    h('div.cmd__head', {}, [icon('Search'), input]),
    list,
    foot,
  ]);

  const optId = (i) => `${id}-opt-${i}`;
  function setActive(i) {
    active = i;
    list.querySelectorAll('[role="option"]').forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
    const el = list.querySelector(`#${optId(i)}`);
    input.setAttribute('aria-activedescendant', el ? el.id : '');
    el?.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const q = input.value;
    const groups = rankCommands(q, collectCommands(), { recent: readRecent() });
    flat = groups.flatMap((g) => g.items);
    if (!flat.length) {
      list.replaceChildren(h('p.cmd__empty', {}, q.trim() ? t('palette.empty', { query: q.trim() }) : t('palette.emptyIdle')));
      active = -1;
      input.setAttribute('aria-activedescendant', '');
      return;
    }
    let i = 0;
    list.replaceChildren(...groups.map((g) => {
      const headId = `${id}-g-${g.group}`;
      return h('div.cmd__group', { role: 'group', 'aria-labelledby': headId }, [
        i18nText(`palette.group.${g.group}`, 'div', { class: 'cmd__group-head', id: headId }),
        ...g.items.map((c) => {
          const k = i++;
          return h('div.cmd__item', {
            id: optId(k), role: 'option', 'aria-selected': 'false',
            onmousedown: (e) => { e.preventDefault(); run(k); },
            onmousemove: () => active !== k && setActive(k),
          }, [
            icon(c.icon ?? 'CornerDownLeft'),
            h('span.cmd__main', {}, [labelNode(c.label, q), c.sub ? h('span.cmd__sub', { title: c.sub }, c.sub) : null]),
            c.keys ? kbd(comboKeys(c.keys)) : null,
          ]);
        }),
      ]);
    }));
    setActive(0);
  }

  function run(i) {
    const c = flat[i];
    if (!c) return;
    pushRecent(c.id);
    close();
    // Chạy sau khi hộp thoại đóng hẳn: lệnh mở hộp thoại khác (Thêm series, bảng phím tắt) không bị chồng
    queueMicrotask(() => c.run());
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = flat.length;
      if (n) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      run(active);
    }
  });
  dialog.addEventListener('mousedown', (e) => e.target === dialog && close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    current = null;
    if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
  });

  document.body.append(dialog);
  dialog.showModal();
  render();
  input.focus();
  input.select();
  enter(dialog, { y: -6 });
  current = { close, focus: () => input.focus() };
  return current;
}

export function togglePalette() {
  if (current) current.close();
  else openPalette();
}
