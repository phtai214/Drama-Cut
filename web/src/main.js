// Khởi động: prefs (cache) → theme → i18n → shell → đồng bộ server → router → phím tắt
import './styles/main.scss';
import { createPrefs } from './state/prefs.js';
import { connectSettings } from './state/settings-sync.js';
import { createEnv } from './state/env.js';
import { createSeriesState } from './state/series.js';
import { createJobsState } from './state/jobs.js';
import { createReportsState } from './state/reports.js';
import { api } from './lib/api.js';
import { connectEvents } from './lib/sse.js';
import { bindAppearance } from './lib/theme.js';
import { setLang, onLangChange, translateTree } from './lib/i18n.js';
import { onShortcut, startShortcuts } from './lib/shortcuts.js';
import { enter } from './lib/motion.js';
import { startRouter, navigate, SCREENS } from './router.js';
import { createShell } from './components/shell/app-shell.js';
import { toast } from './components/ui/toast.js';
import { renderScreen } from './screens/index.js';

const prefs = createPrefs();
bindAppearance(prefs);
setLang(prefs.get().lang);
document.documentElement.lang = prefs.get().lang;

const events = connectEvents();
const settings = connectSettings(prefs, { api, events });
const env = createEnv({ api });
env.load();
const series = createSeriesState({ api, events });
const jobs = createJobsState({ api, events });
jobs.load();
const reports = createReportsState({ api, events });
reports.load();

const shell = createShell(prefs, { env, jobs, reports });
document.getElementById('app').replaceWith(shell.el);

// Đổi ngôn ngữ: dịch lại tại chỗ, không dựng lại DOM (giữ focus, chữ đang gõ)
prefs.subscribe((next, prev) => next.lang !== prev.lang && setLang(next.lang));
onLangChange(() => translateTree(document.body));

// Mất server: báo một lần cho tới khi nối lại được
let offlineToast = null;
settings.status.subscribe(({ state }) => {
  if (state === 'error' && !offlineToast) offlineToast = toast({ messageKey: 'errors.offline', tone: 'warn', duration: 8000 });
  if (state === 'saved') offlineToast = null;
});
events.on('open', () => env.get().error && env.load());

// Job xong (chạy nền, user có thể đang ở màn khác): plan đạt → nút Mở Studio; cần xem / lỗi → nút mở Hàng đợi
const DONE_KEY = { done: 'queue.donePlan', review: 'queue.doneReview', error: 'queue.doneError', analyzed: 'queue.doneOk' };
jobs.onDone(({ status, job }) => {
  const openQueue = location.hash.startsWith('#/queue') ? undefined : { labelKey: 'queue.openQueue', onClick: () => navigate('queue', { id: job?.jobId }) };
  toast({
    messageKey: DONE_KEY[status] ?? 'queue.doneOk',
    messageVars: { name: job ? `${job.title} · ${job.batch}` : '' },
    tone: status === 'done' || status === 'analyzed' ? 'ok' : 'warn',
    duration: 8000,
    action: status === 'done' ? { labelKey: 'queue.action.studio', onClick: () => navigate('studio', { id: job?.jobId }) } : openQueue,
  });
});

const ctx = { prefs, env, settings, series, jobs, reports, events, inspector: shell.inspector, backdrop: shell.backdrop };
let renderToken = 0;
startRouter(async (route) => {
  const token = ++renderToken;
  shell.setRoute(route);
  const node = await renderScreen(route, ctx);
  if (token !== renderToken) return; // người dùng đã chuyển màn khác trong lúc chờ
  shell.main.replaceChildren(node);
  shell.inspector.setContent(null);
  if (route.name !== 'library') shell.backdrop.set(null);
  enter(node);
});

onShortcut('[', () => prefs.set({ sidebarCollapsed: !prefs.get().sidebarCollapsed }));
onShortcut(']', () => prefs.set({ inspectorOpen: !prefs.get().inspectorOpen }));
SCREENS.forEach((name, i) => onShortcut(`mod+${i + 1}`, () => navigate(name)));
startShortcuts();
