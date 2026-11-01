import { h } from '../../lib/dom.js';
import { createSidebar } from './sidebar.js';
import { createTopbar } from './topbar.js';
import { createInspector } from './inspector.js';

// Lưới 3 cột: sidebar kính | (top bar kính + tấm nền đặc) | inspector kính. Phía sau là mesh chuyển động.
export function createShell(prefs) {
  const sidebar = createSidebar();
  const topbar = createTopbar(prefs);
  const inspector = createInspector(prefs);
  const main = h('main.shell__main', { id: 'main', tabindex: '-1' });

  const el = h('div.shell', {}, [
    h('div.mesh', { 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]),
    sidebar.el,
    h('div.shell__center', {}, [topbar.el, main]),
    inspector.el,
  ]);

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
    setRoute(route) {
      sidebar.setActive(route.name);
      topbar.setRoute(route);
    },
  };
}
