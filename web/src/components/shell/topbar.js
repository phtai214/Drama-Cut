import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t, getLang, onLangChange } from '../../lib/i18n.js';
import { button } from '../ui/button.js';
import { menuSelect } from '../ui/menu-select.js';
import { openPalette } from '../ui/command-palette.js';
import { kbd } from '../ui/kbd.js';
import { i18nText } from '../ui/text.js';
import { createAppearanceMenu } from './appearance-menu.js';
import { createClaudeStatus } from './claude-status.js';
import { jobDot } from '../../state/jobs.js';

const crumbKey = (route) => (route.name === 'dev-components' ? 'nav.devComponents' : `screens.${route.name}.title`);

export function createTopbar(prefs, env, jobs) {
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

  // Ô tìm mở Command palette (⌘K)
  const search = h('button.top__search', { type: 'button', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': 'Meta+K', onclick: () => openPalette() }, [icon('Search'), i18nText('shell.search', 'span', { class: 'top__search-text' }), kbd(['⌘', 'K'])]);

  // Chấm job theo hàng đợi (SSE); bấm mở Hàng đợi
  const job = h('a.top__dot', { href: '#/queue', role: 'status' });
  const syncJob = () => {
    const d = jobDot(jobs?.get().list);
    job.dataset.state = d.state;
    job.dataset.tip = t(d.key, d.vars);
    job.setAttribute('aria-label', job.dataset.tip);
  };
  syncJob();
  jobs?.subscribe((next, prev) => next.list !== prev.list && syncJob());
  onLangChange(syncJob);
  // F15: logo Claude sáng/xám theo env-check, bấm mở bảng chi tiết
  const claude = createClaudeStatus(env, prefs);

  const el = h('header.shell__top', {}, [
    h('nav.top__nav', { 'aria-label': t('shell.breadcrumb'), dataset: { i18nAttr: 'aria-label:shell.breadcrumb' } }, crumbs),
    h('div.top__tools', {}, [search, job, claude.trigger, trigger, lang, inspBtn]),
    panel,
    claude.panel,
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
