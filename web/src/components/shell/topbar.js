import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t, getLang } from '../../lib/i18n.js';
import { button } from '../ui/button.js';
import { menuSelect } from '../ui/menu-select.js';
import { kbd } from '../ui/kbd.js';
import { i18nText } from '../ui/text.js';
import { createAppearanceMenu } from './appearance-menu.js';

const crumbKey = (route) => (route.name === 'dev-components' ? 'nav.devComponents' : `screens.${route.name}.title`);

export function createTopbar(prefs) {
  const inspBtn = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'PanelRight', tooltipKey: 'shell.toggleInspector', onClick: () => prefs.set({ inspectorOpen: !prefs.get().inspectorOpen }) });
  inspBtn.dataset.tipSide = 'left';

  const crumbs = h('ol.top__crumbs');
  const { trigger, panel } = createAppearanceMenu(prefs);

  const lang = menuSelect({
    ariaKey: 'shell.language',
    value: getLang(),
    options: [
      { value: 'vi', short: 'VI', labelKey: 'lang.vi' },
      { value: 'ko', short: 'KR', labelKey: 'lang.ko' },
      { value: 'en', short: 'EN', labelKey: 'lang.en' },
    ],
    onChange: (v) => prefs.set({ lang: v }),
  });

  // Ô tìm là chỗ cho command palette (F12); hiện để giữ bố cục, chưa mở được
  const search = h('div.top__search', { 'aria-disabled': 'true' }, [icon('Search'), i18nText('shell.search', 'span', { class: 'top__search-text' }), kbd(['⌘', 'K'])]);

  // Chấm job + badge Claude: F06/F02 nối dữ liệu thật
  const job = h('span.top__dot', { role: 'status', dataset: { tip: t('shell.jobIdle'), i18nAttr: 'aria-label:shell.jobIdle;data-tip:shell.jobIdle' }, 'aria-label': t('shell.jobIdle'), tabindex: '0' });
  const claude = h('span.top__claude', { dataset: { tip: t('shell.claudeUnknown'), i18nAttr: 'data-tip:shell.claudeUnknown' }, tabindex: '0' }, [h('span.top__claude-dot'), 'Claude']);

  const el = h('header.shell__top', {}, [
    h('nav.top__nav', { 'aria-label': t('shell.breadcrumb'), dataset: { i18nAttr: 'aria-label:shell.breadcrumb' } }, crumbs),
    h('div.top__tools', {}, [search, job, claude, trigger, lang, inspBtn]),
    panel,
  ]);

  const sync = ({ inspectorOpen, lang: l }) => {
    inspBtn.setAttribute('aria-pressed', String(inspectorOpen));
    lang.setValue(l);
  };
  sync(prefs.get());
  prefs.subscribe(sync);

  return {
    el,
    setRoute(route) {
      const items = [i18nText(crumbKey(route), 'span', { class: 'top__crumb-text' })];
      if (route.name === 'studio' && route.params.id) items.push(h('span.top__crumb-text.mono', {}, route.params.id));
      crumbs.replaceChildren(...items.map((node, i) => h('li.top__crumb', { 'aria-current': i === items.length - 1 ? 'page' : null }, [i ? icon('ChevronRight') : null, node])));
    },
  };
}
