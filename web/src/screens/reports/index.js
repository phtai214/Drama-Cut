// S6 · Báo cáo (#/reports, #/reports/<tab>): Creative (bảng mọi batch), Đặt tên export, Quét ngược, Thống kê.
// Tab nhớ trên URL (đổi tab không dựng lại cả màn). Dữ liệu bảng + thống kê dùng chung store `reports` với sidebar.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { watch } from '../../lib/watch.js';
import { navigate, toHash } from '../../router.js';
import { tabs } from '../../components/ui/tabs.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { focusStudio } from '../studio/index.js';
import { creativeTab } from './creative-tab.js';
import { creativeInspector } from './creative-inspector.js';
import { renameTab } from './rename-tab.js';
import { matchTab } from './match-tab.js';
import { statsTab } from './stats-tab.js';

export const TABS = ['creative', 'rename', 'match', 'stats'];

export function renderReports(ctx, params = {}) {
  const { reports, series, prefs, events, inspector } = ctx;
  const active = TABS.includes(params.id) ? params.id : 'creative';
  const count = h('span.sheet__count.mono');
  let current = null;

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ messageKey: 'reports.copiedOne', tone: 'ok', duration: 2500 });
    } catch {
      toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
    }
  }

  const inspectRow = (r) => inspector.setContent(r ? creativeInspector(r, {
    onCopy: copy,
    onOpenStudio: (row) => {
      focusStudio(row.jobId, row.output);
      navigate('studio', { id: row.jobId });
    },
  }) : null);

  const make = {
    creative: () => creativeTab({ reports, onInspect: inspectRow }),
    rename: () => renameTab({ series, prefs, onChanged: () => reports.reloadSoon() }),
    match: () => matchTab({ series, events, onInspect: (node) => inspector.setContent(node) }),
    stats: () => statsTab({ reports, prefs }),
  };

  const el = h('div.sheet.reports', {}, [
    h('header.sheet__head', {}, [i18nText('screens.reports.title', 'h1', { class: 'sheet__title' }), count]),
    tabs({
      items: TABS.map((id) => ({ id, labelKey: `reports.tabs.${id}` })),
      active,
      renderPanel: (id) => {
        current?.destroy?.();
        inspector.setContent(null);
        current = make[id]();
        current.render();
        return current.el;
      },
      // Nhớ tab trên URL mà không bắn hashchange (router sẽ dựng lại cả màn)
      onChange: (id) => history.replaceState(null, '', toHash('reports', id === 'creative' ? {} : { id })),
    }),
  ]);

  watch(reports, el, (next, prev) => {
    count.textContent = next.rows ? String(next.rows.length) : '';
    if (next.rows !== prev.rows || next.error !== prev.error || next.loading !== prev.loading) current?.render();
  });
  watch(prefs, el, (next, prev) => next.quotas !== prev.quotas && current?.render());
  if (!series.get().list) series.load?.();
  count.textContent = reports.get().rows ? String(reports.get().rows.length) : '';
  reports.load();
  el.title = t('screens.reports.title');
  return el;
}
