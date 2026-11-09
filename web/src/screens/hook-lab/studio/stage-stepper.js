// Thanh 6 chặng của Xưởng hook AI (F16): nút tròn + nhãn + dòng trạng thái thật của từng chặng, đường ray chạy qua
// tâm các nút. "Xong" tính theo dữ liệu (đã chọn ảnh/video, đã chấm, đã xuất), không theo chỗ đang đứng: làm tới đâu
// ray sáng tới đó; chặng có lượt đang chạy thì đoạn ray tới nó có vệt chạy + đồng hồ.
import { h } from '../../../lib/dom.js';
import { onLangChange, t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { STAGES, assetsOf, clock, elapsedSec, latestScores, liveRun, stageLock } from './studio-model.js';

const RUN_KIND = { image: 'image', video: 'video', score: 'score' };

// Trạng thái dữ liệu từng chặng → { done, meta }
export function stageFacts(s) {
  const n = (kind) => assetsOf(s, kind).length;
  const picked = (kind) => (s.picks[kind] ? t('hookstudio.sp.picked', { n: n(kind) }) : n(kind) ? t('hookstudio.sp.results', { n: n(kind) }) : t('hookstudio.sp.none'));
  const scored = latestScores(s).filter((x) => x.run.status === 'done' && x.run.score);
  const top = Math.max(...scored.map((x) => x.run.score.engagement ?? 0), 0);
  return {
    idea: { done: Boolean(s.chosen), meta: s.messages.length ? t('hookstudio.sp.messages', { n: s.messages.length }) : t('hookstudio.sp.brief') },
    options: { done: Boolean(s.chosen) && Boolean(s.prompts.image.trim()), meta: t('hookstudio.sp.options', { n: s.options.length }) },
    image: { done: Boolean(s.picks.image), meta: picked('image') },
    video: { done: Boolean(s.picks.video), meta: picked('video') },
    score: { done: scored.length > 0, meta: scored.length ? t('hookstudio.sp.top', { n: Math.round(top) }) : t('hookstudio.sp.unscored') },
    export: { done: (s.exports?.length ?? 0) > 0, meta: s.exports?.length ? t('hookstudio.sp.exported') : t('hookstudio.sp.notExported') },
  };
}

export function stageStepper({ onGo }) {
  const fill = h('i.hsp__fill');
  const run = h('i.hsp__run');
  const list = h('ol.hsp__list');
  const el = h('nav.hsp', { 'aria-label': t('hookstudio.stagesLabel') }, [h('div.hsp__track', { 'aria-hidden': 'true' }, [fill, run]), list]);
  let timer = 0;
  let last = null;
  // Chữ trạng thái dựng lúc vẽ: đổi ngôn ngữ thì vẽ lại (bỏ theo dõi khi thanh rời trang)
  const off = onLangChange(() => {
    if (!el.isConnected) return off();
    if (last) paint(...last);
  });

  function paint(session, stage) {
    last = [session, stage];
    const facts = stageFacts(session);
    const live = liveRun(session);
    const runningAt = live ? STAGES.findIndex((id) => RUN_KIND[id] === live.kind) : -1;
    const lastDone = STAGES.reduce((acc, id, i) => (facts[id].done ? i : acc), -1);
    const span = STAGES.length - 1;
    el.style.setProperty('--hsp-fill', String(Math.max(0, lastDone) / span));
    el.style.setProperty('--hsp-run-from', String(Math.max(0, lastDone) / span));
    el.style.setProperty('--hsp-run-to', String(Math.max(0, runningAt) / span));
    el.setAttribute('aria-label', t('hookstudio.stagesLabel'));
    run.hidden = runningAt <= lastDone;

    clearInterval(timer);
    const clocks = [];
    list.replaceChildren(...STAGES.map((id, i) => {
      const on = id === stage;
      const running = i === runningAt;
      const lock = stageLock(id, session);
      const state = running ? 'running' : facts[id].done ? 'done' : 'todo';
      // Lượt chấm: "đang tạo" đọc thành "đang phân tích"
      const doing = () => `${t(live.kind === 'score' && live.status === 'generating' ? 'hookstudio.vp.phase.analyze' : `hookstudio.run.${live.status}`)} · ${clock(elapsedSec(live))}`;
      const meta = h('span.hsp__meta.mono', {}, running ? doing() : facts[id].meta);
      meta.title = meta.textContent;
      if (running) clocks.push(() => { meta.textContent = doing(); });
      return h('li.hsp__step', { dataset: { state, current: String(on) } }, h('button.hsp__btn', {
        type: 'button',
        'aria-current': on ? 'step' : null,
        'aria-label': `${i + 1}. ${t(`hookstudio.stage.${id}`)} · ${meta.textContent}`,
        disabled: Boolean(lock) && !on,
        dataset: lock && !on ? { tip: t(`hookstudio.lock.${lock}`) } : {},
        onclick: () => !on && onGo(id),
      }, [
        h('span.hsp__node.mono', { 'aria-hidden': 'true' }, running ? icon('LoaderCircle') : state === 'done' ? icon('Check') : lock && !on ? icon('Lock') : String(i + 1)),
        h('span.hsp__text', {}, [h('span.hsp__label', {}, t(`hookstudio.stage.${id}`)), meta]),
      ]));
    }));
    // Đồng hồ của chặng đang chạy (tự dừng khi thanh rời trang)
    if (clocks.length) {
      timer = setInterval(() => {
        if (!el.isConnected) return clearInterval(timer);
        clocks.forEach((f) => f());
      }, 1000);
    }
  }

  return { el, paint };
}
