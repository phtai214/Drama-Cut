// Phím tắt toàn cục. Bỏ qua khi đang gõ trong ô nhập để `[` `]` không chặn chữ.
const bindings = new Map();

const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// combo dạng "[", "mod+1" (mod = ⌘ trên macOS, Ctrl nơi khác)
export function comboOf(event) {
  const mod = event.metaKey || event.ctrlKey ? 'mod+' : '';
  return `${mod}${event.key.toLowerCase()}`;
}

export function onShortcut(combo, handler) {
  bindings.set(combo, handler);
  return () => bindings.delete(combo);
}

export function startShortcuts(target = window) {
  target.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.altKey) return;
    const handler = bindings.get(comboOf(event));
    if (!handler) return;
    event.preventDefault();
    handler(event);
  });
}
