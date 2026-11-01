// Theme sáng/tối, chế độ hiển thị, độ trong suốt, mật độ, giảm chuyển động. Tôn trọng cài đặt hệ thống.
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)');
const reducedTransparencyQuery = () => matchMedia('(prefers-reduced-transparency: reduce)');

const APPEARANCE_KEYS = ['theme', 'display', 'transparency', 'reduceTransparency', 'density', 'reduceMotion'];

export function resolveTheme(pref, systemDark) {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark ? 'dark' : 'light';
}

// Hệ thống hoặc công tắc trong app yêu cầu giảm trong suốt thì luôn đặc
export function resolveDisplay(pref, reducedTransparency) {
  return reducedTransparency ? 'solid' : pref;
}

// Độ trong suốt 0–100% → blur kính 32–12px (trong hơn = ít mờ hơn). Chỉ chế độ Kính dùng giá trị này.
export const blurForTransparency = (pct) => `${Math.round(32 - (pct / 100) * 20)}px`;

export function applyAppearance({ theme, display, transparency = 20, reduceTransparency = false, density = 'comfy', reduceMotion = false }) {
  const root = document.documentElement;
  const next = {
    theme: resolveTheme(theme, darkQuery().matches),
    display: resolveDisplay(display, reduceTransparency || reducedTransparencyQuery().matches),
  };

  root.style.setProperty('--glass-blur-user', blurForTransparency(transparency));
  root.dataset.density = density;
  if (reduceMotion) root.dataset.motion = 'reduce';
  else delete root.dataset.motion;

  if (root.dataset.theme === next.theme && root.dataset.display === next.display) return;
  // Đổi mọi màu trong cùng một khung hình: tắt transition trong lúc đổi, bật lại sau khi đã vẽ xong
  root.classList.add('is-switching-theme');
  root.dataset.theme = next.theme;
  root.dataset.display = next.display;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-switching-theme')));
}

// Áp ngay và theo dõi thay đổi của prefs lẫn hệ thống
export function bindAppearance(prefs) {
  const apply = () => applyAppearance(prefs.get());
  apply();
  prefs.subscribe((next, prev) => {
    if (APPEARANCE_KEYS.some((k) => next[k] !== prev[k])) apply();
  });
  darkQuery().addEventListener('change', apply);
  reducedTransparencyQuery().addEventListener('change', apply);
}
