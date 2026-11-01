import { h, nextId } from '../../lib/dom.js';
import { labelNode } from './text.js';

// tabs: [{ id, labelKey }]. renderPanel(id) trả nội dung panel. Mũi tên trái/phải, Home/End theo WAI-ARIA.
export function tabs({ items, active = items[0].id, renderPanel, onChange } = {}) {
  const base = nextId('tabs');
  let current = active;

  const tabEls = items.map((item) => h('button.tabs__tab', {
    type: 'button',
    role: 'tab',
    id: `${base}-${item.id}`,
    'aria-controls': `${base}-panel`,
    dataset: { id: item.id },
    onclick: () => select(item.id, false),
  }, labelNode(item)));

  const list = h('div.tabs__list', { role: 'tablist' }, [...tabEls, h('span.tabs__ink', { 'aria-hidden': 'true' })]);
  const panel = h('div.tabs__panel', { role: 'tabpanel', id: `${base}-panel`, tabindex: '0' });

  function moveInk() {
    const tab = tabEls.find((t) => t.dataset.id === current);
    const ink = list.querySelector('.tabs__ink');
    ink.style.width = `${tab.offsetWidth}px`;
    ink.style.transform = `translateX(${tab.offsetLeft}px)`;
  }

  function select(id, focus) {
    current = id;
    for (const tab of tabEls) {
      const on = tab.dataset.id === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    }
    panel.setAttribute('aria-labelledby', `${base}-${id}`);
    panel.replaceChildren(renderPanel?.(id) ?? '');
    requestAnimationFrame(moveInk);
    onChange?.(id);
  }

  list.addEventListener('keydown', (e) => {
    const i = items.findIndex((it) => it.id === current);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(items[(next + items.length) % items.length].id, true);
  });

  // Đổi ngôn ngữ làm đổi bề rộng chữ → vạch dưới phải đo lại
  new ResizeObserver(moveInk).observe(list);
  select(current, false);
  return h('div.tabs', {}, [list, panel]);
}
