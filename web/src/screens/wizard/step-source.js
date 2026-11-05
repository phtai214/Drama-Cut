// Bước 1 · Nguồn: folder, tên/mã/loại, chỉ tiêu + chia body, thước tập, Alert cảnh báo, bảng ghép (F04).
import { h } from '../../lib/dom.js';
import { formatDuration, cacheUrl } from '../../lib/format.js';
import { alert } from '../../components/ui/alert.js';
import { episodeRuler } from '../../components/ui/episode-ruler.js';
import { i18nText } from '../../components/ui/text.js';
import { attentionItems, attentionCounts } from '../library/attention.js';
import { quotaControl } from '../library/quota-control.js';
import { findQuota, upsertQuota } from '../library/quota-model.js';
import { quotaDone } from '../../state/reports.js';
import { sourcePanel } from './source-panel.js';

const SUMMARY_ORDER = ['fps', 'name-mismatch', 'srt-too-long', 'no-srt', 'dup-number', 'unlabeled', 'probe-failed', 'orphan'];

export const hasAttention = (series) => SUMMARY_ORDER.some((k) => attentionCounts(attentionItems(series))[k]);

function attentionAlert(series) {
  const counts = attentionCounts(attentionItems(series));
  const kinds = SUMMARY_ORDER.filter((k) => counts[k]);
  if (!kinds.length) return alert({ tone: 'info', titleKey: 'wizard.allMatched', titleVars: { n: series.episodes.length } });
  const total = kinds.reduce((s, k) => s + counts[k], 0);
  const parts = kinds.map((k) => i18nText(`wizard.count.${k}`, 'span', { class: 'alert__part' }, { n: counts[k] }));
  return alert({ tone: 'warn', titleKey: 'wizard.needsAttention', titleVars: { n: total }, body: parts });
}

function quotaSection(series, prefs, reports) {
  const q = findQuota(prefs.get().quotas, { seriesId: series.id, title: series.title });
  const made = q ? quotaDone(reports?.get().rows, q) : null;
  return h('div.wiz-quota', {}, quotaControl(q?.target ?? null, (n) => {
    prefs.set({ quotas: upsertQuota(prefs.get().quotas, { title: q?.title ?? series.title, target: n, seriesId: series.id }) });
  }, { titleKey: 'wizard.quota', made }));
}

export function stepSource(series, { on, prefs, table, reports }) {
  return h('div.step-source', {}, [
    sourcePanel(series, on),
    quotaSection(series, prefs, reports),
    h('section.wiz-section', {}, [
      h('div.wiz-section__head', {}, [i18nText('library.insp.durations', 'h2'), h('span.mono', {}, formatDuration(series.episodes.reduce((s, e) => s + (e.dur ?? 0), 0)))]),
      episodeRuler({ episodes: series.episodes, thumbUrl: (ep) => cacheUrl(series.videoDir, ep.thumb) }),
    ]),
    attentionAlert(series),
    h('div.wiz-table', {}, table.el),
  ]);
}
