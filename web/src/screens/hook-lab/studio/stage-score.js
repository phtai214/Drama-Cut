// Chặng 5 · Chấm điểm (F16 đợt 2): đưa video hook đã gen cho Virality Predictor của Higgsfield, xem điểm realtime,
// Higgsfield gợi ý video hay nhất, chọn video để xuất. Đầu chặng là dải 3 bước như trang Higgsfield (Chọn clip →
// Higgsfield phân tích → Xem kết quả). Chặng không bắt buộc: Xuất vẫn mở khi đã chọn video.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { button } from '../../../components/ui/button.js';
import { openModal } from '../../../components/ui/modal.js';
import { i18nText } from '../../../components/ui/text.js';
import { higgsfieldMark } from '../../../components/ui/higgsfield-mark.js';
import { MAX_SCORE_SEC } from '../../../../../server/src/services/hookgen/virality-parse.js';
import { assetUrl, assetsOf, latestScores, rankScores } from './studio-model.js';
import { scoreCard } from './score-card.js';

const MAX_PICK = 4;
const STEPS = ['pick', 'analyze', 'results'];

export function stageScore({ session: first, jobId, hookId, connected, onScore, onCancel, onUse }) {
  let session = first;
  const durs = new Map();
  let picked = new Set();
  const hero = h('ol.vp-steps');
  const grid = h('div.vp-pick__grid');
  const reason = h('p.vp-pick__reason', { 'aria-live': 'polite' });
  const go = button({ labelKey: 'hookstudio.vp.go', variant: 'primary', icon: 'Sparkles', onClick: () => confirm() });
  const results = h('div.vp-results', { 'aria-live': 'polite' });

  const live = () => latestScores(session).some((x) => ['uploading', 'generating'].includes(x.run.status));
  const tooLong = (file) => (durs.get(file) ?? 0) > MAX_SCORE_SEC + 0.5;

  function confirm() {
    const files = [...picked];
    const m = openModal({
      titleKey: 'hookstudio.vp.confirmTitle', width: 'sm',
      body: h('div.gen-confirm', {}, [
        h('p.vp-confirm__line', {}, [higgsfieldMark({ size: 'md' }), i18nText('hookstudio.vp.confirmBody', 'span', {}, { n: files.length })]),
        i18nText('hookstudio.vp.confirmHint', 'p', { class: 'lib-insp__muted' }),
      ]),
      footer: [button({ labelKey: 'ui.cancel', onClick: () => m.close() }), button({ labelKey: 'hookstudio.vp.go', variant: 'primary', icon: 'Sparkles', onClick: () => { m.close(); onScore(files); } })],
    });
  }

  function paintHero() {
    const scores = latestScores(session);
    const at = live() ? 1 : scores.some((x) => x.run.status === 'done') ? 2 : 0;
    hero.replaceChildren(...STEPS.map((k, i) => h('li.vp-step', { dataset: { state: i < at ? 'done' : i === at ? 'now' : 'wait' } }, [
      h('span.vp-step__num.mono', {}, i < at ? icon('Check') : String(i + 1)),
      h('span.vp-step__text', {}, [i18nText(`hookstudio.vp.step.${k}`, 'strong'), i18nText(`hookstudio.vp.step.${k}Hint`, 'span')]),
      i === 1 && at === 1 ? h('span.vp-step__bar', { 'aria-hidden': 'true' }, h('i')) : null,
    ])));
  }

  function paintPicker() {
    const videos = assetsOf(session, 'video').reverse();
    grid.replaceChildren(...videos.map((a) => {
      const on = picked.has(a.file);
      const long = tooLong(a.file);
      const dur = durs.get(a.file);
      const v = h('video', { src: assetUrl(jobId, hookId, a.file), muted: true, playsInline: true, preload: 'metadata', onloadedmetadata: (e) => {
        if (durs.has(a.file)) return;
        durs.set(a.file, e.target.duration);
        if (tooLong(a.file)) picked.delete(a.file);
        paintPicker();
        paintActions();
      } });
      return h('button.vp-clip', { type: 'button', 'aria-pressed': String(on), disabled: long, dataset: long ? { tip: t('hookstudio.vp.tooLong', { n: MAX_SCORE_SEC }) } : {}, onclick: () => {
        if (on) picked.delete(a.file);
        else if (picked.size < MAX_PICK) picked.add(a.file);
        paintPicker();
        paintActions();
      } }, [v, h('span.vp-clip__check', { 'aria-hidden': 'true' }, on ? icon('Check') : null), dur ? h('span.vp-clip__dur.mono', {}, `${dur.toFixed(1)}s`) : null, session.picks.video === a.file ? i18nText('hookstudio.vp.inUse', 'span', { class: 'vp-clip__use' }) : null]);
    }));
  }

  function paintActions() {
    const lock = !connected ? 'hfOff' : live() ? 'busy' : !picked.size ? 'pickClip' : null;
    go.disabled = Boolean(lock);
    reason.replaceChildren(lock ? i18nText(lock === 'pickClip' ? 'hookstudio.vp.pickHint' : `hookstudio.lock.${lock}`, 'span', {}, { n: MAX_PICK }) : i18nText('hookstudio.vp.ready', 'span', {}, { n: picked.size }));
  }

  function paintResults() {
    const ranked = rankScores(latestScores(session));
    if (!ranked.length) {
      results.replaceChildren(h('div.vp-empty', {}, [higgsfieldMark({ size: 'md', off: true }), i18nText('hookstudio.vp.empty', 'p')]));
      return;
    }
    let rank = 0;
    results.replaceChildren(...ranked.map((x) => scoreCard({
      ...x, rank: x.run.status === 'done' ? ++rank : null, best: session.scoreBest === x.file, picked: session.picks.video === x.file,
      jobId, hookId, onUse, onCancel,
    })));
  }

  function update(next) {
    session = next;
    // Lần đầu vào chặng: chọn sẵn video đang dùng (hoặc tối đa 4 video mới nhất chưa chấm)
    if (!picked.size && !latestScores(next).length) picked = new Set(assetsOf(next, 'video').reverse().slice(0, MAX_PICK).map((a) => a.file));
    paintHero();
    paintPicker();
    paintActions();
    paintResults();
  }

  const el = h('div.stage-score', {}, [
    h('section.vp-hero', {}, [
      h('header.vp-hero__head', {}, [
        higgsfieldMark({ size: 'md', off: !connected }),
        h('div', {}, [i18nText('hookstudio.vp.title', 'h3'), i18nText('hookstudio.vp.subtitle', 'p')]),
      ]),
      hero,
    ]),
    h('section.vp-pick', {}, [
      h('header.vp-pick__head', {}, [i18nText('hookstudio.vp.pickTitle', 'h3'), i18nText('hookstudio.vp.pickLimit', 'span', {}, { n: MAX_PICK, s: MAX_SCORE_SEC })]),
      grid,
      h('div.vp-pick__actions', {}, [reason, go]),
    ]),
    h('section.vp-board', {}, [i18nText('hookstudio.vp.boardTitle', 'h3'), results]),
  ]);
  update(first);
  return { el, update };
}
