// F15: chọn model + effort Claude cho từng việc của job (chọn hook A/B · dựng body · brief hook AI).
// Dùng ở Tạo output › Yêu cầu (theo job) và Cài đặt › Công cụ (mặc định). Hàng nào không chạy với yêu cầu hiện tại
// (chỉ xuất hook, C = 0…) thì ẩn. Dòng cuối nói trước sẽ chạy mấy lượt: cùng cấu hình thì gộp 1 lượt, rẻ nhất.
// F18: subs = { value, visible, onChange } thêm hàng "Dịch sub" cùng kiểu (lượt riêng sau plan, chỉ hiện khi có chọn
// ngôn ngữ sub); bộ đặt sẵn chỉ áp cho 3 việc của plan.
import { h, nextId } from '../../lib/dom.js';
import { segmented } from '../ui/segmented.js';
import { menuSelect } from '../ui/menu-select.js';
import { claudeMark } from '../ui/claude-mark.js';
import { i18nText } from '../ui/text.js';
import { effortSlider } from './effort-slider.js';
import { activeTasks, costLevel, MODELS, passesFor, PRESETS, presetOf, TASKS } from '../../../../server/src/services/jobs/claude-tasks.js';

const MODEL_OPTIONS = MODELS.map((m) => ({ value: m, labelKey: `claude.model.${m}`, hintKey: `claude.modelHint.${m}`, media: () => claudeMark({ size: 'sm' }) }));

// 5 vạch: số vạch sáng = mức tốn tương đối (kèm chữ cho đọc màn hình, không chỉ dựa vào màu)
function costMeter(level) {
  return h('span.ctp-cost', { dataset: { level: String(level) } }, [
    h('span.ctp-cost__bars', { 'aria-hidden': 'true' }, Array.from({ length: 5 }, (_, i) => h('i', { dataset: { on: String(i < level) } }))),
    i18nText(`claude.cost.l${level}`, 'span', { class: 'ctp-cost__text' }),
  ]);
}

function taskRow(task, cfg, onPick) {
  const titleId = nextId('ctp');
  const cost = h('span.ctp-row__cost');
  const paintCost = () => cost.replaceChildren(costMeter(costLevel(cfg)));
  const model = menuSelect({
    variant: 'field', ariaKey: `claude.task.${task}`, options: MODEL_OPTIONS, value: cfg.model, align: 'start',
    onChange: (m) => { cfg.model = m; paintCost(); onPick(); },
  });
  const effort = effortSlider({ value: cfg.effort, labelledBy: titleId, onChange: (e) => { cfg.effort = e; paintCost(); onPick(); } });
  paintCost();
  const el = h('div.ctp-row', { dataset: { task } }, [
    h('div.ctp-row__head', {}, [i18nText(`claude.task.${task}`, 'h3', { class: 'ctp-row__title', id: titleId }), i18nText(`claude.taskHint.${task}`, 'p', { class: 'ctp-row__hint' })]),
    h('div.ctp-row__model', {}, model),
    h('div.ctp-row__effort', {}, effort),
    cost,
  ]);
  el.setValue = (c) => { cfg.model = c.model; cfg.effort = c.effort; model.setValue(c.model); effort.setValue(c.effort); paintCost(); };
  return el;
}

// value: { hooks, body, ai } (được sao chép, không sửa object của caller); request: job.request hoặc null (Cài đặt)
export function claudeTasksPanel({ value, request = null, onChange, subs = null }) {
  const tasks = structuredClone(value);
  const passesNote = h('p.ctp-foot', { role: 'status' });

  const emit = () => {
    syncPreset();
    syncPasses();
    onChange?.(structuredClone(tasks));
  };
  const rows = Object.fromEntries(TASKS.map((tk) => [tk, taskRow(tk, tasks[tk], emit)]));
  const subsCfg = subs ? { ...subs.value } : null;
  const subsRow = subs ? taskRow('subs', subsCfg, () => {
    syncPasses();
    subs.onChange?.({ ...subsCfg });
  }) : null;
  let subsOn = Boolean(subs?.visible);

  const preset = segmented({
    size: 'sm', labelKey: 'claude.preset', value: presetOf(tasks) ?? '',
    options: Object.keys(PRESETS).map((k) => ({ value: k, labelKey: `claude.presets.${k}` })),
    onChange: (k) => {
      for (const tk of TASKS) rows[tk].setValue(PRESETS[k][tk]);
      emit();
    },
  });
  const custom = i18nText('claude.presets.custom', 'span', { class: 'ctp-custom' });

  function syncPreset() {
    const k = presetOf(tasks);
    preset.setValue(k ?? '');
    custom.hidden = Boolean(k);
  }

  function syncPasses() {
    const passes = request ? passesFor(request, tasks) : passesFor({ mode: 'full', ratio: { A: 1, B: 1, C: 1 } }, tasks);
    if (subsRow && subsOn) passes.push({ tasks: ['subs'], model: subsCfg.model, effort: subsCfg.effort });
    passesNote.replaceChildren(
      i18nText(passes.length === 1 ? 'claude.passes.one' : 'claude.passes.many', 'span', {}, { n: passes.length }),
      ...passes.map((p) => h('span.ctp-pass', {}, [
        claudeMark({ size: 'xs' }),
        ...p.tasks.flatMap((tk, i) => [i ? h('span', {}, ' + ') : null, i18nText(`claude.taskShort.${tk}`, 'span')]).filter(Boolean),
        h('span.ctp-pass__cfg', {}, [i18nText(`claude.model.${p.model}`, 'span'), h('span', {}, ' · '), i18nText(`claude.effort.${p.effort}`, 'span')]),
      ])),
    );
  }

  const visible = request ? activeTasks(request) : TASKS;
  for (const tk of TASKS) rows[tk].hidden = !visible.includes(tk);
  if (subsRow) subsRow.hidden = !subsOn;
  syncPreset();
  syncPasses();

  const el = h('div.ctp', {}, [
    h('div.ctp-head', {}, [preset, custom]),
    h('div.ctp-rows', {}, [...TASKS.map((tk) => rows[tk]), subsRow]),
    passesNote,
  ]);
  // Bật/tắt hàng Dịch sub khi đổi ngôn ngữ sub mà không dựng lại cả khối
  el.setSubsVisible = (on) => {
    subsOn = Boolean(on);
    if (subsRow) subsRow.hidden = !subsOn;
    syncPasses();
  };
  return el;
}
