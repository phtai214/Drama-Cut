// Bước 4 · Tập sẽ phân tích (Trace 22/11/2026): thước một hàng, mỗi ô một tập. Ô đặc = xem ảnh + đọc SRT (màu body /
// hook trả phí), ô gạch = chỉ đọc SRT (tập đệm ±1), ô mờ = bỏ qua. Dưới thước là các đoạn tập bằng mono để soát nhanh.
// Dữ liệu lấy từ job xem trước của server (episodesToView / ToRead), đúng như job sẽ chạy.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';
import { alert } from '../../components/ui/alert.js';
import { episodesIn, usableEpisodes } from '../../../../server/src/services/jobs/episodes.js';
import { isBurned, labelRuns } from './wizard-model.js';

const STATES = ['view', 'read', 'skip'];

export function analysisScope(series, draft, job) {
  const order = usableEpisodes(series).map((e) => e.label);
  const view = new Set(job.episodesToView);
  const read = new Set(job.episodesToRead);
  const hook = new Set(episodesIn(usableEpisodes(series), draft.hookRange).map((e) => e.label));
  const stateOf = (l) => (view.has(l) ? 'view' : read.has(l) ? 'read' : 'skip');
  const lists = { view: [], read: [], skip: [] };
  // F20: phim sub cứng đọc sub trên hình (OCR) thay vì đọc SRT
  const key = (st) => (isBurned(series) && st !== 'skip' ? `wizard.scope.${st}Ocr` : `wizard.scope.${st}`);
  for (const l of order) lists[stateOf(l)].push(l);

  const bar = h('ol.scope-bar', { 'aria-hidden': 'true' }, order.map((l) => h('li.scope-bar__cell', {
    title: `${l} · ${t(key(stateOf(l)))}`,
    dataset: { state: stateOf(l), part: hook.has(l) ? 'hook' : 'body' },
  })));
  bar.style.setProperty('--n', order.length);

  const used = lists.view.length + lists.read.length;
  const legend = h('dl.scope-legend', {}, STATES.map((s) => h('div.scope-legend__row', {}, [
    h('dt', {}, [h(`span.scope-swatch.is-${s}`), i18nText(key(s), 'span')]),
    h('dd.mono', {}, lists[s].length ? [h('b', {}, String(lists[s].length)), ' ', labelRuns(order, lists[s])] : '–'),
  ])));
  // Body "Tự động" buộc phải xem cả khoảng body: nhắc kéo khoảng riêng ở bước 3 nếu muốn bớt tập
  const auto = draft.mode !== 'hooks' && draft.bodies.some((b) => !b.range);
  return h('div.scope', {}, [
    h('p.scope-head', {}, [
      i18nText('wizard.scope.count', 'span', {}, { n: used, total: order.length }),
      lists.skip.length ? i18nText('wizard.scope.saved', 'span', { class: 'scope-head__saved' }, { n: lists.skip.length }) : null,
    ]),
    bar,
    legend,
    auto ? alert({ tone: 'info', titleKey: 'wizard.scope.autoHint', titleVars: { range: `${draft.bodyRange[0]}–${draft.bodyRange[1]}` } }) : null,
  ]);
}
