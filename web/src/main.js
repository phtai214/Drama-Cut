// Khởi động: prefs (cache) → theme → i18n → shell → đồng bộ server → router → phím tắt
import './styles/main.scss';
import { createPrefs } from './state/prefs.js';
import { connectSettings } from './state/settings-sync.js';
import { createEnv } from './state/env.js';
import { createSeriesState } from './state/series.js';
import { createJobsState } from './state/jobs.js';
import { createReportsState } from './state/reports.js';
import { api } from './lib/api.js';
import { cacheUrl } from './lib/format.js';
import { connectEvents } from './lib/sse.js';
import { bindAppearance } from './lib/theme.js';
import { startLiquid } from './lib/liquid.js';
import { startTooltipEdges } from './lib/tooltip-edge.js';
import { setLang, onLangChange, translateTree } from './lib/i18n.js';
import { startShortcuts } from './lib/shortcuts.js';
import { enter } from './lib/motion.js';
import { startRouter, navigate } from './router.js';
import { setupAppCommands } from './components/shell/app-commands.js';
import { relinkQuotas } from './screens/library/quota-model.js';
import { createShell } from './components/shell/app-shell.js';
import { playIntro } from './components/shell/intro.js';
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
series.load();
const jobs = createJobsState({ api, events });
jobs.load();
const reports = createReportsState({ api, events });
reports.load();

const shell = createShell(prefs, { env, jobs, reports });
document.getElementById('app').replaceWith(shell.el);
startLiquid();
startTooltipEdges();
// Intro mở app (F15): chạy trên lớp phủ, Thư viện chờ intro xong mới cho số liệu chạy
playIntro(prefs);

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
// Plan đạt thì server tự xuất ngay sau đó: toast báo ở job-exported (kèm Mở folder) thay vì báo hai lần
const revealExport = (jobId, dir) => api(`/results/${encodeURIComponent(jobId)}/export/reveal`, { method: 'POST', body: { dir } }).catch(() => {});
events.on('job-exported', ({ jobId, dir, error, formats } = {}) => {
  const job = jobs.get().list?.find((j) => j.jobId === jobId);
  const name = job ? `${job.title} · ${job.batch}` : '';
  toast(dir
    ? { messageKey: 'queue.autoExported', messageVars: { name, formats: formats || 'XML' }, tone: 'ok', duration: 10000, action: { labelKey: 'queue.openExport', onClick: () => revealExport(jobId, dir) } }
    : { messageKey: 'queue.autoExportFailed', messageVars: { name, code: error ?? '' }, tone: 'warn', duration: 10000, action: { labelKey: 'queue.action.studio', onClick: () => navigate('studio', { id: jobId }) } });
});
jobs.onDone(({ status, job }) => {
  if (status === 'done') return;
  const openQueue = location.hash.startsWith('#/queue') ? undefined : { labelKey: 'queue.openQueue', onClick: () => navigate('queue', { id: job?.jobId }) };
  toast({
    messageKey: DONE_KEY[status] ?? 'queue.doneOk',
    messageVars: { name: job ? `${job.title} · ${job.batch}` : '' },
    tone: status === 'done' || status === 'analyzed' ? 'ok' : 'warn',
    duration: 8000,
    action: status === 'done' ? { labelKey: 'queue.action.studio', onClick: () => navigate('studio', { id: job?.jobId }) } : openQueue,
  });
});

// Nền poster mờ theo phim đang làm (docs/03): Wizard theo id phim, Hàng đợi / Studio theo phim của job.
// Thư viện tự đặt theo hàng đang chọn.
function posterFor(route) {
  const id = route.params?.id;
  if (!id || !['wizard', 'queue', 'studio'].includes(route.name)) return null;
  const seriesId = route.name === 'wizard' ? id : jobs.get().list?.find((j) => j.jobId === id)?.seriesId;
  const s = series.get().list?.find((x) => x.id === seriesId);
  return s?.poster ? cacheUrl(s.videoDir, s.poster) : null;
}

const ctx = { prefs, env, settings, series, jobs, reports, events, inspector: shell.inspector, backdrop: shell.backdrop };
let renderToken = 0;
let screen = null;
let currentRoute = null;
startRouter(async (route) => {
  const token = ++renderToken;
  screen = route.name;
  currentRoute = route;
  shell.setRoute(route);
  const node = await renderScreen(route, ctx);
  if (token !== renderToken) return; // người dùng đã chuyển màn khác trong lúc chờ
  shell.main.replaceChildren(node);
  shell.inspector.setContent(null);
  if (route.name !== 'library') shell.backdrop.set(posterFor(route));
  enter(node);
});

// Danh sách phim / job tải xong sau màn: đặt lại nền poster
const refreshPoster = () => currentRoute && currentRoute.name !== 'library' && shell.backdrop.set(posterFor(currentRoute));
series.subscribe((n, p) => n.list !== p.list && refreshPoster());
// Chỉ tiêu gắn id phim cũ → gắn lại theo tên. Chỉ chạy khi đã có cả settings từ server (không thì ghi đè
// chỉ tiêu mới của server bằng bản cache trình duyệt) lẫn danh sách phim; chạy lại khi một trong hai đổi
const relink = () => {
  const { list } = series.get();
  if (!list || settings.status.get().state === 'loading') return;
  const quotas = relinkQuotas(prefs.get().quotas, list);
  if (quotas) prefs.set({ quotas });
};
series.subscribe((n, p) => n.list !== p.list && relink());
settings.status.subscribe((n, p) => p.state === 'loading' && n.state !== 'loading' && relink());
jobs.subscribe((n, p) => n.list !== p.list && refreshPoster());

setupAppCommands({ prefs, series, jobs, reports, currentScreen: () => screen });
startShortcuts();
