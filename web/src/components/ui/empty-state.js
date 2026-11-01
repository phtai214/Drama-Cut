import { h } from '../../lib/dom.js';
import { i18nText } from './text.js';
import { button } from './button.js';
import { ILLUSTRATIONS } from './illustrations.js';

// Màn trống là lời mời hành động: hình minh họa + câu nói rõ chuyện gì + một nút
export function emptyState({ illustration = 'missing', titleKey, bodyKey, bodyVars, actionKey, onAction, actionIcon } = {}) {
  const art = h('div.empty__art');
  art.innerHTML = ILLUSTRATIONS[illustration];

  return h('section.empty', {}, [
    art,
    i18nText(titleKey, 'h2', { class: 'empty__title' }),
    i18nText(bodyKey, 'p', { class: 'empty__body' }, bodyVars),
    actionKey ? button({ labelKey: actionKey, variant: 'primary', icon: actionIcon, onClick: onAction }) : null,
  ]);
}
