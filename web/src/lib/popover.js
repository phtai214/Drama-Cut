// Neo một popover (API popover gốc) ngay dưới nút mở nó. Chưa dùng CSS anchor positioning vì Safari cũ chưa hỗ trợ.
// align: 'end' canh mép phải panel theo mép phải nút, 'start' canh mép trái.
// Dưới không đủ chỗ (hàng cuối bảng) thì lật lên trên; cả hai phía đều chật thì giới hạn cao và cho cuộn.
const EDGE = 8;

export function anchorBelow(panel, trigger, { align = 'end', gap = 6 } = {}) {
  panel.addEventListener('beforetoggle', (e) => {
    const open = e.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (!open) return;
    const r = trigger.getBoundingClientRect();
    panel.style.left = align === 'start' ? `${r.left}px` : 'auto';
    panel.style.right = align === 'end' ? `${innerWidth - r.right}px` : 'auto';
    panel.style.top = `${r.bottom + gap}px`;
    panel.style.bottom = 'auto';
    panel.style.maxHeight = '';
  });
  // Đo chiều cao thật sau khi panel đã hiện
  panel.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') return;
    const r = trigger.getBoundingClientRect();
    const below = innerHeight - r.bottom - gap - EDGE;
    const above = r.top - gap - EDGE;
    const hgt = panel.offsetHeight;
    if (hgt <= below) return;
    if (above > below) {
      panel.style.top = 'auto';
      panel.style.bottom = `${innerHeight - r.top + gap}px`;
      panel.classList.add('is-above');
    }
    panel.style.maxHeight = `${Math.max(above, below)}px`;
  });
  panel.addEventListener('beforetoggle', (e) => e.newState === 'open' && panel.classList.remove('is-above'));
}
