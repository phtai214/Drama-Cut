// Phần dùng chung của hook (F10, F16): tiêu đề hiển thị, độ nóng 3 vạch (chỉ C), hàng hook trong danh sách bên
// trái (ảnh thu nhỏ, loại A/B/C, tên creative mono, chip trạng thái, chấm sáng khi đang gen).
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { cardThumbs, frameUrl, heat, hookKey, tagKey } from './hook-model.js';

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

export function statusChip(status = 'idea') {
  return h('span.hl-status', { dataset: { status } }, [h('i', { 'aria-hidden': 'true' }), i18nText(`hooklab.col.${status}`, 'span')]);
}

function thumb(hk) {
  const first = cardThumbs(hk).thumbs[0];
  return h('span.hl-row__thumb', { 'aria-hidden': 'true', dataset: { type: hk.type } }, first
    ? h('img', { src: frameUrl(hk.jobId, first.ep, first.t), alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.classList.add('is-missing') })
    : icon(hk.type === 'C' ? 'Sparkles' : 'Film'));
}

// Dải ngang: tên creative bỏ mã phim ở đầu ("BID_V8_E7-9" → "V8_E7-9"), tên đầy đủ ở tooltip của thẻ
const shortName = (output) => String(output ?? '').replace(/^[^_]+_/, '');

// live: hook đang có lượt gen chạy (chấm sáng cạnh tên)
export function hookRow(hk, { selected = false, live = false, onSelect }) {
  return h('button.hl-row', {
    type: 'button',
    role: 'option',
    tabindex: selected ? '0' : '-1',
    'aria-selected': String(selected),
    // Danh sách thu gọn (vùng hẹp) chỉ còn ảnh: tên đầy đủ ở tooltip gốc, đọc màn hình đọc nhãn
    title: `${hookTitle(hk)} · ${hk.output}`,
    'aria-label': `${hookTitle(hk)} · ${hk.output} · ${t(`hooklab.col.${hk.status ?? 'idea'}`)}`,
    dataset: { key: hookKey(hk), type: hk.type },
    onclick: () => onSelect(hookKey(hk)),
  }, [
    thumb(hk),
    h('span.hl-row__main', {}, [
      h('span.hl-row__title', { title: hookTitle(hk) }, hookTitle(hk)),
      h('span.hl-row__sub', {}, [badge({ tone: hk.type }), h('span.mono.hl-row__output', { title: hk.output }, hk.output), h('span.mono.hl-row__short', {}, shortName(hk.output)), live ? h('span.hl-row__live', { role: 'img', 'aria-label': t('hookstudio.live'), dataset: { tip: t('hookstudio.live'), i18nAttr: 'data-tip:hookstudio.live;aria-label:hookstudio.live' } }) : null]),
    ]),
    statusChip(hk.status),
  ]);
}
