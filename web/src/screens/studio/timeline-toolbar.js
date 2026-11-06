// Thanh công cụ dựng trên timeline (F13, mẫu Toolbar shadcn): Chọn (V) / Dao cắt (C), Bám shot (S),
// thêm marker (M), ô nhảy tới timecode. Trạng thái công cụ dùng chung cho cả màn (nhớ khi đổi timeline).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { button } from '../../components/ui/button.js';
import { recTc } from './studio-model.js';
import { parseTimecode } from './tools-model.js';

const state = { tool: 'select', snap: true };

export const studioTool = () => state.tool;
export const snapOff = () => !state.snap;

// onJump(giây), onMarker(), position(), fps(), len()
export function timelineToolbar({ onJump, onMarker, position, fps, len }) {
  const toolBtn = (id, iconName, key) => {
    const b = h('button.tl-tool', { type: 'button', role: 'radio', dataset: { tool: id, tip: t(key), i18nAttr: `data-tip:${key};aria-label:${key}` }, 'aria-label': t(key), onclick: () => setTool(id) }, icon(iconName));
    return b;
  };
  const tools = [toolBtn('select', 'MousePointer2', 'studio.tool.select'), toolBtn('blade', 'Scissors', 'studio.tool.blade')];
  const group = h('div.tl-tools', { role: 'radiogroup', 'aria-label': t('studio.tool.group'), dataset: { i18nAttr: 'aria-label:studio.tool.group' } }, tools);
  const snap = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Magnet', tooltipKey: 'studio.tool.snap', class: 'tl-snap', onClick: () => setSnap(!state.snap) });
  const mark = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'BookmarkPlus', tooltipKey: 'studio.tool.marker', onClick: () => onMarker() });
  const jump = h('input.tl-jump.mono', {
    type: 'text', inputmode: 'numeric', spellcheck: 'false', autocomplete: 'off',
    'aria-label': t('studio.tool.jump'), placeholder: '00:00:00:00', dataset: { i18nAttr: 'aria-label:studio.tool.jump' },
    onfocus: (e) => { e.target.value = recTc(position(), fps()); e.target.select(); },
    onkeydown: (e) => {
      if (e.key === 'Escape') return e.target.blur();
      if (e.key !== 'Enter') return;
      const sec = parseTimecode(e.target.value, fps());
      const ok = sec != null && sec <= len() + 1e-6;
      e.target.toggleAttribute('aria-invalid', !ok);
      if (!ok) return;
      onJump(sec);
      e.target.blur();
    },
    onblur: (e) => { e.target.value = ''; e.target.removeAttribute('aria-invalid'); },
  });

  function sync() {
    tools.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tool === state.tool)));
    snap.setAttribute('aria-pressed', String(state.snap));
    document.querySelectorAll('.tl__stage').forEach((s) => { s.dataset.tool = state.tool; });
  }
  function setTool(id) {
    state.tool = id;
    sync();
  }
  function setSnap(on) {
    state.snap = on;
    sync();
  }
  sync();

  const el = h('div.tl-toolbar', { role: 'toolbar', 'aria-label': t('studio.tool.bar'), dataset: { i18nAttr: 'aria-label:studio.tool.bar' } }, [
    group, h('span.tl-sep', { 'aria-hidden': 'true' }), snap, mark, h('span.tl-sep', { 'aria-hidden': 'true' }), jump,
  ]);
  return { el, setTool, toggleSnap: () => setSnap(!state.snap) };
}
