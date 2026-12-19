// Bước 3 · Yêu cầu: chế độ (đầy đủ / chỉ xuất hook), số video + donut A:B:C, bảng body (độ dài từng body,
// A/B/C mỗi body), hook AI, Time, định dạng xuất, sub (xem trước wrap thật), mức gợi cảm, ghi chú.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { donut } from '../../components/ui/donut.js';
import { stepper } from '../../components/ui/stepper.js';
import { segmented } from '../../components/ui/segmented.js';
import { slider } from '../../components/ui/slider.js';
import { toggle } from '../../components/ui/toggle.js';
import { i18nText } from '../../components/ui/text.js';
import { bodyTable, typeSwatch } from './body-table.js';
import { subPreview } from './sub-preview.js';
import { claudeTasksPanel } from '../../components/claude/claude-tasks-panel.js';
import { langChips } from '../../components/subs/lang-chips.js';
import { DEFAULT_SUBS_CLAUDE } from '../../../../server/src/services/subs/langs.js';
import { isBurned, subTargets, TYPES, withCount, withMode, withRatio } from './wizard-model.js';
import { INTENSITY, LIMITS } from '../../../../server/src/services/jobs/request.js';
import { FORMATS } from '../../../../server/src/services/builder/formats.js';

const TIMELINE = ['xml', 'edl'];

const block = (titleKey, children, hintKey) => h('section.req-block', {}, [
  h('div.req-block__head', {}, [i18nText(titleKey, 'h2', { class: 'req-block__title' }), hintKey ? i18nText(hintKey, 'p', { class: 'req-block__hint' }) : null]),
  h('div.req-block__body', {}, children),
]);


function formatChips(series, draft, update) {
  const chips = FORMATS.filter((f) => f !== 'srt' || !isBurned(series)).map((f) => h('button.set-chip', {
    type: 'button', dataset: { f },
    onclick: () => {
      const on = !draft.formats.includes(f);
      update({ formats: FORMATS.filter((x) => (x === f ? on : draft.formats.includes(x))) });
      sync();
    },
  }, [h('span.set-chip__check', { 'aria-hidden': 'true' }), i18nText(`settings.output.${f}`)]));
  function sync() {
    for (const c of chips) {
      const f = c.dataset.f;
      c.setAttribute('aria-pressed', String(draft.formats.includes(f)));
      // Luôn giữ ít nhất một timeline (XML hoặc EDL)
      c.disabled = TIMELINE.includes(f) && draft.formats.includes(f) && draft.formats.filter((x) => TIMELINE.includes(x)).length === 1;
    }
  }
  sync();
  return h('div.set-chips', { role: 'group', 'aria-label': t('wizard.req.formats') }, chips);
}

export function stepRequest(series, draft, update) {
  const el = h('div.step-request');

  function render() {
    const hooks = draft.mode === 'hooks';
    const legend = h('ul.req-legend', {}, TYPES.filter((ty) => !hooks || ty !== 'C').map((ty) => h('li', {}, [
      typeSwatch(ty, draft.ratio[ty]), i18nText(`wizard.req.type${ty}`, 'span', { class: 'req-legend__text' }),
    ])));
    const ring = donut({
      ratio: draft.ratio, labelKey: 'wizard.req.ratio',
      onInput: (r) => {
        legend.querySelectorAll('.type-count .mono').forEach((n, i) => { n.textContent = String(r[TYPES.filter((ty) => !hooks || ty !== 'C')[i]]); });
      },
      onChange: (r) => {
        // Chế độ hook không có C: kéo mốc B|C chỉ đổi qua lại A/B
        update(withRatio(draft, hooks ? { A: r.A, B: r.B + r.C, C: 0 } : r));
        render();
      },
    });

    const mode = segmented({
      labelKey: 'wizard.req.mode', value: draft.mode,
      options: [{ value: 'full', labelKey: 'wizard.req.modeFull' }, { value: 'hooks', labelKey: 'wizard.req.modeHooks' }],
      onChange: (v) => {
        update(withMode(draft, v));
        render();
      },
    });
    const count = stepper({
      labelKey: hooks ? 'wizard.req.hookCount' : 'wizard.req.count', value: draft.count, ...LIMITS.count,
      onChange: (n) => {
        update(withCount(draft, n));
        render();
      },
    });

    // F18: hàng Dịch sub chỉ hiện khi đã chọn ngôn ngữ sub (nháp cũ không có subLangs = không dịch)
    // Trace 22/11/2026: ngôn ngữ của SRT gốc (quét phim nhận, thường EN) luôn có, không tính là ngôn ngữ dịch
    const source = series.srtLang ?? null;
    const subLangs = subTargets(series, draft);
    const claudePanel = claudeTasksPanel({
      value: draft.claude, request: draft, onChange: (claude) => update({ claude }),
      subs: { value: draft.subsClaude ?? DEFAULT_SUBS_CLAUDE, visible: subLangs.length > 0, onChange: (subsClaude) => update({ subsClaude }) },
    });
    const langs = langChips({
      value: subLangs, source, labelKey: 'wizard.req.subLangs',
      onChange: (v) => {
        update({ subLangs: v, subsClaude: draft.subsClaude ?? DEFAULT_SUBS_CLAUDE });
        claudePanel.setSubsVisible(v.length > 0);
      },
    });
    const parts = [
      h('div.req-mode', {}, [mode, i18nText(hooks ? 'wizard.req.modeHooksHint' : 'wizard.req.modeFullHint', 'p', { class: 'req-block__hint' })]),
      block('wizard.req.videos', [h('div.req-ratio', {}, [count, ring, legend])], hooks ? 'wizard.req.ratioHooksHint' : 'wizard.req.ratioHint'),
      // F15: ngay sau số video / tỉ lệ vì hàng nào hiện phụ thuộc vào chế độ + A:B:C vừa chọn
      block('wizard.req.claude', [claudePanel], 'wizard.req.claudeHint'),
    ];
    if (!hooks) {
      parts.push(block('wizard.req.bodies', [bodyTable(series, draft, (next, rebuild) => { update({ bodies: next.bodies, ratio: next.ratio, count: next.count }); if (rebuild) render(); })], 'wizard.req.bodiesHint'));
      const hookBits = [toggle({ labelKey: 'wizard.req.timer', hintKey: 'wizard.req.timerHint', checked: draft.timer, onChange: (v) => update({ timer: v }) })];
      if (draft.ratio.C > 0) {
        hookBits.unshift(slider({
          labelKey: 'wizard.req.aiHookLen', ...LIMITS.aiHookLen, value: draft.aiHookLen, format: (v) => t('wizard.req.seconds', { n: v }),
          onChange: (v) => update({ aiHookLen: v }),
        }));
        hookBits.push(segmented({
          labelKey: 'wizard.req.intensity', value: draft.intensityMax,
          options: INTENSITY.map((v) => ({ value: v, labelKey: `wizard.req.intensity_${v.replace(' ', '_')}` })),
          onChange: (v) => update({ intensityMax: v }),
        }));
      }
      parts.push(block('wizard.req.hooks', [h('div.req-grid', {}, hookBits)]));
    }
    // F20: phim sub cứng không dựng sub mới → không có khối chia dòng sub
    if (!isBurned(series)) parts.push(block('wizard.req.sub', [subPreview(draft, (sub) => update({ sub }))], 'wizard.req.subHint'));
    parts.push(
      block('wizard.req.output', [
        h('div.req-field', {}, [i18nText('wizard.req.formats', 'span', { class: 'field__label' }), formatChips(series, draft, update)]),
        // F20: sub cứng đã in trong hình → không có hàng sub dịch (bản dịch sẽ đè lên sub cứng)
        isBurned(series)
          ? i18nText('wizard.req.burnedHint', 'p', { class: 'req-block__hint' })
          : h('div.req-field', {}, [i18nText('wizard.req.subLangs', 'span', { class: 'field__label' }), langs, i18nText('wizard.req.subLangsHint', 'p', { class: 'req-block__hint' })]),
      ], 'wizard.req.formatsHint'),
      block('wizard.req.notes', [h('textarea.req-notes', {
        rows: 3, maxlength: LIMITS.notes, 'aria-label': t('wizard.req.notes'), placeholder: t('wizard.req.notesPlaceholder'),
        dataset: { i18nAttr: 'aria-label:wizard.req.notes;placeholder:wizard.req.notesPlaceholder' },
        oninput: (e) => update({ notes: e.target.value }),
      }, draft.notes)], 'wizard.req.notesHint'),
    );
    el.replaceChildren(...parts);
  }

  render();
  return el;
}

