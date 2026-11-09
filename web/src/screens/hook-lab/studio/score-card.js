// Thẻ kết quả Virality Predictor của một video (F16 đợt 2). Đang chạy: 4 pha (tải lên · gửi · phân tích · xong), đồng hồ,
// trạng thái job. Xong: vòng điểm Engagement (SVG tự vẽ, số đếm lên), Virality · Hold rate · Hook mạnh nhất, đường điểm
// theo giây dưới video có vạch giây đỉnh (bấm để tua), bản đồ não 5 vùng (ô nhiệt + thanh số), nút dùng để xuất.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { countUp } from '../../../lib/motion.js';
import { button } from '../../../components/ui/button.js';
import { i18nText } from '../../../components/ui/text.js';
import { higgsfieldMark } from '../../../components/ui/higgsfield-mark.js';
import { BRAIN } from '../../../../../server/src/services/hookgen/virality-parse.js';
import { assetUrl, clock, elapsedSec, jobStatuses, scorePhase } from './studio-model.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const fmt = (v, unit = '') => (v == null ? '–' : `${Number(v).toFixed(v % 1 ? 1 : 0)}${unit}`);

// Vòng điểm: nền + cung theo điểm 0–100
function ring(value) {
  const R = 44;
  const C = 2 * Math.PI * R;
  const box = svg('svg', { viewBox: '0 0 104 104', class: 'vp-ring__svg', 'aria-hidden': 'true' });
  box.append(svg('circle', { cx: 52, cy: 52, r: R, class: 'vp-ring__track' }));
  const arc = svg('circle', { cx: 52, cy: 52, r: R, class: 'vp-ring__arc', 'stroke-dasharray': `${C}`, 'stroke-dashoffset': `${C}` });
  box.append(arc);
  requestAnimationFrame(() => arc.setAttribute('stroke-dashoffset', String(C * (1 - Math.min(100, value ?? 0) / 100))));
  const num = h('span.vp-ring__num.mono');
  countUp(num, value ?? 0, (v) => (value == null ? '–' : String(Math.round(v))));
  return h('div.vp-ring', { role: 'img', 'aria-label': `${t('hookstudio.vp.engagement')} ${fmt(value)}` }, [box, h('div.vp-ring__label', {}, [num, i18nText('hookstudio.vp.engagement', 'span')])]);
}

// Đường điểm theo giây dưới video, vạch ở giây đỉnh; bấm vạch → video tua tới đó
function timeline(score, dur, video) {
  const total = dur || score.timeline?.at(-1)?.t || 10;
  const pts = score.timeline ?? [];
  const line = svg('svg', { viewBox: '0 0 100 24', preserveAspectRatio: 'none', class: 'vp-tl__svg', 'aria-hidden': 'true' });
  if (pts.length) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(p.t / total) * 100},${24 - (p.v / 100) * 22}`).join(' ');
    line.append(svg('path', { d: `${d} L100,24 L0,24 Z`, class: 'vp-tl__area' }), svg('path', { d, class: 'vp-tl__line' }));
  }
  const peak = score.peakSec;
  return h('div.vp-tl', {}, [
    line,
    peak != null ? h('button.vp-tl__peak', { type: 'button', style: { left: `${Math.min(100, (peak / total) * 100)}%` }, 'aria-label': `${t('hookstudio.vp.peak')} ${fmt(peak, 's')}`, dataset: { tip: `${t('hookstudio.vp.peak')} · ${fmt(peak, 's')}` }, onclick: () => { video.currentTime = peak; video.play().catch(() => {}); } }, h('i')) : null,
    h('div.vp-tl__axis.mono', {}, [h('span', {}, '0s'), h('span', {}, `${Math.round(total)}s`)]),
  ]);
}

function brain(score) {
  return h('div.vp-brain', {}, [
    h('div.vp-brain__head', {}, [i18nText('hookstudio.vp.brain', 'h4'), i18nText('hookstudio.vp.brainHint', 'span')]),
    h('ul.vp-brain__list', {}, BRAIN.map((k) => {
      const v = score.brain?.[k];
      return h('li.vp-brain__row', { style: { '--v': `${v ?? 0}%` } }, [
        h('span.vp-brain__cell', { 'aria-hidden': 'true' }),
        i18nText(`hookstudio.vp.region.${k}`, 'span', { class: 'vp-brain__name' }),
        h('span.vp-brain__bar', { 'aria-hidden': 'true' }, h('i')),
        h('span.vp-brain__val.mono', {}, fmt(v)),
      ]);
    })),
  ]);
}

const PHASES = ['upload', 'send', 'analyze', 'done'];
// Job chấm điểm: "đang tạo" của lượt gen đọc thành "đang phân tích"
const jobLabel = (status) => {
  const st = String(status ?? 'queued').toLowerCase();
  return t(st === 'in_progress' ? 'hookstudio.vp.phase.analyze' : st === 'completed' ? 'hookstudio.vp.phase.done' : `hookstudio.job.${st}`);
};

export function scoreCard({ file, run, rank, best, picked, jobId, hookId, onUse, onCancel }) {
  const src = assetUrl(jobId, hookId, file);
  const video = h('video.vp-card__video', { src, muted: true, playsInline: true, preload: 'metadata', loop: true, onmouseenter: (e) => e.target.play().catch(() => {}), onmouseleave: (e) => e.target.pause() });
  const live = ['uploading', 'generating'].includes(run.status);
  const done = run.status === 'done' && run.score;
  const head = h('header.vp-card__head', {}, [
    done ? h('span.vp-card__rank.mono', {}, `#${rank}`) : null,
    h('span.vp-card__file.mono', { title: file }, file),
    best ? h('span.vp-best', {}, [higgsfieldMark({ size: 'sm' }), i18nText('hookstudio.vp.best', 'span')]) : null,
    picked ? h('span.vp-picked', {}, [icon('Check'), i18nText('hookstudio.vp.picked', 'span')]) : null,
  ]);
  let body;
  if (done) {
    const s = run.score;
    body = [
      h('div.vp-card__top', {}, [
        ring(s.engagement),
        h('dl.vp-stats', {}, [
          h('div', {}, [i18nText('hookstudio.vp.virality', 'dt'), h('dd.mono', {}, fmt(s.virality))]),
          h('div', {}, [i18nText('hookstudio.vp.hold', 'dt'), h('dd.mono', {}, fmt(s.holdRate, '%'))]),
          h('div', {}, [i18nText('hookstudio.vp.peak', 'dt'), h('dd.mono', {}, fmt(s.peakSec, 's'))]),
          s.hookStrength != null ? h('div', {}, [i18nText('hookstudio.vp.hookStrength', 'dt'), h('dd.mono', {}, fmt(s.hookStrength))]) : null,
        ]),
      ]),
      timeline(s, run.params.dur, video),
      brain(s),
      h('footer.vp-card__foot', {}, picked
        ? [i18nText('hookstudio.vp.pickedHint', 'span', { class: 'vp-card__hint' })]
        : [button({ labelKey: 'hookstudio.vp.use', variant: best ? 'primary' : 'secondary', size: 'sm', icon: 'ArrowRight', onClick: () => onUse(file) })]),
    ];
  } else if (live) {
    const phase = Math.max(0, scorePhase(run));
    const time = h('span.mono', {}, clock(elapsedSec(run)));
    const tick = setInterval(() => { if (!time.isConnected) return clearInterval(tick); time.textContent = clock(elapsedSec(run)); }, 1000);
    const jobs = jobStatuses(run);
    body = [
      h('div.vp-live', { 'aria-live': 'polite' }, [
        h('div.vp-live__head', {}, [h('span.vp-live__spin', { 'aria-hidden': 'true' }, icon('LoaderCircle')), i18nText(`hookstudio.vp.phase.${PHASES[phase]}`, 'strong'), time]),
        h('ol.vp-live__phases', {}, PHASES.map((p, i) => h('li', { dataset: { state: i < phase ? 'done' : i === phase ? 'live' : 'wait' } }, [h('i', { 'aria-hidden': 'true' }), i18nText(`hookstudio.vp.phase.${p}`, 'span')]))),
        jobs.length ? h('p.vp-live__job.mono', {}, jobs.map((j) => `${j.jobId.slice(0, 8)} · ${jobLabel(j.status)}`).join('  ')) : i18nText('hookstudio.vp.wait', 'p', { class: 'vp-live__job' }),
        button({ labelKey: 'hookstudio.run.cancel', size: 'sm', variant: 'ghost', icon: 'X', onClick: onCancel }),
      ]),
    ];
  } else {
    body = [h('p.vp-card__error', { role: 'alert' }, [icon(run.status === 'canceled' ? 'Circle' : 'CircleAlert'), i18nText(run.status === 'canceled' ? 'hookstudio.run.canceled' : `hookstudio.err.${run.error ?? 'SCORE_FAILED'}`, 'span')])];
  }
  return h('article.vp-card', { dataset: { status: run.status, best: String(Boolean(best)), picked: String(Boolean(picked)) } }, [
    h('div.vp-card__media', {}, video),
    h('div.vp-card__body', {}, [head, ...body]),
  ]);
}
