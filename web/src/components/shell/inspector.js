import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../ui/button.js';
import { i18nText } from '../ui/text.js';

// Bảng chi tiết bên phải. Màn hình gọi setContent(node) khi có mục được chọn; null → lời nhắc trống.
export function createInspector(prefs) {
  const body = h('div.insp__body');
  const empty = () => i18nText('shell.inspectorEmpty', 'p', { class: 'insp__empty' });

  const el = h('aside.shell__insp', { id: 'inspector', 'aria-label': t('shell.inspectorTitle'), dataset: { i18nAttr: 'aria-label:shell.inspectorTitle' } }, [
    h('header.insp__head', {}, [
      i18nText('shell.inspectorTitle', 'h2', { class: 'insp__title' }),
      button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'X', tooltipKey: 'ui.close', onClick: () => prefs.set({ inspectorOpen: false }) }),
    ]),
    body,
  ]);
  el.querySelector('.insp__head .btn').dataset.tipSide = 'left';
  body.append(empty());

  return {
    el,
    setContent(node) {
      body.replaceChildren(node ?? empty());
    },
  };
}
