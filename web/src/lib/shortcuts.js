// Phím tắt toàn cục. Bỏ qua khi đang gõ trong ô nhập để `[` `]` không chặn chữ.
const bindings = new Map();

const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// Khớp theo phím vật lý (event.code), không theo ký tự gõ ra (event.key): bộ gõ Telex biến `[` thành "ư",
// bộ gõ Hàn biến số/chữ thành Jamo, khi đó event.key sai và user phải bấm hai lần.
const CODE_NAMES = { BracketLeft: '[', BracketRight: ']', Slash: '/' };

const keyName = (code) => {
  if (code in CODE_NAMES) return CODE_NAMES[code];
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  return code.toLowerCase();
};

// combo dạng "[", "mod+1" (mod = ⌘ trên macOS, Ctrl nơi khác)
export function comboOf(event) {
  const mod = event.metaKey || event.ctrlKey ? 'mod+' : '';
  return `${mod}${keyName(event.code)}`;
}

export function onShortcut(combo, handler) {
  bindings.set(combo, handler);
  return () => bindings.delete(combo);
}

export function startShortcuts(target = window) {
  target.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.altKey || event.shiftKey) return;
    const handler = bindings.get(comboOf(event));
    if (!handler) return;
    event.preventDefault();
    handler(event);
  });
}
