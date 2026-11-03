// Sub ở bước 3: ký tự/dòng + 1 hay 2 dòng, xem trước ngay bằng đúng hàm wrap của builder (F03)
// trên một câu thoại thật của Gold Digger, mỗi dòng ghi số ký tự để thấy giới hạn.
import { h } from '../../lib/dom.js';
import { stepper } from '../../components/ui/stepper.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';
import { textLen, wrapCue } from '../../../../server/src/services/builder/srt.js';
import { LIMITS } from '../../../../server/src/services/jobs/request.js';

// Gold Digger E3 @2:02 (fixtures/gd/srt/3.srt, cue 36 + 37 ghép lại): đủ dài để thấy tách dòng và tách cue
export const SAMPLE = 'If you want to approach men on the cruise to make a fortune, you need an outfit like this.';

export function wrapLines(sub) {
  return wrapCue(0, 1, SAMPLE, { max_chars: sub.maxChars, single_line: sub.singleLine }).map(([, , text]) => text.split('\n'));
}

export function subPreview(draft, onChange) {
  const box = h('div.sub-preview', { 'aria-live': 'polite' });
  function paint() {
    box.style.setProperty('--chars', draft.sub.maxChars);
    box.replaceChildren(...wrapLines(draft.sub).map((lines, i) => h('div.sub-preview__cue', {}, [
      h('span.sub-preview__n.mono', {}, String(i + 1)),
      h('div.sub-preview__lines', {}, lines.map((l) => h('p.sub-preview__line', {}, [h('span', {}, l), h('span.sub-preview__len.mono', {}, String(textLen(l)))]))),
    ])));
  }
  const set = (patch) => {
    onChange({ ...draft.sub, ...patch });
    paint();
  };
  paint();
  return h('div.sub-row', {}, [
    h('div.sub-row__controls', {}, [
      stepper({ labelKey: 'wizard.req.maxChars', value: draft.sub.maxChars, ...LIMITS.maxChars, onChange: (n) => set({ maxChars: n }) }),
      segmented({
        labelKey: 'wizard.req.lines', value: draft.sub.singleLine ? 'one' : 'two',
        options: [{ value: 'two', labelKey: 'wizard.req.linesTwo' }, { value: 'one', labelKey: 'wizard.req.linesOne' }],
        onChange: (v) => set({ singleLine: v === 'one' }),
      }),
    ]),
    h('div.sub-row__preview', {}, [i18nText('wizard.req.preview', 'span', { class: 'field__label' }), box]),
  ]);
}
