// S2 · Wizard tạo output, bước 1 (Nguồn). #/wizard: chọn phim (lịch sử mới nhất trước, series-picker.js).
// #/wizard/:id: folder, tên/mã/loại, chỉ tiêu + chia body, thước tập, cảnh báo, bảng ghép. Bước 2–4 làm ở F05.
import { h } from '../../lib/dom.js';
import { formatDuration, cacheUrl } from '../../lib/format.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { alert } from '../../components/ui/alert.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { episodeRuler } from '../../components/ui/episode-ruler.js';
import { i18nText } from '../../components/ui/text.js';
import { attentionItems, attentionCounts } from '../library/attention.js';
import { pickAndScan, withButton, failToast } from '../library/series-actions.js';
import { scanStrip } from '../library/scan-strip.js';
import { stepBar } from './steps.js';
import { sourcePanel } from './source-panel.js';
import { mappingTable } from './mapping-table.js';
import { episodeInspector } from './episode-inspector.js';
import { renderSeriesPicker } from './series-picker.js';
import { quotaControl } from '../library/quota-control.js';
import { findQuota, upsertQuota } from '../library/quota-model.js';

const MAX_RECENT = 50;

const SUMMARY_ORDER = ['fps', 'name-mismatch', 'srt-too-long', 'no-srt', 'dup-number', 'unlabeled', 'probe-failed', 'orphan'];

function attentionAlert(series) {
  const counts = attentionCounts(attentionItems(series));
  const kinds = SUMMARY_ORDER.filter((k) => counts[k]);
  if (!kinds.length) return alert({ tone: 'info', titleKey: 'wizard.allMatched', titleVars: { n: series.episodes.length } });
  const total = kinds.reduce((s, k) => s + counts[k], 0);
  const parts = kinds.map((k) => i18nText(`wizard.count.${k}`, 'span', { class: 'alert__part' }, { n: counts[k] }));
  return alert({ tone: 'warn', titleKey: 'wizard.needsAttention', titleVars: { n: total }, body: parts });
}

function footer(series) {
  const eps = series.episodes;
  const branches = eps.filter((e) => e.branch).length;
  const total = eps.filter((e) => !e.branch).reduce((s, e) => s + (e.dur ?? 0), 0);
  const next = button({ labelKey: 'wizard.next', variant: 'primary', icon: 'ChevronRight', disabled: true });
  next.dataset.tip = '';
  next.dataset.i18nAttr = 'data-tip:wizard.nextSoon';
  return h('footer.wiz-foot', {}, [
    i18nText('wizard.summary', 'p', { class: 'wiz-foot__summary' }, { n: eps.length - branches, branches, total: formatDuration(total) }),
    h('div.wiz-foot__actions', {}, [button({ labelKey: 'wizard.backToLibrary', variant: 'ghost', onClick: () => navigate('library') }), next]),
  ]);
}

// Ghi phim vừa mở lên đầu lịch sử (trang chọn phim xếp theo đây)
function rememberOpen(prefs, id) {
  const rest = prefs.get().recentSeries.filter((r) => r.id !== id);
  prefs.set({ recentSeries: [{ id, at: new Date().toISOString() }, ...rest].slice(0, MAX_RECENT) });
}

export function renderWizard(ctx, { id } = {}) {
  if (!id) return renderSeriesPicker(ctx);
  const { series: state, inspector, prefs } = ctx;
  const seriesName = h('span.wiz-series');
  let remembered = false;
  const body = h('div.wiz-body');
  let current = null;
  let selected = null;

  const table = mappingTable({
    onSelect: (ep) => {
      selected = ep.file;
      inspector.setContent(episodeInspector(ep, current));
    },
    save: (changes) => state.saveMapping(current.id, changes).then(show, failToast),
  });

  const on = {
    pickVideo: async (btn) => {
      const scanned = await pickAndScan(state, btn);
      if (!scanned) return;
      if (scanned.id === id) show(scanned);
      else navigate('wizard', { id: scanned.id });
    },
    pickSrt: (btn) => withButton(btn, async () => {
      const srtDir = await state.pickFolder('series.pickSrt');
      if (srtDir) show(await state.scan({ videoDir: current.videoDir, srtDir }));
    }),
    rescan: (btn) => withButton(btn, async () => show(await state.scan({ videoDir: current.videoDir }))),
    saveMeta: (patch) => state.saveMeta(current.id, patch).then((s) => { current = s; }),
  };

  function quotaSection(series) {
    const q = findQuota(prefs.get().quotas, { seriesId: series.id, title: series.title });
    return h('div.wiz-quota', {}, quotaControl(q?.target ?? null, (n) => {
      prefs.set({ quotas: upsertQuota(prefs.get().quotas, { title: q?.title ?? series.title, target: n, seriesId: series.id }) });
    }, { titleKey: 'wizard.quota' }));
  }

  function show(series) {
    current = series;
    seriesName.textContent = series.title;
    if (!remembered) {
      remembered = true;
      rememberOpen(prefs, series.id);
    }
    table.set(series);
    body.replaceChildren(
      sourcePanel(series, on),
      quotaSection(series),
      h('section.wiz-section', {}, [
        h('div.wiz-section__head', {}, [i18nText('library.insp.durations', 'h2'), h('span.mono', {}, formatDuration(series.episodes.reduce((s, e) => s + (e.dur ?? 0), 0)))]),
        episodeRuler({ episodes: series.episodes, thumbUrl: (ep) => cacheUrl(series.videoDir, ep.thumb) }),
      ]),
      attentionAlert(series),
      h('div.wiz-table', {}, table.el),
      footer(series),
    );
    const ep = series.episodes.find((e) => e.file === selected);
    if (ep) {
      table.select(ep.file);
      inspector.setContent(episodeInspector(ep, series));
    }
  }

  async function load() {
    try {
      show(await state.detail(id));
    } catch (err) {
      if (err.code !== 'SERIES_NOT_FOUND') return failToast(err);
      body.replaceChildren(emptyState({ illustration: 'missing', titleKey: 'wizard.notFoundTitle', bodyKey: 'wizard.notFoundBody', actionKey: 'wizard.pickOther', onAction: () => navigate('wizard') }));
    }
  }

  const el = h('div.sheet.wizard', {}, [
    h('header.sheet__head', {}, [
      i18nText('screens.wizard.title', 'h1', { class: 'sheet__title' }),
      seriesName,
      button({ labelKey: 'wizard.changeSeries', icon: 'ArrowUpDown', size: 'sm', variant: 'ghost', class: 'wiz-switch', onClick: () => navigate('wizard') }),
    ]),
    stepBar('source'),
    scanStrip(state),
    body,
  ]);

  body.replaceChildren(skeleton({ rows: 6 }));
  load();
  // Thumbnail làm xong / tab khác sửa map → tải lại phim đang mở
  const off = state.onChange((d) => {
    if (!el.isConnected) return off();
    if (d.id === id) load();
  });
  return el;
}
