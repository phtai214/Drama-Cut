// Liquid Glass (docs/03): dải sáng theo con trỏ trên mọi lớp kính có [data-liquid] (khung, palette, modal, toast;
// component tự gắn thuộc tính khi tạo),
// khúc xạ SVG cho logo + nút chính, "goo" (metaball) cho giọt + viên nhãn của rail thu gọn, và tạm dừng hiệu ứng nặng khi cửa sổ không được chọn (mesh, dải sáng).
// Một listener cho cả trang, gộp theo khung hình; CSS đọc --mx/--my.
const SVG_NS = 'http://www.w3.org/2000/svg';

// feTurbulence + feDisplacementMap: mép hơi gợn như kính dày. Trình duyệt không hỗ trợ filter url() trên HTML
// thì CSS bỏ qua (fallback = kính thường), nên không cần dò tính năng.
function refractionFilter() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `<filter id="dc-refract" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="7" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="dc-goo" x="-20%" y="-40%" width="140%" height="180%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>
    <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="g"/>
    <feComposite in="SourceGraphic" in2="g" operator="atop"/>
  </filter>`;
  return svg;
}

export function startLiquid(root = document.documentElement) {
  document.body.append(refractionFilter());

  let frame = 0;
  let last = null;
  let lit = null;
  addEventListener('pointermove', (e) => {
    last = e;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const target = last.target instanceof Element ? last.target.closest('[data-liquid]') : null;
      if (lit && lit !== target) lit.style.removeProperty('--mx');
      lit = target;
      if (!target || root.dataset.idle) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${last.clientX - r.left}px`);
      target.style.setProperty('--my', `${last.clientY - r.top}px`);
    });
  }, { passive: true });

  // Cửa sổ không được chọn / tab ẩn: dừng mesh và dải sáng cho máy mát (Premiere đang chạy cạnh bên)
  const sync = () => {
    const idle = document.hidden || !document.hasFocus();
    if (idle) root.dataset.idle = '1';
    else delete root.dataset.idle;
  };
  addEventListener('blur', sync);
  addEventListener('focus', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}
