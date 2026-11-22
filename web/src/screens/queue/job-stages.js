// Bảng theo dõi trực tiếp của một job (F15): vòng tiến độ lớn (% mono + số bước), 4 chặng Đo → Frame → Thoại → Claude
// nối nhau bằng đường tiến độ, mỗi chặng có số xong/tổng + thanh mảnh + trạng thái; dòng "Đang làm" có chấm nhấp nháy;
// thời gian đã chạy (tự tăng mỗi giây khi job chạy) và còn lại. update(state) gọi mỗi lần SSE báo tiến độ.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { claudeMark } from '../../components/ui/claude-mark.js';
import { i18nText } from '../../components/ui/text.js';
import { stageStats, jobProgress, etaLabel, elapsedMs, currentActivity, formatSeconds, errorCount } from './queue-model.js';

const STAGE_ICON = { measure: 'Activity', frame: 'Image', speech: 'AudioLines', subs: 'Captions' };
const R = 44;
const C = 2 * Math.PI * R;

function ring() {
  const wrap = document.createElement('div');
  wrap.className = 'qring';
  wrap.innerHTML = `<svg viewBox="0 0 104 104" aria-hidden="true"><defs><linearGradient id="qring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs><circle class="qring__track" cx="52" cy="52" r="${R}"/><circle class="qring__fill" cx="52" cy="52" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>`;
  const num = h('span.qring__num.mono');
  const sub = h('span.qring__sub.mono');
  wrap.append(h('div.qring__label', {}, [num, sub]));
  return {
    el: wrap,
    set(ratio, done, total, running) {
      wrap.querySelector('.qring__fill').setAttribute('stroke-dashoffset', String(C * (1 - ratio)));
      wrap.classList.toggle('is-running', running);
      num.textContent = `${Math.floor(ratio * 100)}%`;
      sub.textContent = `${done}/${total}`;
    },
  };
}

function stage(step) {
  const count = h('span.qstage__count.mono');
  const fill = h('i');
  const state = h('span.qstage__state');
  const el = h('li.qstage', { dataset: { step } }, [
    h('span.qstage__icon', {}, step === 'claude' ? claudeMark({ size: 'sm' }) : icon(STAGE_ICON[step])),
    h('span.qstage__text', {}, [i18nText(`queue.step.${step}`, 'span', { class: 'qstage__name' }), count]),
    h('span.qstage__bar', { 'aria-hidden': 'true' }, fill),
    state,
  ]);
  return {
    el,
    set(s) {
      el.dataset.status = s.status;
      fill.style.inlineSize = `${Math.round(s.pct * 1000) / 10}%`;
      // Claude là một bước cả job: hiện % (cập nhật theo SSE khi Claude đọc / xem từng tập)
      count.textContent = s.step === 'claude' || s.step === 'subs' ? (s.status === 'pending' ? '' : `${Math.round(s.pct * 100)}%`) : `${s.done}/${s.total}`;
      const key = s.errors ? 'queue.live.errors' : `queue.live.${s.status}`;
      state.replaceChildren(i18nText(key, 'span', {}, { n: s.errors }));
      el.setAttribute('aria-label', `${t(`queue.step.${s.step}`)}: ${t(key, { n: s.errors })}`);
    },
  };
}

// Độ dài đường sáng (0 → 1) giữa tâm icon chặng đầu và chặng cuối: chặng xong đẩy đường tới chặng kế, chặng đang
// chạy đẩy thêm theo % của nó
function flowOf(stats) {
  const seg = 1 / (stats.length - 1);
  let flow = 0;
  for (let i = 0; i < stats.length - 1; i++) {
    const s = stats[i];
    if (s.status === 'done') flow += seg;
    else {
      flow += seg * s.pct;
      break;
    }
  }
  return flow;
}

export function jobStages() {
  const r = ring();
  const stages = Object.fromEntries(['measure', 'frame', 'speech', 'claude', 'subs'].map((s) => [s, stage(s)]));
  const live = h('p.qlive', { role: 'status', 'aria-live': 'polite' });
  const elapsed = h('span.qtime__val.mono');
  const eta = h('span.qtime__val.mono');
  const errs = h('span.qd__errs');
  let state = null;
  let timer = 0;

  const el = h('section.qpanel', {}, [
    r.el,
    h('div.qpanel__main', {}, [
      h('ol.qstages', {}, Object.values(stages).map((s) => s.el)),
      h('div.qpanel__foot', {}, [
        live,
        h('div.qtime', {}, [
          h('span.qtime__item', {}, [icon('Clock3'), i18nText('queue.live.elapsed', 'span', { class: 'qtime__key' }), elapsed]),
          h('span.qtime__item', {}, [icon('Timer'), eta]),
          errs,
        ]),
      ]),
    ]),
  ]);

  const tickElapsed = () => {
    if (!el.isConnected) return stop();
    elapsed.textContent = formatSeconds(elapsedMs(state) / 1000);
  };
  const stop = () => { clearInterval(timer); timer = 0; };

  function update(next) {
    state = next;
    const p = jobProgress(next);
    const running = next.status === 'running';
    r.set(p.ratio, p.done, p.total, running);
    const stats = stageStats(next);
    for (const s of stats) stages[s.step].set(s);
    // Chặng Dịch sub chỉ hiện ở job có chọn ngôn ngữ sub
    stages.subs.el.hidden = !stats.some((s) => s.step === 'subs');
    el.dataset.stages = String(stats.length);
    // Đường nối giữa các chặng sáng tới chặng đang chạy
    // (đường dài từ chặng đầu tới chặng cuối nên 4 chặng xong = 1, không vượt 1 kẻo tràn khung)
    el.style.setProperty('--qflow', String(Math.min(1, flowOf(stats))));
    const a = currentActivity(next);
    live.dataset.on = String(Boolean(a) && running);
    live.replaceChildren(
      h('span.qlive__dot', { 'aria-hidden': 'true' }),
      a?.claude
        ? i18nText(a.ep ? 'queue.claude.viewing' : 'queue.claude.working', 'span', {}, { ep: a.ep })
        : a?.subs
          ? i18nText('queue.live.subs', 'span', {}, { pct: Math.round(a.pct * 100) })
          : a
          ? i18nText('queue.live.now', 'span', {}, { ep: a.ep, step: t(`queue.step.${a.step}`), pct: Math.round(a.pct * 100) })
          : i18nText(`queue.status.${next.status}`, 'span'),
    );
    const e = etaLabel(next);
    // "còn ~2 phút" đã có chữ "còn"; job không chạy thì không có ước tính
    eta.replaceChildren(e ? i18nText(e.key, 'span', {}, e.vars) : i18nText('queue.live.noEta', 'span'));
    const n = errorCount(next);
    errs.replaceChildren(n ? i18nText('queue.errors', 'span', {}, { n }) : '');
    tickElapsed();
    if (running && !timer) timer = setInterval(tickElapsed, 1000);
    if (!running) stop();
  }

  return { el, update };
}
