import { h } from '../../lib/dom.js';
import { i18nText } from '../ui/text.js';
import { createSidebar } from './sidebar.js';
import { createTopbar } from './topbar.js';
import { createInspector } from './inspector.js';
import { createSparkles } from './sparkles-bg.js';

// Lưới 3 cột: sidebar kính | (top bar kính + tấm nền đặc) | inspector kính. Phía sau là mesh chuyển động.
export function createShell(prefs, { env, jobs, reports }) {
  const sidebar = createSidebar(prefs, reports);
  const topbar = createTopbar(prefs, env, jobs);
  const inspector = createInspector(prefs);
  const main = h('main.shell__main', { id: 'main', tabindex: '-1' });
  const backdrop = createBackdrop();
  // Nền sao lấp lánh có tương tác (F15), nằm trên nền poster, dưới khung kính
  const sparkles = createSparkles(prefs);

  // Bàn phím: Tab đầu tiên cho phép nhảy thẳng vào vùng làm việc, bỏ qua sidebar + thanh trên
  const skip = h('a.skip-link', { href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, i18nText('shell.skip'));

  const el = h('div.shell', {}, [
    skip,
    h('div.mesh', { 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]),
    backdrop.el,
    sparkles.el,
    sidebar.el,
    h('div.shell__center', {}, [topbar.el, main]),
    inspector.el,
  ]);

  // Dải sáng theo con trỏ (lib/liquid.js đặt --mx/--my lên phần tử [data-liquid] dưới chuột)
  for (const panel of [sidebar.el, topbar.el, inspector.el]) panel.dataset.liquid = '';

  const sync = ({ sidebarCollapsed, inspectorOpen }) => {
    el.dataset.sidebar = sidebarCollapsed ? 'collapsed' : 'open';
    el.dataset.inspector = inspectorOpen ? 'open' : 'closed';
    inspector.el.inert = !inspectorOpen;
  };
  sync(prefs.get());
  prefs.subscribe(sync);

  return {
    el,
    main,
    inspector,
    backdrop,
    setRoute(route) {
      sidebar.setActive(route.name);
      topbar.setRoute(route);
    },
  };
}

// Nền poster phim làm mờ 60px phía sau lớp kính (Thư viện). Hai lớp chồng để đổi ảnh bằng crossfade.
function createBackdrop() {
  const layers = [h('i'), h('i')];
  const el = h('div.backdrop', { 'aria-hidden': 'true' }, layers);
  let front = 0;
  let current = null;
  return {
    el,
    set(url) {
      if (url === current) return;
      current = url;
      if (!url) {
        layers.forEach((l) => l.classList.remove('is-on'));
        return;
      }
      front = 1 - front;
      layers[front].style.backgroundImage = `url("${url}")`;
      layers[front].classList.add('is-on');
      layers[1 - front].classList.remove('is-on');
    },
  };
}
