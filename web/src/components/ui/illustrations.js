// Minh họa line-art đơn sắc (màu accent) cho empty state. Mỗi hình gợi đúng việc của màn đó.
const svg = (body) =>
  `<svg viewBox="0 0 160 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ILLUSTRATIONS = {
  // Ba khung tập dọc 9:16 xếp lệch, một folder phía trước
  library: svg(`
    <rect x="40" y="10" width="36" height="64" rx="4" opacity=".35"/>
    <rect x="58" y="14" width="36" height="64" rx="4" opacity=".6"/>
    <rect x="76" y="18" width="36" height="64" rx="4"/>
    <path d="M84 70h20" opacity=".6"/><path d="M84 64h12" opacity=".6"/>
    <path d="M56 60a2 2 0 0 1 2-2h12l4 4h30a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H58a2 2 0 0 1-2-2z" fill="var(--surface)"/>`),
  // Dải thumbnail tập + thanh chọn hai đầu
  wizard: svg(`
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${18 + i * 18}" y="22" width="14" height="24" rx="2" opacity="${i >= 1 && i <= 4 ? 1 : 0.35}"/>`).join('')}
    <path d="M24 60h104" opacity=".35"/><path d="M38 60h68" stroke-width="3"/>
    <circle cx="38" cy="60" r="5" fill="var(--surface)"/><circle cx="106" cy="60" r="5" fill="var(--surface)"/>`),
  // Hàng job, mỗi hàng bốn chấm tiến độ
  queue: svg(`
    ${[0, 1, 2].map((r) => `
      <path d="M24 ${26 + r * 22}h44" opacity="${r ? 0.35 : 1}"/>
      ${[0, 1, 2, 3].map((c) => `<circle cx="${90 + c * 14}" cy="${26 + r * 22}" r="4" ${c < 3 - r ? 'fill="currentColor"' : ''} opacity="${r ? 0.35 : 1}"/>`).join('')}`).join('')}`),
  // Timeline ba track + đầu phát
  studio: svg(`
    <rect x="16" y="20" width="22" height="12" rx="2"/><rect x="40" y="20" width="56" height="12" rx="2" opacity=".6"/><rect x="98" y="20" width="44" height="12" rx="2" opacity=".6"/>
    <rect x="16" y="40" width="126" height="12" rx="2" opacity=".35"/>
    <path d="M16 66h126" opacity=".35" stroke-dasharray="2 4"/>
    <path d="M70 12v64"/><path d="M66 12h8l-4 5z" fill="currentColor"/>`),
  // Ba cột kanban: Ý tưởng, Đang gen, Xong
  hooks: svg(`
    ${[0, 1, 2].map((c) => `
      <path d="M${22 + c * 44} 14h32" opacity=".35"/>
      ${[0, 1, 2].slice(0, 3 - c).map((r) => `<rect x="${22 + c * 44}" y="${22 + r * 22}" width="32" height="16" rx="3" opacity="${c === 1 ? 1 : 0.5}"/>`).join('')}`).join('')}`),
  // Bảng scenario với cột độ dài
  reports: svg(`
    <rect x="18" y="12" width="124" height="70" rx="4" opacity=".35"/>
    <path d="M18 26h124" opacity=".35"/>
    ${[0, 1, 2, 3].map((r) => `<path d="M28 ${38 + r * 11}h${40 - r * 6}"/><path d="M${100 + r * 4} ${38 + r * 11}h${30 - r * 4}" opacity=".6"/>`).join('')}`),
  // Ba thanh trượt cài đặt
  settings: svg(`
    ${[0, 1, 2].map((r) => `<path d="M28 ${26 + r * 22}h104" opacity=".35"/><circle cx="${[96, 54, 116][r]}" cy="${26 + r * 22}" r="6" fill="var(--surface)"/>`).join('')}`),
  // Khung đứt nét: không có gì ở đây
  missing: svg(`
    <rect x="52" y="12" width="56" height="72" rx="6" stroke-dasharray="4 5" opacity=".6"/>
    <path d="M70 40l20 16M90 40L70 56"/>`),
};
