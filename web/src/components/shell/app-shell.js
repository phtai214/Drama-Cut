import { h } from '../../lib/dom.js';
import { createSidebar } from './sidebar.js';
import { createTopbar } from './topbar.js';
import { createInspector } from './inspector.js';

// Lưới 3 cột: sidebar kính | (top bar kính + tấm nền đặc) | inspector kính. Phía sau là mesh chuyển động.
export function createShell(prefs, { env, jobs, reports }) {
  const sidebar = createSidebar(prefs, reports);
  const topbar = createTopbar(prefs, env, jobs);
  const inspector = createInspector(prefs);
  const main = h('main.shell__main', { id: 'main', tabindex: '-1' });
  const backdrop = createBackdrop();

  const el = h('div.shell', {}, [
    h('div.mesh', { 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]),
    backdrop.el,
    sidebar.el,
    h('div.shell__center', {}, [topbar.el, main]),
    inspector.el,
  ]);

  // Dải sáng theo con trỏ trên kính (CSS đọc --mx/--my); gộp theo khung hình để không vẽ lại thừa
  for (const panel of [sidebar.el, inspector.el]) {
    let frame = 0;
    panel.addEventListener('pointermove', (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const r = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', `${e.clientX - r.left}px`);
        panel.style.setProperty('--my', `${e.clientY - r.top}px`);
        frame = 0;
      });
    });
    panel.addEventListener('pointerleave', () => panel.style.removeProperty('--mx'));
  }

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
