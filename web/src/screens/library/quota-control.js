// Chỉ tiêu sửa tại chỗ: số video + "video" + đã làm/chỉ tiêu, câu luật body ngay dưới.
// Dùng ở Inspector Thư viện và bước 1 Tạo output. onSet(n) chạy khi rời ô hoặc Enter với số hợp lệ.
// made: số creative đã giao (Báo cáo, F11); null = chưa có dữ liệu → "–".
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';
import { bodyRule } from './quota-model.js';

export function quotaControl(quota, onSet, { titleKey = 'library.insp.quota', made = null } = {}) {
  const rule = h('p.lib-insp__rule');
  const showRule = (n) => {
    const r = bodyRule(n);
    rule.replaceChildren(r ? i18nText(r.key, 'span', {}, r.vars) : '');
  };
  const input = h('input.field__input.mono.is-numeric.lib-quota__input', {
    type: 'number', min: 1, max: 999, value: quota ?? '', placeholder: '–',
    'aria-label': t('library.insp.quota'), dataset: { i18nAttr: 'aria-label:library.insp.quota' },
    oninput: () => showRule(Math.round(Number(input.value))),
    onkeydown: (e) => e.key === 'Enter' && input.blur(),
    onchange: () => {
      const n = Math.round(Number(input.value));
      if (n >= 1 && n <= 999) onSet(n);
      else {
        input.value = quota ?? '';
        showRule(quota);
      }
    },
  });
  showRule(quota);
  return h('section.lib-insp__section.quota-ctl', {}, [
    h('div.lib-insp__section-head', {}, [i18nText(titleKey, 'h4')]),
    h('div.lib-quota', {}, [input, i18nText('addSeries.videos', 'span', { class: 'set-unit' }), h('span.lib-quota__made.mono', {}, quota ? `${made ?? '–'}/${quota}` : '')]),
    rule,
  ]);
}
