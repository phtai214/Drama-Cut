// Sổ phím tắt toàn app. Một nguồn cho cả phím thật lẫn bảng `?` (shortcut-sheet.js), nên bảng không ghi sai.
// Bỏ qua khi đang gõ trong ô nhập để `[` `]` không chặn chữ.
const bindings = new Map();
// Mục chỉ để hiện trong bảng (phím do màn tự xử lý tại chỗ, vd. Studio)
const listed = new Map();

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

// combo dạng "[", "mod+1", "shift+/" (= "?"). mod = ⌘ trên macOS, Ctrl nơi khác
export function comboOf(event) {
  const mod = event.metaKey || event.ctrlKey ? 'mod+' : '';
  const shift = event.shiftKey ? 'shift+' : '';
  return `${mod}${shift}${keyName(event.code)}`;
}

// Ký hiệu hiển thị cho kbd(): "mod+shift+z" → ['⌘', '⇧', 'Z']
const GLYPH = { mod: '⌘', shift: '⇧', alt: '⌥', '/': '/', space: 'Space', delete: '⌫', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: '↵', escape: 'Esc' };
export function comboKeys(combo) {
  if (combo === 'shift+/') return ['?'];
  return combo.split('+').map((k) => GLYPH[k] ?? k.toUpperCase());
}

// def: { id, combo, group, labelKey, keys?, anywhere?, when?, run? }. Không có run → chỉ liệt kê (màn tự bắt phím).
// when(): false thì bỏ qua (vd. đang mở hộp thoại). Trả hàm gỡ.
export function defineShortcut(def) {
  listed.set(def.id ?? def.combo, def);
  if (def.run) bindings.set(def.combo, def);
  return () => {
    listed.delete(def.id ?? def.combo);
    if (bindings.get(def.combo) === def) bindings.delete(def.combo);
  };
}

// Lớp mỏng cho chỗ đăng ký phím không cần hiện trong bảng
export function onShortcut(combo, handler) {
  const def = { combo, run: handler };
  bindings.set(combo, def);
  return () => bindings.get(combo) === def && bindings.delete(combo);
}

export const listShortcuts = () => [...listed.values()].filter((d) => d.labelKey);

export function startShortcuts(target = window) {
  target.addEventListener('keydown', (event) => {
    if (event.altKey || event.isComposing) return;
    const def = bindings.get(comboOf(event));
    // anywhere: phím có ⌘ không gõ ra chữ (⌘K) chạy cả khi đang ở trong ô nhập
    if (!def || (isTyping(event.target) && !def.anywhere) || def.when?.() === false) return;
    event.preventDefault();
    def.run(event);
  });
}
