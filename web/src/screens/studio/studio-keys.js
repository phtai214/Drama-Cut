// Phím tắt của Studio (chỉ khi màn đang mở): Space phát/dừng, J/K/L, ↑/↓ điểm cắt, ←/→ từng frame, ⌘+/⌘− zoom,
// Home/End về đầu / tới cuối timeline (F15).
// So sánh B1 | B2: lệnh áp cho cả hai bàn xem để hai body chạy song song.
// Sửa (F09, edit có khi không so sánh): B cắt tại playhead, Delete/⌫ xóa đoạn, ⌘Z / ⇧⌘Z undo/redo.
// ⌘K là Command palette ở mọi màn (F12, Trace chốt 05/11/2026), nên cắt chỉ còn B.
import { defineShortcut } from '../../lib/shortcuts.js';
const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// Chỉ để hiện trong bảng `?`: phím do onKey bên dưới xử lý tại chỗ
const LISTED = [
  ['play', ['Space']], ['jkl', ['J', 'K', 'L']], ['cut', ['↑', '↓']], ['frame', ['←', '→']], ['edges', ['Home', 'End']], ['zoom', ['⌘', '+', '−']],
  ['split', ['B']], ['remove', ['⌫']], ['undo', ['⌘', 'Z']], ['redo', ['⇧', '⌘', 'Z']],
  ['toolSelect', ['V']], ['toolBlade', ['C']], ['snap', ['S']], ['marker', ['M']], ['alt', ['⌥']],
];
LISTED.forEach(([id, keys]) => defineShortcut({ id: `studio-${id}`, combo: `studio:${id}`, keys, group: 'studio', labelKey: `shortcuts.studio.${id}` }));

// tools() (F13): công cụ timeline (V chọn, C dao, S bám shot, M marker); null khi so sánh
export function bindStudioKeys(el, { decks, toggle, edit, tools = () => null }) {
  // Phím sửa; true = đã xử lý
  function onEditKey(e, mod, ed) {
    let run = null;
    if (mod && e.code === 'KeyZ') run = e.shiftKey ? ed.redo : ed.undo;
    else if (e.shiftKey) return false;
    else if (e.code === 'KeyB' && !mod) run = ed.cut;
    else if ((e.code === 'Delete' || e.code === 'Backspace') && !mod) run = ed.remove;
    run?.();
    return Boolean(run);
  }

  function onKey(e) {
    if (!el.isConnected) return removeEventListener('keydown', onKey);
    if (isTyping(e.target) || e.altKey || document.querySelector('dialog[open]')) return;
    const all = decks();
    if (!all.length) return;
    const mod = e.metaKey || e.ctrlKey;
    const ed = edit();
    if (ed && !e.target.closest?.('tr') && onEditKey(e, mod, ed)) return e.preventDefault();
    const tk = !mod && !e.shiftKey ? tools() : null;
    const toolRun = tk && { KeyV: () => tk.setTool('select'), KeyC: () => ed && tk.setTool('blade'), KeyS: tk.toggleSnap, KeyM: tk.addMarker }[e.code];
    if (toolRun) {
      toolRun();
      return e.preventDefault();
    }
    // Mũi tên trong danh sách timeline là đổi hàng, không phải nhảy điểm cắt
    const inList = Boolean(e.target.closest?.('tr'));
    let handled = true;
    if (mod && (e.code === 'Equal' || e.code === 'NumpadAdd')) all.forEach((d) => d.timeline.zoomBy(1.5));
    else if (mod && (e.code === 'Minus' || e.code === 'NumpadSubtract')) all.forEach((d) => d.timeline.zoomBy(1 / 1.5));
    else if (mod || e.shiftKey) handled = false;
    // Space trên nút đang focus là bấm nút đó, không phát video
    else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) toggle();
    else if (['KeyJ', 'KeyK', 'KeyL'].includes(e.code)) all.forEach((d) => d.player.jkl(e.code.slice(3).toLowerCase()));
    else if (inList && e.code.startsWith('Arrow')) handled = false;
    // Điểm cắt theo bàn xem đầu; so sánh B1 | B2 thì bàn kia tự tua theo cùng giây
    else if (e.code === 'ArrowUp') all[0].cut(-1);
    else if (e.code === 'ArrowDown') all[0].cut(1);
    else if (e.code === 'ArrowLeft') all.forEach((d) => d.player.stepFrame(-1));
    else if (e.code === 'ArrowRight') all.forEach((d) => d.player.stepFrame(1));
    else if (e.code === 'Home' || e.code === 'End') all.forEach((d) => d.player.seekEdge(e.code === 'Home' ? -1 : 1));
    else handled = false;
    if (handled) e.preventDefault();
  }
  addEventListener('keydown', onKey);
}
