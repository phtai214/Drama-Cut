// Giao diện: theme, ngôn ngữ, chế độ hiển thị, độ trong suốt, giảm trong suốt, mật độ, giảm chuyển động.
import { segmented } from '../../components/ui/segmented.js';
import { slider } from '../../components/ui/slider.js';
import { toggle } from '../../components/ui/toggle.js';
import { PREF_OPTIONS } from '../../state/prefs.js';
import { blurForTransparency } from '../../lib/theme.js';
import { live, section, settingRow } from './parts.js';

const LANG_LABEL = { vi: 'lang.vi', ko: 'lang.ko', en: 'lang.en' };

function choiceRow(prefs, key, labelKey, optionKey, hintKey) {
  let seg;
  const row = settingRow({
    labelKey,
    hintKey,
    control: (labelId) => {
      seg = segmented({
        size: 'sm',
        value: prefs.get()[key],
        options: PREF_OPTIONS[key].map((v) => ({ value: v, labelKey: optionKey(v) })),
        onChange: (v) => prefs.set({ [key]: v }),
      });
      seg.setAttribute('aria-labelledby', labelId);
      return seg;
    },
  });
  live(prefs, row, (s) => seg.setValue(s[key]));
  return row;
}

function toggleRow(prefs, key, labelKey, hintKey) {
  const el = toggle({ labelKey, hintKey, checked: prefs.get()[key], onChange: (v) => prefs.set({ [key]: v }) });
  el.classList.add('set-row', 'set-toggle');
  live(prefs, el, (s) => el.setValue(s[key]));
  return el;
}

function transparencyRow(prefs) {
  let sl;
  const row = settingRow({
    labelKey: 'settings.appearance.transparency',
    hintKey: 'settings.appearance.transparencyHint',
    control: (labelId) => {
      sl = slider({
        labelledBy: labelId,
        value: prefs.get().transparency,
        format: (n) => `${n}%`,
        // Kéo thì áp ngay (chỉ đổi biến CSS); thả tay mới lưu
        onInput: (v) => document.documentElement.style.setProperty('--glass-blur-user', blurForTransparency(v)),
        onChange: (v) => prefs.set({ transparency: v }),
      });
      sl.classList.add('set-slider');
      return sl;
    },
  });
  // Chỉ có tác dụng ở chế độ Kính và khi không bật Giảm độ trong suốt
  live(prefs, row, ({ transparency, display, reduceTransparency }) => {
    sl.setValue(transparency);
    const off = display !== 'glass' || reduceTransparency;
    sl.input.disabled = off;
    row.classList.toggle('is-disabled', off);
  });
  return row;
}

export function appearanceSection(prefs) {
  return section('settings.appearance.title', null, [
    choiceRow(prefs, 'theme', 'theme.title', (v) => `theme.${v}`),
    choiceRow(prefs, 'lang', 'shell.language', (v) => LANG_LABEL[v]),
    choiceRow(prefs, 'display', 'display.title', (v) => `display.${v}`, 'settings.appearance.displayHint'),
    transparencyRow(prefs),
    toggleRow(prefs, 'reduceTransparency', 'settings.appearance.reduceTransparency', 'settings.appearance.reduceTransparencyHint'),
    choiceRow(prefs, 'density', 'settings.appearance.density', (v) => `settings.appearance.density_${v}`, 'settings.appearance.densityHint'),
    toggleRow(prefs, 'reduceMotion', 'settings.appearance.reduceMotion', 'settings.appearance.reduceMotionHint'),
    toggleRow(prefs, 'sidebarPet', 'settings.appearance.sidebarPet', 'settings.appearance.sidebarPetHint'),
    toggleRow(prefs, 'intro', 'settings.appearance.intro', 'settings.appearance.introHint'),
    toggleRow(prefs, 'sparkles', 'settings.appearance.sparkles', 'settings.appearance.sparklesHint'),
    toggleRow(prefs, 'notifyDone', 'settings.appearance.notifyDone', 'settings.appearance.notifyDoneHint'),
  ]);
}
