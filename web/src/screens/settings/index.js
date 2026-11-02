// S7 · Cài đặt (#/settings). Tự lưu khi đổi (như Cài đặt hệ thống của macOS); trạng thái lưu ở đầu màn.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from '../../components/ui/text.js';
import { live } from './parts.js';
import { profileSection } from './profile-section.js';
import { outputSection } from './output-section.js';
import { appearanceSection } from './appearance-section.js';
import { toolsSection } from './tools-section.js';
import { dataSection } from './data-section.js';

const SAVE_STATE = {
  loading: { key: 'settings.save.loading', icon: 'LoaderCircle' },
  saving: { key: 'settings.save.saving', icon: 'LoaderCircle' },
  saved: { key: 'settings.save.saved', icon: 'Check' },
  error: { key: 'settings.save.error', icon: 'TriangleAlert' },
};

function saveStatus(settings) {
  const el = h('p.set-save', { role: 'status', 'aria-live': 'polite' });
  live(settings.status, el, ({ state }) => {
    const s = SAVE_STATE[state];
    el.dataset.state = state;
    el.replaceChildren(icon(s.icon), i18nText(s.key));
  });
  return el;
}

export function renderSettings({ prefs, env, settings, series, inspector }) {
  // Vào màn thì kiểm tra công cụ (có cache 60s phía server nên không tốn)
  env.load();
  return h('div.sheet.settings', {}, [
    h('header.sheet__head', {}, [i18nText('screens.settings.title', 'h1', { class: 'sheet__title' }), saveStatus(settings)]),
    h('div.settings__body', {}, [
      profileSection(prefs),
      outputSection(prefs),
      appearanceSection(prefs),
      toolsSection({ prefs, env, inspector }),
      dataSection(series),
    ]),
  ]);
}
