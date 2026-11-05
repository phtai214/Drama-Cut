// Thẻ hook trên Kanban: dải màu loại ở mép trái (A xanh, B magenta, C sọc như timeline), tên creative mono,
// độ nóng 3 vạch (chỉ C), tiêu đề 2 dòng, ảnh thu nhỏ (ref của C / frame giữa đoạn nguồn A/B), chân thẻ.
import { h } from '../../lib/dom.js';
import { pressSpring } from '../../lib/motion.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { cardThumbs, frameUrl, heat, hookKey, sec, sourceLen, tagKey } from './hook-model.js';

// A/B chưa có tiêu đề: lấy vế đầu của "why" ("Cảnh hôn trên giường phòng y tế: …")
export function hookTitle(hk) {
  if (hk.title) return hk.title;
  const head = String(hk.why ?? '').split(/[:.]/)[0].trim();
  return head || hk.output;
}

export function heatMeter(tag) {
  if (!tag) return null;
  const n = heat(tag);
  return h('span.hl-heat', { 'data-tip': t(`hooklab.tag.${tagKey(tag)}`), 'aria-label': t(`hooklab.tag.${tagKey(tag)}`), role: 'img', dataset: { i18nAttr: `data-tip:hooklab.tag.${tagKey(tag)};aria-label:hooklab.tag.${tagKey(tag)}` } },
    [1, 2, 3].map((i) => h(`span.hl-heat__bar${i <= n ? '.is-on' : ''}`)));
}

function thumbs(hk) {
  const { thumbs: list, more } = cardThumbs(hk);
  if (!list.length) return null;
  return h('div.hl-card__thumbs', { 'aria-hidden': 'true' }, [
    ...list.map((r) => h('img.hl-thumb', { src: frameUrl(hk.jobId, r.ep, r.t), alt: '', loading: 'lazy', decoding: 'async', draggable: false, onerror: (e) => e.target.classList.add('is-missing') })),
    more ? h('span.hl-thumb.hl-thumb--more.mono', {}, `+${more}`) : null,
  ]);
}

function foot(hk) {
  const parts = [];
  if (hk.type === 'C') {
    const done = hk.refs.filter((r) => r.file).length;
    if (hk.refs.length) parts.push(h('span.hl-card__meta.mono', {}, [icon('Image'), `${done}/${hk.refs.length}`]));
  } else if (hk.source) {
    parts.push(i18nText(`hooklab.scene.${hk.scene ?? 'other'}`, 'span', { class: 'hl-card__scene' }));
    parts.push(h('span.hl-card__meta.mono', {}, `${hk.source.ep} · ${sec(sourceLen(hk))}s`));
  }
  if (hk.used) parts.push(h('span.hl-card__used', {}, [icon('Check'), i18nText('hooklab.used')]));
  return parts.length ? h('div.hl-card__foot', {}, parts) : null;
}

export function hookCard(hk, { selected = false } = {}) {
  return h('article.hl-card', {
    tabindex: selected ? '0' : '-1',
    role: 'option',
    'aria-selected': String(selected),
    dataset: { key: hookKey(hk), type: hk.type, used: hk.used ? 'true' : 'false' },
    // Thẻ kính: bấm thì phồng lò xo nhẹ (docs/03)
    onpointerdown: (e) => pressSpring(e.currentTarget),
  }, [
    h('div.hl-card__top', {}, [badge({ tone: hk.type }), h('span.hl-card__output.mono', { title: hk.output }, hk.output), heatMeter(hk.tag)]),
    h('p.hl-card__title', { title: hookTitle(hk) }, hookTitle(hk)),
    thumbs(hk),
    foot(hk),
  ]);
}
