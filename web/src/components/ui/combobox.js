// Combobox (shadcn Combobox / Command): ô gõ + danh sách gợi ý chia nhóm ngay dưới ô.
// ↑↓ chọn, Enter lấy, Esc đóng danh sách (không đóng modal), chuột bấm lấy. Theo mẫu WAI-ARIA combobox.
// search(query) → [{ id, groupKey, title, sub, end, data }]; onPick(item); onInput(text) mỗi lần gõ.
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { matchRange } from '../../lib/fuzzy.js';
import { i18nText } from './text.js';

function titleNode(title, query) {
  const r = matchRange(query, title);
  if (!r) return h('span.combo__title', {}, title);
  return h('span.combo__title', {}, [title.slice(0, r[0]), h('mark', {}, title.slice(r[0], r[1])), title.slice(r[1])]);
}

export function combobox({ labelKey, placeholderKey, value = '', search, onPick, onInput, emptyKey }) {
  const id = nextId('combo');
  const listId = `${id}-list`;
  let items = [];
  let active = -1;

  const input = h('input.field__input.combo__input', {
    id, value, type: 'text', autocomplete: 'off', spellcheck: 'false', role: 'combobox',
    'aria-expanded': 'false', 'aria-controls': listId, 'aria-autocomplete': 'list',
    placeholder: t(placeholderKey), dataset: { i18nAttr: `placeholder:${placeholderKey}` },
  });
  const list = h('div.combo__list.popover-glass', { id: listId, role: 'listbox', hidden: true, 'aria-labelledby': `${id}-label` });

  const optionId = (i) => `${id}-opt-${i}`;

  function setActive(i) {
    active = i;
    list.querySelectorAll('[role="option"]').forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
    const el = list.querySelector(`#${optionId(i)}`);
    input.setAttribute('aria-activedescendant', el ? el.id : '');
    el?.scrollIntoView({ block: 'nearest' });
  }

  function open(isOpen) {
    list.hidden = !isOpen;
    input.setAttribute('aria-expanded', String(isOpen));
  }

  function render() {
    const query = input.value;
    items = search(query);
    if (!items.length) {
      list.replaceChildren(emptyKey ? i18nText(emptyKey, 'p', { class: 'combo__empty' }) : '');
      open(Boolean(emptyKey && query.trim()));
      active = -1;
      return;
    }
    const nodes = [];
    let group = null;
    items.forEach((it, i) => {
      if (it.groupKey !== group) {
        group = it.groupKey;
        nodes.push(i18nText(group, 'div', { class: 'combo__group', role: 'presentation' }));
      }
      nodes.push(h('div.combo__option', {
        id: optionId(i), role: 'option', 'aria-selected': 'false',
        // mousedown thay cho click: chặn ô mất focus trước khi kịp lấy
        onmousedown: (e) => { e.preventDefault(); pick(i); },
        onmousemove: () => active !== i && setActive(i),
      }, [
        h('span.combo__main', {}, [titleNode(it.title, query), it.sub ? h('span.combo__sub.mono', { title: it.sub }, it.sub) : null]),
        it.end ? h('span.combo__end', {}, it.end) : null,
      ]));
    });
    list.replaceChildren(...nodes);
    open(true);
    setActive(0);
  }

  function pick(i) {
    const it = items[i];
    if (!it) return;
    input.value = it.title;
    open(false);
    onPick(it);
  }

  input.addEventListener('input', () => {
    onInput?.(input.value);
    render();
  });
  input.addEventListener('focus', render);
  input.addEventListener('blur', () => open(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !list.hidden) {
      // Esc lần đầu chỉ đóng gợi ý; lần sau mới tới modal
      e.preventDefault();
      e.stopPropagation();
      return open(false);
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) return render();
      const n = items.length;
      if (n) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
      return;
    }
    if (e.key === 'Enter' && !list.hidden && active >= 0) {
      e.preventDefault();
      pick(active);
    }
  });

  const el = h('div.field.combo', {}, [
    i18nText(labelKey, 'label', { class: 'field__label', for: id, id: `${id}-label` }),
    h('div.combo__box', {}, [icon('Search'), input, list]),
  ]);
  el.input = input;
  return el;
}
