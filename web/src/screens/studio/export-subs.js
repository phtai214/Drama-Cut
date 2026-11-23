// F18: khối "Sub dịch" trong hộp Xuất: chip ngôn ngữ (mặc định theo job), mỗi ngôn ngữ một dòng trạng thái
// (đủ x/y tập · thiếu n tập: E7, E8), thanh tiến độ khi đang dịch nốt. Nút Xuất của hộp thoại tự đổi thành
// "Dịch n tập rồi xuất" khi còn thiếu (export-dialog.js).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from '../../components/ui/text.js';
import { langChips } from '../../components/subs/lang-chips.js';
import { LANGS } from '../../../../server/src/services/subs/langs.js';

const MAX_LABELS = 6;

// Số tập còn thiếu ở ít nhất một ngôn ngữ (một lượt dịch gộp mọi ngôn ngữ của tập đó)
export const missingEpisodes = (sub) => new Set(Object.values(sub?.missing ?? {}).flat()).size;

export function exportSubs({ onLangs }) {
  let chips = null;
  const list = h('dl.export-subs__list');
  const bar = h('span.export-subs__fill');
  const busy = h('div.export-subs__busy', { hidden: true }, [
    h('span.export-subs__track', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': t('studio.export.subsBusy') }, bar),
    h('span.export-subs__pct.mono'),
  ]);
  const el = h('section.export-subs', {}, [
    h('div.export-subs__head', {}, [i18nText('wizard.req.subLangs', 'span', { class: 'field__label' })]),
    list,
    busy,
  ]);

  function set(sub) {
    if (!chips) {
      chips = langChips({ value: sub.langs, source: sub.source, labelKey: 'wizard.req.subLangs', onChange: (v) => onLangs(v) });
      el.querySelector('.export-subs__head').append(chips);
    } else chips.setSource(sub.source);
    list.replaceChildren(...sub.langs.map((l) => {
      const gaps = sub.missing[l] ?? [];
      const ok = !gaps.length;
      const more = gaps.length > MAX_LABELS ? ` +${gaps.length - MAX_LABELS}` : '';
      return h('div.export-subs__row', { dataset: { state: ok ? 'ok' : 'missing' } }, [
        h('dt.mono', { title: t(`subs.lang.${l}`) }, LANGS[l].suffix),
        h('dd', {}, [
          icon(ok ? 'CircleCheck' : 'CircleDashed'),
          ok
            ? i18nText('studio.export.subsOk', 'span', {}, { n: sub.total })
            : i18nText('studio.export.subsMissing', 'span', {}, { n: gaps.length }),
          ok ? null : h('span.export-subs__eps.mono', {}, `${gaps.slice(0, MAX_LABELS).join(', ')}${more}`),
        ]),
      ]);
    }));
    list.hidden = !sub.langs.length;
  }

  // pct 0–1 khi đang dịch, null khi xong
  function progress(pct) {
    busy.hidden = pct == null;
    if (pct == null) return;
    const v = Math.round(pct * 100);
    bar.style.inlineSize = `${v}%`;
    busy.firstChild.setAttribute('aria-valuenow', String(v));
    busy.lastChild.textContent = `${v}%`;
  }

  return { el, set, progress };
}
