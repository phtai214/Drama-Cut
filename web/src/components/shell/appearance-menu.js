import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { segmented } from '../ui/segmented.js';
import { i18nText } from '../ui/text.js';
import { button } from '../ui/button.js';
import { PREF_OPTIONS } from '../../state/prefs.js';
import { anchorBelow } from '../../lib/popover.js';

// Nút sáng/tối + chế độ hiển thị trên top bar, mở popover (API popover gốc: Esc và bấm ra ngoài tự đóng)
const THEME_ICON = { light: 'Sun', dark: 'Moon', system: 'Monitor' };
const systemReducedTransparency = () => matchMedia('(prefers-reduced-transparency: reduce)').matches;

export function createAppearanceMenu(prefs) {
  const { theme, display } = prefs.get();

  const themeSeg = segmented({
    labelKey: 'theme.title',
    size: 'sm',
    value: theme,
    options: PREF_OPTIONS.theme.map((v) => ({ value: v, labelKey: `theme.${v}` })),
    onChange: (v) => prefs.set({ theme: v }),
  });
  const displaySeg = segmented({
    labelKey: 'display.title',
    size: 'sm',
    value: display,
    options: PREF_OPTIONS.display.map((v) => ({ value: v, labelKey: `display.${v}` })),
    onChange: (v) => prefs.set({ display: v }),
  });
  const forcedNote = i18nText('display.forcedSolid', 'p', { class: 'field__msg' });

  const panel = h('div.appearance.popover-glass', { id: 'appearance-menu', popover: 'auto' }, [themeSeg, displaySeg, forcedNote]);

  const trigger = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: THEME_ICON[theme], tooltipKey: 'shell.appearance' });
  trigger.setAttribute('popovertarget', 'appearance-menu');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.dataset.tipSide = 'left';

  anchorBelow(panel, trigger);

  // Cài đặt cũng đổi được theme/hiển thị: giữ menu này khớp
  const sync = (next, prev) => {
    themeSeg.setValue(next.theme);
    displaySeg.setValue(next.display);
    forcedNote.hidden = !(next.reduceTransparency || systemReducedTransparency());
    if (prev && next.theme !== prev.theme) trigger.querySelector('svg').replaceWith(icon(THEME_ICON[next.theme]));
  };
  sync(prefs.get());
  prefs.subscribe(sync);

  return { trigger, panel };
}
