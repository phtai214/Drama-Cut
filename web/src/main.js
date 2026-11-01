// Khởi động: prefs → theme → i18n → shell → router → phím tắt
import './styles/main.scss';
import { createPrefs } from './state/prefs.js';
import { bindAppearance } from './lib/theme.js';
import { setLang, onLangChange, translateTree } from './lib/i18n.js';
import { onShortcut, startShortcuts } from './lib/shortcuts.js';
import { enter } from './lib/motion.js';
import { startRouter, navigate, SCREENS } from './router.js';
import { createShell } from './components/shell/app-shell.js';
import { renderScreen } from './screens/index.js';

const prefs = createPrefs();
bindAppearance(prefs);
setLang(prefs.get().lang);
document.documentElement.lang = prefs.get().lang;

const shell = createShell(prefs);
document.getElementById('app').replaceWith(shell.el);

// Đổi ngôn ngữ: dịch lại tại chỗ, không dựng lại DOM (giữ focus, chữ đang gõ)
prefs.subscribe((next, prev) => next.lang !== prev.lang && setLang(next.lang));
onLangChange(() => translateTree(document.body));

let renderToken = 0;
startRouter(async (route) => {
  const token = ++renderToken;
  shell.setRoute(route);
  const node = await renderScreen(route);
  if (token !== renderToken) return; // người dùng đã chuyển màn khác trong lúc chờ
  shell.main.replaceChildren(node);
  shell.inspector.setContent(null);
  enter(node);
});

onShortcut('[', () => prefs.set({ sidebarCollapsed: !prefs.get().sidebarCollapsed }));
onShortcut(']', () => prefs.set({ inspectorOpen: !prefs.get().inspectorOpen }));
SCREENS.forEach((name, i) => onShortcut(`mod+${i + 1}`, () => navigate(name)));
startShortcuts();
