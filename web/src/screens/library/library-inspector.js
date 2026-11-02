// Inspector của Thư viện (kiểu shadcn Sheet cố định): tiêu đề + đường dẫn, thước tập, Cần chú ý, Batch, nút chính.
// Hàng chỉ tiêu chưa có folder và folder đang mất có Inspector riêng với hành động phù hợp.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { formatDuration, shortPath, cacheUrl } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { alert } from '../../components/ui/alert.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { episodeRuler } from '../../components/ui/episode-ruler.js';
import { dropdownMenu } from '../../components/ui/dropdown-menu.js';
import { attentionItems } from './attention.js';
import { bodyRule } from './quota-model.js';

const ATTN_ICON = { branch: 'GitBranch', orphan: 'FileText' };

const head = (title, path, tags = [], menu = null) => h('header.lib-insp__head', {}, [
  h('div.lib-insp__title-row', {}, [h('h3.lib-insp__title', {}, title), menu]),
  path ? h('p.lib-insp__path.mono', { title: path }, shortPath(path)) : null,
  tags.length ? h('div.lib-insp__tags', {}, tags) : null,
]);

// Chỉ tiêu sửa tại chỗ: số video + câu luật body ngay dưới
function quotaControl(row, actions) {
  const rule = h('p.lib-insp__rule');
  const showRule = (n) => {
    const r = bodyRule(n);
    rule.replaceChildren(r ? i18nText(r.key, 'span', {}, r.vars) : '');
  };
  const input = h('input.field__input.mono.is-numeric.lib-quota__input', {
    type: 'number', min: 1, max: 999, value: row.quota ?? '', placeholder: '–',
    'aria-label': t('library.insp.quota'), dataset: { i18nAttr: 'aria-label:library.insp.quota' },
    oninput: () => showRule(Math.round(Number(input.value))),
    onkeydown: (e) => e.key === 'Enter' && input.blur(),
    onchange: () => {
      const n = Math.round(Number(input.value));
      if (n >= 1 && n <= 999) actions.setQuota(row, n);
      else input.value = row.quota ?? '';
    },
  });
  showRule(row.quota);
  return h('section.lib-insp__section', {}, [
    h('div.lib-insp__section-head', {}, [i18nText('library.insp.quota', 'h4')]),
    h('div.lib-quota', {}, [input, i18nText('addSeries.videos', 'span', { class: 'set-unit' }), h('span.lib-quota__made.mono', {}, row.quota ? `0/${row.quota}` : '')]),
    rule,
  ]);
}

function rowMenu(row, actions) {
  const items = [];
  if (row.state === 'ready') items.push({ labelKey: 'library.menu.mapping', icon: 'Pencil', onSelect: () => actions.open(row) });
  if (row.state !== 'quota') items.push({ labelKey: 'library.rescan', icon: 'RefreshCw', onSelect: () => actions.rescan(row) });
  if (row.quota != null) items.push({ separator: true }, { labelKey: 'library.menu.removeQuota', icon: 'X', onSelect: () => actions.removeQuota(row) });
  if (row.state !== 'quota') items.push({ labelKey: 'library.removeFromLibrary', icon: 'Trash2', tone: 'danger', onSelect: () => actions.remove(row) });
  return dropdownMenu({ tooltipKey: 'library.menu.more', items });
}

const sectionHead = (key, end) => h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end != null ? h('span.mono', {}, String(end)) : null]);

const footer = (buttons) => h('footer.lib-insp__foot', {}, buttons);

export function seriesInspector(row, detail, actions) {
  const tags = [h('span.lib-insp__code.mono', {}, row.code), badge({ tone: 'outline', labelKey: `series.kind.${row.kind}` })];
  const menu = rowMenu(row, actions);
  if (!detail) return h('div.lib-insp', {}, [head(row.title, row.videoDir, tags, menu), skeleton({ rows: 3 })]);

  const attn = attentionItems(detail);
  const warnTone = (kind) => (kind === 'branch' || kind === 'orphan' ? null : 'warn');
  return h('div.lib-insp', {}, [
    head(detail.title, detail.videoDir, tags, menu),
    quotaControl(row, actions),
    h('section.lib-insp__section', {}, [
      sectionHead('library.insp.durations', formatDuration(row.totalDur)),
      episodeRuler({ episodes: detail.episodes, thumbUrl: (ep) => cacheUrl(detail.videoDir, ep.thumb) }),
    ]),
    h('section.lib-insp__section', {}, [
      sectionHead('library.insp.attention', attn.length),
      attn.length
        ? itemGroup(attn.map((a) => item({
          media: icon(ATTN_ICON[a.kind] ?? 'TriangleAlert'),
          title: i18nText(a.key, 'span', {}, a.vars),
          tone: warnTone(a.kind),
        })))
        : i18nText('library.insp.allGood', 'p', { class: 'lib-insp__muted' }),
    ]),
    h('section.lib-insp__section', {}, [
      sectionHead('library.insp.batches', 0),
      i18nText('library.insp.noBatches', 'p', { class: 'lib-insp__muted' }),
    ]),
    footer([button({ labelKey: 'library.createOutput', variant: 'primary', icon: 'SquarePlus', onClick: () => actions.open(row) })]),
  ]);
}

export function quotaInspector(row, actions) {
  return h('div.lib-insp', {}, [
    head(row.title, null, [], rowMenu(row, actions)),
    alert({ tone: 'info', titleKey: 'library.insp.quotaOnlyTitle', body: i18nText('library.insp.quotaOnly') }),
    quotaControl(row, actions),
    footer([button({ labelKey: 'library.scanFolder', variant: 'primary', icon: 'FolderSearch', onClick: (e) => actions.scanForQuota(row, e.currentTarget) })]),
  ]);
}

export function missingInspector(row, actions) {
  return h('div.lib-insp', {}, [
    head(row.title, row.videoDir, [], rowMenu(row, actions)),
    alert({ tone: 'warn', titleKey: row.state === 'missing' ? 'library.insp.missingTitle' : 'library.insp.unscannedTitle', body: i18nText(row.state === 'missing' ? 'library.insp.missingBody' : 'library.insp.unscannedBody') }),
    footer([
      button({ labelKey: 'library.rescan', variant: 'primary', icon: 'RefreshCw', onClick: (e) => actions.rescan(row, e.currentTarget) }),
    ]),
  ]);
}
