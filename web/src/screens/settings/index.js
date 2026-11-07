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

// Thanh mục bên trái (shadcn Tabs dọc kiểu trang Cài đặt): bấm để cuộn tới mục, cuộn tới đâu mục đó sáng
function sectionNav(sections) {
  const links = sections.map(({ id, titleKey, icon: name }) => h('a.set-nav__link', {
    href: `#${id}`,
    dataset: { target: id },
    onclick: (e) => {
      e.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  }, [icon(name), i18nText(titleKey)]));
  const nav = h('nav.set-nav', { dataset: { i18nAttr: 'aria-label:settings.navLabel' } }, links);
  const mark = (id) => links.forEach((a) => a.setAttribute('aria-current', String(a.dataset.target === id)));
  mark(sections[0].id);
  // Mục nằm trong dải trên của vùng làm việc là mục đang xem
  requestAnimationFrame(() => {
    // Cột nội dung tự cuộn (F15: tiêu đề + thanh mục đứng yên); khung hẹp vẫn vậy, thanh mục thành hàng tab trên đầu
    const root = nav.closest('.settings')?.querySelector('.settings__body');
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) mark(hit.target.id);
    }, { root, rootMargin: '0px 0px -70% 0px' });
    sections.forEach(({ id }) => { const el = document.getElementById(id); if (el) io.observe(el); });
    // Mục cuối ngắn không bao giờ chạm dải trên: cuộn tới đáy thì coi như đang xem mục cuối
    const onScroll = () => {
      if (!nav.isConnected) return root.removeEventListener('scroll', onScroll);
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 2) mark(sections.at(-1).id);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
  });
  return nav;
}

const SECTIONS = [
  { id: 'set-profile', titleKey: 'settings.profile.title', icon: 'UserRound', make: ({ prefs }) => profileSection(prefs) },
  { id: 'set-output', titleKey: 'settings.output.title', icon: 'FolderOpen', make: ({ prefs }) => outputSection(prefs) },
  { id: 'set-appearance', titleKey: 'settings.appearance.title', icon: 'Monitor', make: ({ prefs }) => appearanceSection(prefs) },
  { id: 'set-tools', titleKey: 'settings.tools.title', icon: 'Wrench', make: (ctx) => toolsSection(ctx) },
  { id: 'set-data', titleKey: 'settings.data.title', icon: 'Database', make: (ctx) => dataSection(ctx) },
];

export function renderSettings({ prefs, env, settings, series, inspector }) {
  // Vào màn thì kiểm tra công cụ (có cache 60s phía server nên không tốn)
  env.load();
  const sections = SECTIONS.map((s) => {
    const el = s.make({ prefs, env, series, inspector });
    el.id = s.id;
    return el;
  });
  return h('div.sheet.settings', {}, [
    h('header.sheet__head', {}, [i18nText('screens.settings.title', 'h1', { class: 'sheet__title' }), saveStatus(settings)]),
    h('div.settings__layout', {}, [sectionNav(SECTIONS), h('div.settings__body', {}, sections)]),
  ]);
}
