// Lệnh và phím tắt toàn app (F12): điều hướng, giao diện, phim (Tạo output), batch, creative (mở / copy scenario).
// Lệnh riêng của màn (Studio: render bản kiểm, xuất…) do màn tự đăng ký bằng registerCommands('screen', …).
import { t } from '../../lib/i18n.js';
import { registerCommands } from '../../lib/commands.js';
import { defineShortcut } from '../../lib/shortcuts.js';
import { navigate, SCREENS } from '../../router.js';
import { togglePalette } from '../ui/command-palette.js';
import { openShortcutSheet } from '../ui/shortcut-sheet.js';
import { toast } from '../ui/toast.js';
import { focusStudio } from '../../screens/studio/index.js';

const NAV_ICON = { library: 'Library', wizard: 'SquarePlus', queue: 'ListOrdered', studio: 'Clapperboard', hooks: 'Sparkles', reports: 'ChartColumn', settings: 'Settings' };
const OPENABLE = ['done', 'review'];
// Từ khóa động từ cả 3 ngôn ngữ: gõ "tạo output jared" / "create jared" / "출력 jared" đều ra
const CREATE_WORDS = ['tao output', 'create output', 'new output', '출력 만들기', 'wizard'];

// Ý định chờ màn mở xong thực hiện (vd. "Thêm series" từ màn khác → sang Thư viện rồi mở hộp thoại)
const intents = new Set();
export const takeIntent = (name) => intents.delete(name);

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ messageKey: 'palette.copied', tone: 'ok' });
  } catch {
    toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
  }
}

export function setupAppCommands({ prefs, series, jobs, reports, currentScreen }) {
  // ---- Phím tắt chung (bảng `?` đọc từ đây) ----
  const noDialog = () => !document.querySelector('dialog[open]');
  defineShortcut({ id: 'palette', combo: 'mod+k', group: 'general', labelKey: 'shortcuts.palette', anywhere: true, when: () => !document.querySelector('dialog[open]:not(.cmd)'), run: togglePalette });
  defineShortcut({ id: 'help', combo: 'shift+/', group: 'general', labelKey: 'shortcuts.help', when: noDialog, run: () => openShortcutSheet({ screen: currentScreen() }) });
  defineShortcut({ id: 'sidebar', combo: '[', group: 'general', labelKey: 'shortcuts.sidebar', run: () => prefs.set({ sidebarCollapsed: !prefs.get().sidebarCollapsed }) });
  defineShortcut({ id: 'inspector', combo: ']', group: 'general', labelKey: 'shortcuts.inspector', run: () => prefs.set({ inspectorOpen: !prefs.get().inspectorOpen }) });
  SCREENS.forEach((name, i) => defineShortcut({ id: `nav-${name}`, combo: `mod+${i + 1}`, group: 'navigate', labelKey: `nav.${name}`, run: () => navigate(name) }));

  // ---- Lệnh chung ----
  registerCommands('app', () => {
    const p = prefs.get();
    const cmds = [
      { id: 'add-series', group: 'actions', label: t('palette.cmd.addSeries'), icon: 'Plus', keys: 'n', suggest: true, run: () => { intents.add('add-series'); navigate('library'); window.dispatchEvent(new Event('dramacut:intent')); } },
      { id: 'shortcuts', group: 'actions', label: t('palette.cmd.shortcuts'), icon: 'Keyboard', keys: 'shift+/', run: () => openShortcutSheet({ screen: currentScreen() }) },
      ...SCREENS.map((name, i) => ({ id: `nav-${name}`, group: 'navigate', label: t('palette.cmd.goto', { name: t(`nav.${name}`) }), keywords: [t(`nav.${name}`)], icon: NAV_ICON[name], keys: `mod+${i + 1}`, run: () => navigate(name) })),
      ...['light', 'dark', 'system'].filter((v) => v !== p.theme).map((v) => ({ id: `theme-${v}`, group: 'appearance', label: t('palette.cmd.theme', { value: t(`theme.${v}`) }), keywords: ['theme', 'mau', v], icon: v === 'dark' ? 'Moon' : v === 'light' ? 'Sun' : 'Monitor', suggest: v !== 'system' && v !== document.documentElement.dataset.theme, run: () => prefs.set({ theme: v }) })),
      ...['vi', 'ko', 'en'].filter((v) => v !== p.lang).map((v) => ({ id: `lang-${v}`, group: 'appearance', label: t('palette.cmd.lang', { value: t(`lang.${v}`) }), keywords: ['language', 'ngon ngu', '언어', v], icon: 'Languages', run: () => prefs.set({ lang: v }) })),
      ...['glass', 'clean', 'solid'].filter((v) => v !== p.display).map((v) => ({ id: `display-${v}`, group: 'appearance', label: t('palette.cmd.display', { value: t(`display.${v}`) }), keywords: ['display', 'hien thi', v], icon: 'Layers', run: () => prefs.set({ display: v }) })),
      { id: 'density', group: 'appearance', label: t(p.density === 'compact' ? 'palette.cmd.densityComfy' : 'palette.cmd.densityCompact'), keywords: ['density', 'mat do', 'compact'], icon: 'Rows3', run: () => prefs.set({ density: p.density === 'compact' ? 'comfy' : 'compact' }) },
    ];
    return cmds;
  });

  // ---- Phim: Tạo output ----
  registerCommands('series', () => (series.get().list ?? []).filter((s) => s.id && !s.missing).map((s) => ({
    id: `create-${s.id}`, group: 'series', label: t('palette.cmd.create', { name: s.title ?? s.code }),
    sub: s.code, keywords: [s.title, s.code, ...CREATE_WORDS].filter(Boolean), icon: 'SquarePlus',
    run: () => navigate('wizard', { id: s.id }),
  })));

  // ---- Batch: mở Studio (plan xong) hoặc Hàng đợi ----
  registerCommands('batches', () => (jobs.get().list ?? []).map((j) => {
    const studio = OPENABLE.includes(j.status);
    return {
      id: `batch-${j.jobId}`, group: 'batches', label: t('palette.cmd.openBatch', { name: `${j.show} ${j.batch}` }),
      sub: `${j.title} · ${t(`queue.status.${j.status}`)}`, keywords: [j.title, j.show, j.batch, 'batch', 'mo'], icon: studio ? 'Clapperboard' : 'ListOrdered',
      run: () => navigate(studio ? 'studio' : 'queue', { id: j.jobId }),
    };
  }));

  // ---- Creative: copy scenario, mở trong Studio ----
  registerCommands('creatives', () => (reports.get().rows ?? []).flatMap((r) => {
    const base = { group: 'creatives', sub: r.scenario, keywords: [r.title, r.show, r.batch, r.scenario].filter(Boolean) };
    const out = [{ ...base, id: `copy-${r.id}`, label: t('palette.cmd.copyScenario', { name: r.output }), keywords: [...base.keywords, 'copy', 'scenario'], icon: 'Copy', run: () => copyText(r.scenario) }];
    if (r.jobId) out.push({ ...base, id: `open-${r.id}`, label: t('palette.cmd.openCreative', { name: r.output }), icon: 'Clapperboard', run: () => { focusStudio(r.jobId, r.output); navigate('studio', { id: r.jobId }); } });
    return out;
  }));

  // Báo cáo chưa tải (mở app thẳng vào màn khác) thì tải khi mở palette lần đầu
  if (!reports.get().rows && !reports.get().loading) reports.load();
}
