// Cài đặt gen theo model Higgsfield (F16): model (ô chọn có tìm), tỉ lệ (nút có hình tỉ lệ), độ phân giải (nhãn
// 480p…4K), chất lượng, số ảnh / thời lượng. Thời lượng kéo tới đâu credit hiện tới đó (bảng giá từ server).
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { segmented } from '../../../components/ui/segmented.js';
import { slider } from '../../../components/ui/slider.js';
import { i18nText } from '../../../components/ui/text.js';
import { modelOf } from '../../../../../server/src/services/hookgen/catalog.js';
import { estimate } from '../../../../../server/src/services/hookgen/pricing-model.js';
import { modelPicker } from './model-picker.js';

const row = (key, control, extra = null) => h('div.gen-set', {}, [i18nText(key, 'span', { class: 'gen-set__label' }), h('div.gen-set__ctl', {}, [control, extra])]);

// Hình chữ nhật đúng tỉ lệ trước nhãn (9:16 dọc, 16:9 ngang, auto = ô nét đứt)
function ratioGroup(ratios, value, onChange) {
  const seg = segmented({ size: 'sm', value, options: ratios.map((r) => ({ value: r, label: r === 'auto' ? t('hookstudio.gen.ratioAuto') : r })), onChange });
  seg.classList.add('gen-ratios');
  seg.querySelectorAll('.segmented__item').forEach((b) => {
    const [w, hh] = b.dataset.value.split(':').map(Number);
    const glyph = h('i.gen-ratio__glyph', { 'aria-hidden': 'true', dataset: { auto: String(!hh) } });
    if (hh) {
      const k = 14 / Math.max(w, hh);
      Object.assign(glyph.style, { width: `${Math.max(4, w * k)}px`, height: `${Math.max(4, hh * k)}px` });
    }
    b.prepend(glyph);
  });
  return seg;
}

// price: { state: 'loading' | 'ready' | 'error' | 'off', points } → chữ credit cho thời lượng / số ảnh hiện tại
export function creditText(price, gen) {
  if (!price || price.state === 'off') return '';
  if (price.state === 'loading') return t('hookstudio.gen.pricing');
  if (price.state === 'error') return t('hookstudio.gen.priceError');
  const v = estimate(price.points, { duration: gen.duration, count: gen.count });
  if (v == null) return '';
  const exact = price.points.some((p) => p.duration == null || p.duration === gen.duration);
  return t(exact ? 'hookstudio.gen.cost' : 'hookstudio.gen.costApprox', { n: v });
}

export function genSettings({ kind, gen, price: firstPrice, onChange, onLive }) {
  let price = firstPrice;
  const model = modelOf(gen.model);
  // Giá trị hiện tại (thời lượng / số ảnh đổi không dựng lại khung, nên giữ bản mới nhất ở đây)
  let cur = gen;
  const set = (patch) => onChange({ ...cur, ...patch });
  const credit = h('span.gen-credit.mono', { 'aria-live': 'polite' }, creditText(price, gen));
  const rows = [row('hookstudio.gen.model', modelPicker({ kind, value: gen.model, onChange: (id) => onChange({ model: id }) }))];
  if (model.ratios.length) rows.push(row('hookstudio.gen.ratio', ratioGroup(model.ratios, gen.ratio, (v) => set({ ratio: v }))));
  else rows.push(row('hookstudio.gen.ratio', i18nText('hookstudio.gen.ratioFromImage', 'span', { class: 'gen-set__note' })));
  if (model.res) rows.push(row('hookstudio.gen.res', segmented({ size: 'sm', value: gen.res, options: model.res.options.map((o) => ({ value: o.value, label: o.label })), onChange: (v) => set({ res: v }) })));
  if (model.quality) rows.push(row('hookstudio.gen.quality', segmented({ size: 'sm', value: gen.quality, options: model.quality.options.map((o) => ({ value: o.value, labelKey: `hookstudio.q.${o.value}` })), onChange: (v) => set({ quality: v }) })));
  if (kind === 'image') {
    rows.push(row('hookstudio.gen.count', segmented({ size: 'sm', value: String(gen.count), options: ['1', '2', '3', '4'].map((n) => ({ value: n, label: n })), onChange: (v) => set({ count: Number(v) }) }), credit));
  } else if (model.durations?.options) {
    rows.push(row('hookstudio.gen.duration', segmented({ size: 'sm', value: String(gen.duration), options: model.durations.options.map((d) => ({ value: String(d), label: `${d}s` })), onChange: (v) => set({ duration: Number(v) }) }), credit));
  } else if (model.durations) {
    // Kéo: credit đổi ngay (bảng giá), thả tay mới lưu
    const s = slider({
      labelKey: 'hookstudio.gen.duration', min: model.durations.min, max: model.durations.max, step: 1, value: gen.duration,
      format: (v) => `${v}s`,
      onInput: (v) => { credit.textContent = creditText(price, { ...cur, duration: v }); onLive?.({ ...cur, duration: v }); },
      onChange: (v) => set({ duration: v }),
    });
    rows.push(h('div.gen-set.is-slider', {}, [s, h('div.gen-set__credit', {}, credit)]));
  } else {
    rows.push(row('hookstudio.gen.duration', i18nText('hookstudio.gen.durationAuto', 'span', { class: 'gen-set__note' }), credit));
  }
  const el = h('div.gen-sets', {}, rows);
  el.setPrice = (p, g = cur) => { price = p; cur = g; credit.textContent = creditText(p, g); };
  return el;
}
