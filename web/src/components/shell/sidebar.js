import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { SCREENS, toHash } from '../../router.js';
import { i18nText } from '../ui/text.js';
import { button } from '../ui/button.js';
import { NAV_ICONS } from './nav-icons.js';
import { attachRail } from './sidebar-rail.js';
import { toggleSidebar } from '../../lib/sidebar-motion.js';
import { createQuota } from './sidebar-quota.js';
import { createPetLane } from './pet-lane.js';

// Không hiện số phím tắt ⌘1–7 trên sidebar (F13): phím vẫn chạy, xem trong bảng `?` và ⌘K.
// Thu gọn thì nhãn ẩn (vẫn đọc được bởi trình đọc màn hình) và hiện bằng viên kính khi rê (sidebar-rail.js).
function navItem(name) {
  return h('a.side__item', { href: toHash(name), dataset: { screen: name } }, [
    h('span.side__icon', {}, icon(NAV_ICONS[name])),
    i18nText(`nav.${name}`, 'span', { class: 'side__label' }),
  ]);
}

export function createSidebar(prefs, reports) {
  const items = SCREENS.map(navItem);
  items.splice(SCREENS.indexOf('hooks') + 1, 0,
    h('a.side__item', { href: '/hook-ai/', dataset: { screen: 'hook-ai' }, title: 'Hook AI' }, [
      h('span.side__icon', {}, icon('Film')),
      h('span.side__label', {}, 'Hook AI'),
    ]));
  const toggle = button({
    variant: 'ghost',
    size: 'sm',
    iconOnly: true,
    icon: 'PanelLeft',
    tooltipKey: 'shell.toggleSidebar',
    class: 'side__toggle',
    onClick: () => toggleSidebar(prefs),
  });
  toggle.dataset.tipSide = 'right';
  // Thu gọn: icon đổi thành "mở ra" để rõ việc nút sẽ làm
  const syncToggle = ({ sidebarCollapsed }) => {
    toggle.setAttribute('aria-expanded', String(!sidebarCollapsed));
    toggle.replaceChildren(icon(sidebarCollapsed ? 'PanelLeftOpen' : 'PanelLeft'));
  };

  const nav = h('nav.side__nav', { dataset: { i18nAttr: 'aria-label:nav.label' }, 'aria-label': t('nav.label') }, items);
  const rail = attachRail(nav, items, prefs);
  const quota = createQuota(prefs, reports);
  const pet = createPetLane(prefs);

  const el = h('aside.shell__side', {}, [
    h('div.side__head', {}, [
      // Logo chữ 2 bản sáng/tối (Trace thiết kế 06/11/2026); thu gọn chỉ còn dấu (= favicon)
      h('a.side__brand', { href: toHash('library'), 'aria-label': t('app.name') }, [
        h('span.side__mark', { 'aria-hidden': 'true' }),
        h('img.side__logo.is-light', { src: '/brand/dramacut-light.svg', alt: '', 'aria-hidden': 'true' }),
        h('img.side__logo.is-dark', { src: '/brand/dramacut-dark.svg', alt: '', 'aria-hidden': 'true' }),
      ]),
    ]),
    nav,
    h('div.side__foot', {}, [pet.el, quota.el, quota.ring, toggle]),
  ]);

  syncToggle(prefs.get());
  prefs.subscribe((next, prev) => {
    if (next.sidebarCollapsed === prev.sidebarCollapsed) return;
    syncToggle(next);
    rail.relayout();
  });

  return {
    el,
    setActive(name) {
      for (const item of items) {
        if (item.dataset.screen === name) {
          item.setAttribute('aria-current', 'page');
          rail.setActive(item);
        } else item.removeAttribute('aria-current');
      }
    },
  };
}
