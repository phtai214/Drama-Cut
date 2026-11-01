// #/dev/components: mọi component cơ bản ở theme/ngôn ngữ/chế độ hiện tại, dùng cho Playwright.
// Dữ liệu mẫu là dữ liệu thật của "Mistaken for a Gold Digger" (fixtures/).
import { h } from '../../lib/dom.js';
import { t, onLangChange } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { field } from '../../components/ui/field.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { segmented } from '../../components/ui/segmented.js';
import { toggle } from '../../components/ui/toggle.js';
import { slider } from '../../components/ui/slider.js';
import { tabs } from '../../components/ui/tabs.js';
import { badge } from '../../components/ui/badge.js';
import { kbd } from '../../components/ui/kbd.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';

const SERIES = ['Mistaken for a Gold Digger', "Jared's Estranged Mate", 'Bound to the Italian Don', "Dragon Girl's New Choice"];

const section = (titleKey, children, wide = false) =>
  h(`section.dev__section${wide ? '.is-wide' : ''}`, {}, [i18nText(titleKey, 'h2', { class: 'dev__title' }), h('div.dev__body', {}, children)]);

const row = (children) => h('div.dev__row', {}, children);

export function renderComponentsPage() {
  const hookLen = slider({ labelKey: 'dev.aiHookLen', min: 4, max: 15, value: 8, format: (n) => t('ui.seconds', { n }) });
  onLangChange(() => hookLen.isConnected && hookLen.refresh());

  const shortcut = (keys, key) => h('div.dev__shortcut', {}, [kbd(keys), i18nText(key)]);

  return h('div.sheet.dev', {}, [
    h('header.sheet__head', {}, [i18nText('dev.title', 'h1', { class: 'sheet__title' })]),
    i18nText('dev.intro', 'p', { class: 'sheet__intro' }),
    h('div.dev__grid', {}, [
      section('dev.buttons', [
        row([
          button({ labelKey: 'dev.primary', variant: 'primary', icon: 'Plus' }),
          button({ labelKey: 'dev.secondary', icon: 'FolderOpen' }),
          button({ labelKey: 'dev.ghost', variant: 'ghost' }),
          button({ labelKey: 'dev.danger', variant: 'danger' }),
        ]),
        row([
          button({ labelKey: 'dev.building', variant: 'primary', loading: true }),
          button({ labelKey: 'dev.secondary', disabled: true }),
          button({ variant: 'ghost', iconOnly: true, icon: 'PanelRight', tooltipKey: 'dev.tooltipText' }),
          button({ labelKey: 'dev.secondary', size: 'sm', icon: 'FolderOpen' }),
        ]),
      ]),
      section('dev.fields', [
        field({ labelKey: 'dev.seriesName', value: SERIES[0] }),
        row([
          field({ labelKey: 'dev.videoCount', type: 'number', value: 4, min: 1, max: 20 }),
          field({ labelKey: 'dev.bodyMin', type: 'time', value: '6:30', hintKey: 'dev.bodyMinHint' }),
          field({ labelKey: 'dev.bodyMax', type: 'time', value: '6:00', errorKey: 'dev.bodyMaxError' }),
        ]),
      ]),
      section('dev.select', [menuSelect({ labelKey: 'dev.series', variant: 'field', value: SERIES[0], options: SERIES.map((s) => ({ value: s, label: s })) })]),
      section('dev.segmented', [
        segmented({ labelKey: 'dev.subLines', value: '2', options: [{ value: '1', labelKey: 'dev.oneLine' }, { value: '2', labelKey: 'dev.twoLines' }] }),
      ]),
      section('dev.toggle', [toggle({ labelKey: 'dev.timeOverlay', hintKey: 'dev.timeOverlayHint', checked: true })]),
      section('dev.slider', [hookLen]),
      section('dev.tabs', [
        tabs({
          items: ['tabCreative', 'tabRename', 'tabMatch', 'tabStats'].map((k) => ({ id: k, labelKey: `dev.${k}` })),
          renderPanel: (id) => h('p', {}, [i18nText(`dev.${id}`, 'strong'), ': ', i18nText('dev.tabPanel')]),
        }),
      ], true),
      section('dev.badges', [
        row(['A', 'B', 'C'].map((tone) => badge({ tone }))),
        row(['done', 'running', 'queued', 'warning', 'error'].map((tone) => badge({ tone, labelKey: `status.${tone}` }))),
      ]),
      section('dev.tooltip', [row([button({ variant: 'secondary', iconOnly: true, icon: 'PanelRight', tooltipKey: 'dev.tooltipText' })])]),
      section('dev.kbd', [
        shortcut(['⌘', 'K'], 'dev.kbdPalette'),
        shortcut(['⌘', '1–7'], 'dev.kbdScreens'),
        shortcut(['[', ']'], 'dev.kbdPanels'),
      ]),
      section('dev.toast', [
        row([
          button({ labelKey: 'dev.toastShow', onClick: () => toast({ messageKey: 'dev.toastExported', tone: 'ok' }) }),
          button({ labelKey: 'dev.toastShow', variant: 'ghost', icon: 'TriangleAlert', onClick: () => toast({ messageKey: 'dev.toastWarn', tone: 'warn' }) }),
        ]),
      ]),
      section('dev.skeleton', [skeleton({ rows: 3 })], true),
      section('dev.empty', [emptyState({ illustration: 'library', titleKey: 'screens.library.emptyTitle', bodyKey: 'screens.library.emptyBody', actionKey: 'screens.library.emptyAction', actionIcon: 'Plus' })], true),
    ]),
  ]);
}
