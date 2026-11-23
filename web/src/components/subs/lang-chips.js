// F18: nhóm nút bật/tắt chọn ngôn ngữ sub dịch (EN · JP · KR · CN), cùng kiểu chip định dạng xuất (ToggleGroup nhiều
// lựa chọn). Nhãn là đúng đuôi file sẽ ra (`_KR.srt`) để editor biết chọn gì ra file gì; tên đầy đủ trong tooltip.
// source (Trace 22/11/2026): ngôn ngữ của SRT gốc phim (thường EN) — chip khóa, ghi "Gốc", luôn có (<tên>.srt), không
// dịch; các ngôn ngữ khác mặc định tắt (= chỉ xuất sub gốc), bật cái nào mới dịch cái đó.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../ui/text.js';
import { LANG_CODES, LANGS, sortLangs } from '../../../../server/src/services/subs/langs.js';

export function langChips({ value = [], source = null, labelKey, onChange }) {
  let src = source;
  let cur = sortLangs(value).filter((l) => l !== src);
  const tag = i18nText('subs.source', 'span', { class: 'set-chip__tag' });
  const chips = LANG_CODES.map((l) => h('button.set-chip', {
    type: 'button',
    dataset: { lang: l },
    onclick: () => {
      if (l === src) return;
      cur = sortLangs(cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]);
      sync();
      onChange?.(cur);
    },
  }, [h('span.set-chip__check', { 'aria-hidden': 'true' }), h('span.mono', {}, LANGS[l].suffix)]));

  function sync() {
    for (const c of chips) {
      const l = c.dataset.lang;
      const isSrc = l === src;
      c.setAttribute('aria-pressed', String(isSrc || cur.includes(l)));
      c.disabled = isSrc;
      c.classList.toggle('is-source', isSrc);
      // Tooltip: tên ngôn ngữ; chip gốc nói rõ là sub có sẵn của phim
      const tipKey = isSrc ? 'subs.sourceHint' : `subs.lang.${l}`;
      c.dataset.tip = t(tipKey, { lang: t(`subs.lang.${l}`) });
      // Đổi ngôn ngữ giao diện: tooltip chip thường dịch lại tại chỗ (chip gốc có biến nên dựng lại theo màn)
      if (isSrc) delete c.dataset.i18nAttr;
      else c.dataset.i18nAttr = `data-tip:subs.lang.${l}`;
      if (isSrc) c.append(tag);
    }
    if (!src) tag.remove();
  }
  sync();
  const el = h('div.set-chips', { role: 'group', 'aria-label': t(labelKey), dataset: { i18nAttr: `aria-label:${labelKey}` } }, chips);
  el.setValue = (v) => {
    cur = sortLangs(v).filter((l) => l !== src);
    sync();
  };
  el.setSource = (s) => {
    src = s;
    cur = cur.filter((l) => l !== src);
    sync();
  };
  return el;
}
