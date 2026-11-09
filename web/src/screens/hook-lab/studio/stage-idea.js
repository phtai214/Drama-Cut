// Chặng 1 · Ý tưởng (F16): brief Claude đã viết (tiêu đề, ý tưởng, nhịp theo giây, overlay) bên trái; bảng nhân vật
// bên phải: mỗi nhân vật 3 ảnh toàn thân · outfit · mặt cận (cắt bằng Vision), chọn lại frame ±3s, dựng lại.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { button } from '../../../components/ui/button.js';
import { slider } from '../../../components/ui/slider.js';
import { openModal } from '../../../components/ui/modal.js';
import { i18nText } from '../../../components/ui/text.js';
import { frameUrl, refWindow, sec, snapFrame } from '../hook-model.js';
import { heatMeter } from '../hook-card.js';
import { castUrl } from './studio-model.js';

const SHOT_ORDER = ['full', 'outfit', 'face'];

function beatsList(list) {
  return h('ol.hl-beats', {}, list.map((b) => {
    const m = /^\s*([\d.,]+\s*[–-]\s*[\d.,]+\s*s)\s*:?\s*(.*)$/.exec(b);
    return h('li.hl-beats__row', {}, m ? [h('span.hl-beats__t.mono', {}, m[1].replace(/\s+/g, '')), h('span', {}, m[2])] : [h('span.hl-beats__t'), h('span', {}, b)]);
  }));
}

function ideaCard(hook) {
  return h('article.idea', {}, [
    h('header.idea__head', {}, [i18nText('hookstudio.idea.brief', 'span', { class: 'idea__eyebrow' }), heatMeter(hook.tag)]),
    h('h3.idea__title', {}, hook.title ?? hook.output),
    hook.idea ? h('p.hl-prose', {}, hook.idea) : null,
    hook.startFrame ? h('div.idea__block', {}, [i18nText('hooklab.insp.startFrame', 'h4'), h('p.hl-prose', {}, hook.startFrame)]) : null,
    hook.beats?.length ? h('div.idea__block', {}, [i18nText('hooklab.insp.beats', 'h4'), beatsList(hook.beats)]) : null,
    hook.overlay ? h('div.idea__block', {}, [i18nText('hooklab.insp.overlay', 'h4'), h('p.hl-overlay', {}, hook.overlay)]) : null,
    hook.cliffLink ? h('div.idea__block', {}, [i18nText('hooklab.insp.cliff', 'h4'), h('p.hl-prose', {}, hook.cliffLink)]) : null,
  ]);
}

// Hộp chọn lại frame: thanh trượt từng frame ±3s quanh thời điểm hiện tại, xem trước, "Dùng frame này" dựng lại 3 ảnh
function openRepick({ jobId, ref, onUse }) {
  const win = refWindow({ t: ref.t }, ref.fps ?? 24, ref.dur ?? null);
  let cur = ref.t;
  const img = h('img.repick__img', { src: frameUrl(jobId, ref.ep, cur), alt: '' });
  const s = slider({
    labelKey: 'hookstudio.cast.moment', min: win.min, max: win.max, step: win.step, value: cur,
    format: (v) => `${ref.ep} @ ${sec(v)}s`,
    onChange: (v) => { cur = snapFrame(v, ref.fps ?? 24); img.src = frameUrl(jobId, ref.ep, cur); },
  });
  const m = openModal({
    titleKey: 'hookstudio.cast.repickTitle', descKey: 'hookstudio.cast.repickDesc', width: 'sm',
    body: h('div.repick', {}, [h('div.repick__frame', {}, img), s]),
    footer: [
      button({ labelKey: 'ui.cancel', onClick: () => m.close() }),
      button({ labelKey: 'hookstudio.cast.use', variant: 'primary', icon: 'Crop', onClick: () => { m.close(); onUse(cur); } }),
    ],
  });
}

function castCard(c, { jobId, hookId, busy, onRebuild, onRepick }) {
  return h('article.cast', { dataset: { built: String(c.built) } }, [
    h('header.cast__head', {}, [
      h('div.cast__who', {}, [h('h4', { title: c.who }, c.who), h('span.mono', {}, `${c.ep} @ ${sec(c.t)}s`)]),
      !c.place && c.vision === false ? i18nText('hookstudio.cast.noVision', 'span', { class: 'cast__warn', title: t('hookstudio.cast.noVisionHint') }) : null,
    ]),
    h(`div.cast__shots${c.place ? '.is-place' : ''}`, {}, (c.place ? ['full'] : SHOT_ORDER).map((kind) => {
      const shot = c.shots.find((x) => x.kind === kind);
      return h(`figure.cast__shot.is-${kind}`, {}, [
        shot?.file && !busy
          ? h('img', { src: castUrl(jobId, hookId, shot.file, `${c.t}`), alt: `${c.who} · ${t(`hookstudio.cast.${kind}`)}`, loading: 'lazy', decoding: 'async' })
          : h('span.cast__ph', { 'aria-hidden': 'true' }),
        i18nText(c.place ? 'hookstudio.cast.place' : `hookstudio.cast.${kind}`, 'figcaption'),
      ]);
    })),
    h('footer.cast__foot', {}, [
      button({ labelKey: 'hookstudio.cast.repick', size: 'sm', icon: 'ScanSearch', disabled: busy, onClick: () => onRepick(c) }),
      button({ labelKey: 'hookstudio.cast.rebuild', size: 'sm', variant: 'ghost', icon: 'RefreshCw', disabled: busy, onClick: () => onRebuild(c) }),
    ]),
  ]);
}

export function stageIdea({ hook, cast, castBusy, jobId, hookId, onBuild }) {
  const refOf = (c) => hook.refs.find((r) => r.who === c.who) ?? { ep: c.ep, t: c.t };
  return h('div.stage-idea', {}, [
    ideaCard(hook),
    h('section.castboard', { 'aria-busy': String(castBusy) }, [
      h('header.castboard__head', {}, [i18nText('hookstudio.cast.title', 'h3'), i18nText('hookstudio.cast.hint', 'p')]),
      cast.length
        ? h('div.castboard__grid', {}, cast.map((c) => castCard(c, {
          jobId, hookId, busy: castBusy,
          onRebuild: () => onBuild({ who: c.who }),
          onRepick: () => openRepick({ jobId, ref: { ...refOf(c), t: c.t }, onUse: (tt) => onBuild({ who: c.who, t: tt }) }),
        })))
        : i18nText('hookstudio.cast.none', 'p', { class: 'lib-insp__muted' }),
    ]),
  ]);
}
