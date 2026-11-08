// Lưới tập của job (F15): mỗi tập một ô có nhãn tập, 4 vạch bước (Đo · Frame · Thoại · Claude) tô theo trạng thái,
// ô đang chạy sáng viền + % của bước đang chạy, ô lỗi viền đỏ; tập chỉ đọc chữ có vạch Đo/Frame mờ.
// Rê ô thấy chi tiết từng bước (tooltip); bấm ô để lọc log theo tập, bấm lại để bỏ lọc. Tiến độ SSE chỉ sửa ô đang chạy.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { STEPS, tileStatus, episodeSeconds, formatSeconds } from './queue-model.js';

function tipOf(ep) {
  const steps = STEPS.map((s) => {
    const st = ep.steps[s];
    const pct = st.status === 'running' && s !== 'claude' ? ` ${Math.round((st.pct ?? 0) * 100)}%` : '';
    return `${t(`queue.step.${s}`)}: ${t(`queue.stepStatus.${st.status}`)}${pct}`;
  });
  const time = episodeSeconds(ep);
  return [ep.label, ...steps, time >= 1 ? `${t('queue.col.time')}: ${formatSeconds(time)}` : null].filter(Boolean).join(' · ');
}

function tile(ep, onPick) {
  const pct = h('span.qtile__pct.mono');
  const bars = STEPS.map((s) => h('i', { dataset: { step: s } }));
  const el = h('button.qtile', { type: 'button', dataset: { key: ep.label }, onclick: () => onPick(ep.label) }, [
    h('span.qtile__label.mono', {}, ep.label),
    pct,
    h('span.qtile__bars', { 'aria-hidden': 'true' }, bars),
  ]);
  const sync = (next) => {
    el.dataset.status = tileStatus(next);
    el.dataset.read = String(!next.view);
    STEPS.forEach((s, i) => { bars[i].dataset.status = next.steps[s].status; });
    const run = STEPS.find((s) => next.steps[s].status === 'running' && s !== 'claude');
    pct.textContent = run ? `${Math.round((next.steps[run].pct ?? 0) * 100)}%` : '';
    const tip = tipOf(next);
    el.dataset.tip = tip;
    el.setAttribute('aria-label', tip);
  };
  sync(ep);
  el.sync = sync;
  return el;
}

export function episodeGrid({ onPick }) {
  const el = h('div.qgrid');
  const tiles = new Map();
  let selected = null;

  const mark = () => tiles.forEach((tl, k) => tl.setAttribute('aria-pressed', String(k === selected)));

  return {
    el,
    setEpisodes(eps) {
      tiles.clear();
      el.replaceChildren(...eps.map((ep) => {
        const tl = tile(ep, onPick);
        tiles.set(ep.label, tl);
        return tl;
      }));
      mark();
    },
    select(label) {
      selected = label;
      mark();
    },
    progress(eps) {
      for (const ep of eps) if (Object.values(ep.steps).some((s) => s.status === 'running')) tiles.get(ep.label)?.sync(ep);
    },
  };
}
