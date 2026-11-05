import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { SCREENS, toHash } from '../../router.js';
import { i18nText } from '../ui/text.js';
import { button } from '../ui/button.js';
import { quotaDone } from '../../state/reports.js';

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

export function createSidebar(prefs, reports) {
  const items = SCREENS.map(navItem);
  // Nút thu gọn/mở nằm ngay trong sidebar (cạnh logo; khi thu gọn thì xếp dưới logo)
  const toggle = button({
    variant: 'ghost',
    size: 'sm',
    iconOnly: true,
    icon: 'PanelLeft',
    tooltipKey: 'shell.toggleSidebar',
    class: 'side__toggle',
    onClick: () => prefs.set({ sidebarCollapsed: !prefs.get().sidebarCollapsed }),
  });
  toggle.dataset.tipSide = 'right';
  const syncToggle = ({ sidebarCollapsed }) => toggle.setAttribute('aria-expanded', String(!sidebarCollapsed));
  syncToggle(prefs.get());
  prefs.subscribe(syncToggle);

  // Chỉ tiêu theo phim từ Cài đặt; số đã làm = creative đã giao (Báo cáo, F11), bấm mở tab Thống kê
  const quota = h('section.side__quota', {}, [i18nText('shell.quotaTitle', 'h2', { class: 'side__quota-title' })]);
  const quotaBody = h('div');
  quota.append(quotaBody);
  const quotaRow = (q, rows) => {
    const done = quotaDone(rows, q);
    const full = done != null && done >= q.target;
    return h('li', {}, h('a.side__quota-row', { href: toHash('reports', { id: 'stats' }), dataset: full ? { full: 'true' } : {} }, [
      h('span.side__quota-name', { title: q.title }, q.title),
      h('span.side__quota-count.mono', {}, [full ? icon('Check', { size: 12 }) : null, `${done ?? '–'}/${q.target}`]),
    ]));
  };
  const syncQuota = () => {
    const { quotas } = prefs.get();
    const rows = reports?.get().rows ?? null;
    quotaBody.replaceChildren(quotas.length
      ? h('ul.side__quota-list', {}, quotas.map((q) => quotaRow(q, rows)))
      : i18nText('shell.quotaEmpty', 'a', { class: 'side__quota-empty', href: toHash('settings') }));
  };
  syncQuota();
  prefs.subscribe((next, prev) => next.quotas !== prev.quotas && syncQuota());
  reports?.subscribe((next, prev) => next.rows !== prev.rows && syncQuota());

  const el = h('aside.shell__side', {}, [
    h('div.side__head', {}, [
      h('a.side__brand', { href: toHash('library') }, [
        h('span.side__mark', { 'aria-hidden': 'true' }),
        i18nText('app.name', 'span', { class: 'side__label' }),
      ]),
      toggle,
    ]),
    h('nav.side__nav', { dataset: { i18nAttr: 'aria-label:nav.label' }, 'aria-label': t('nav.label') }, items),
    quota,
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
