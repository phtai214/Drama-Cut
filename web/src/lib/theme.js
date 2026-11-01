// Theme sáng/tối và chế độ hiển thị. Tôn trọng cài đặt hệ thống.
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)');
const reducedTransparencyQuery = () => matchMedia('(prefers-reduced-transparency: reduce)');

export function resolveTheme(pref, systemDark) {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark ? 'dark' : 'light';
}

// Hệ thống yêu cầu giảm trong suốt thì luôn đặc, bất kể lựa chọn trong app
export function resolveDisplay(pref, reducedTransparency) {
  return reducedTransparency ? 'solid' : pref;
}

export function applyAppearance({ theme, display }) {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(theme, darkQuery().matches);
  root.dataset.display = resolveDisplay(display, reducedTransparencyQuery().matches);
}

// Áp ngay và theo dõi thay đổi của prefs lẫn hệ thống
export function bindAppearance(prefs) {
  const apply = () => applyAppearance(prefs.get());
  apply();
  prefs.subscribe((next, prev) => {
    if (next.theme !== prev.theme || next.display !== prev.display) apply();
  });
  darkQuery().addEventListener('change', apply);
  reducedTransparencyQuery().addEventListener('change', apply);
}
