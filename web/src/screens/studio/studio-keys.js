// Phím tắt của Studio (chỉ khi màn đang mở): Space phát/dừng, J/K/L, ↑/↓ điểm cắt, ←/→ từng frame, ⌘+/⌘− zoom.
// So sánh B1 | B2: lệnh áp cho cả hai bàn xem để hai body chạy song song.
const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function bindStudioKeys(el, { decks, toggle }) {
  function onKey(e) {
    if (!el.isConnected) return removeEventListener('keydown', onKey);
    if (isTyping(e.target) || e.altKey) return;
    const all = decks();
    if (!all.length) return;
    const mod = e.metaKey || e.ctrlKey;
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
    else handled = false;
    if (handled) e.preventDefault();
  }
  addEventListener('keydown', onKey);
}
