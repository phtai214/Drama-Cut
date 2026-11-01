import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { SCREENS, toHash } from '../../router.js';
import { i18nText } from '../ui/text.js';

const ICONS = {
  library: 'Library',
  wizard: 'SquarePlus',
  queue: 'ListOrdered',
  studio: 'Clapperboard',
  hooks: 'Sparkles',
  reports: 'ChartColumn',
  settings: 'Settings',
};

function navItem(name, index) {
  const key = `nav.${name}`;
  // Khi thu gọn chỉ còn icon: data-tip (tooltip bên phải) thay cho chữ
  return h('a.side__item', {
    href: toHash(name),
    dataset: { screen: name, tip: t(key), tipSide: 'right', i18nAttr: `data-tip:${key}` },
  }, [icon(ICONS[name]), i18nText(key, 'span', { class: 'side__label' }), h('kbd.side__kbd', {}, `⌘${index + 1}`)]);
}

export function createSidebar() {
  const items = SCREENS.map(navItem);

  const el = h('aside.shell__side', {}, [
    h('a.side__brand', { href: toHash('library') }, [
      h('span.side__mark', { 'aria-hidden': 'true' }),
      i18nText('app.name', 'span', { class: 'side__label' }),
    ]),
    h('nav.side__nav', { dataset: { i18nAttr: 'aria-label:nav.label' }, 'aria-label': t('nav.label') }, items),
    // Chỉ tiêu theo phim lấy từ Settings (F02); F01 chỉ dành chỗ
    h('section.side__quota', {}, [
      i18nText('shell.quotaTitle', 'h2', { class: 'side__quota-title' }),
      i18nText('shell.quotaEmpty', 'p', { class: 'side__quota-empty' }),
    ]),
  ]);

  return {
    el,
    setActive(name) {
      for (const item of items) {
        if (item.dataset.screen === name) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
      }
    },
  };
}
