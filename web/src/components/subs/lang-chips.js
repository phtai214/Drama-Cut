// F18: nhóm nút bật/tắt chọn ngôn ngữ sub dịch (EN · JP · KR · CN), cùng kiểu chip định dạng xuất (ToggleGroup nhiều
// lựa chọn). Nhãn là đúng đuôi file sẽ ra (`_KR.srt`) để editor biết chọn gì ra file gì; tên đầy đủ trong tooltip.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { LANG_CODES, LANGS, sortLangs } from '../../../../server/src/services/subs/langs.js';

export function langChips({ value = [], labelKey, onChange }) {
  let cur = sortLangs(value);
  const chips = LANG_CODES.map((l) => h('button.set-chip', {
    type: 'button',
    dataset: { lang: l, tip: t(`subs.lang.${l}`), i18nAttr: `data-tip:subs.lang.${l}` },
    onclick: () => {
      cur = sortLangs(cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]);
      sync();
      onChange?.(cur);
    },
  }, [h('span.set-chip__check', { 'aria-hidden': 'true' }), h('span.mono', {}, LANGS[l].suffix)]));
  function sync() {
    for (const c of chips) c.setAttribute('aria-pressed', String(cur.includes(c.dataset.lang)));
  }
  sync();
  const el = h('div.set-chips', { role: 'group', 'aria-label': t(labelKey), dataset: { i18nAttr: `aria-label:${labelKey}` } }, chips);
  el.setValue = (v) => {
    cur = sortLangs(v);
    sync();
  };
  return el;
}
