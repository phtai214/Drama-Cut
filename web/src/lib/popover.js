// Neo một popover (API popover gốc) ngay dưới nút mở nó. Chưa dùng CSS anchor positioning vì Safari cũ chưa hỗ trợ.
// align: 'end' canh mép phải panel theo mép phải nút, 'start' canh mép trái.
export function anchorBelow(panel, trigger, { align = 'end', gap = 6 } = {}) {
  panel.addEventListener('beforetoggle', (e) => {
    const open = e.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (!open) return;
    const r = trigger.getBoundingClientRect();
    panel.style.top = `${r.bottom + gap}px`;
    panel.style.left = align === 'start' ? `${r.left}px` : 'auto';
    panel.style.right = align === 'end' ? `${innerWidth - r.right}px` : 'auto';
  });
}
