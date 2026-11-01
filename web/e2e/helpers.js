// Đặt prefs trước khi trang chạy (giống user đã chọn từ lần trước). Chỉ ghi ở lần nạp đầu
// để test reload kiểm được việc lưu; gọi một lần mỗi test (lần gọi sau sẽ bị bỏ qua).
export async function withPrefs(page, prefs) {
  await page.addInitScript((value) => {
    if (!sessionStorage.getItem('e2e-prefs-set')) {
      localStorage.setItem('dramacut.prefs', JSON.stringify(value));
      sessionStorage.setItem('e2e-prefs-set', '1');
    }
  }, { theme: 'light', lang: 'vi', display: 'glass', sidebarCollapsed: false, inspectorOpen: true, ...prefs });
}

export async function gotoReady(page, hash) {
  await page.goto(`/${hash}`);
  await page.locator('.shell__main > *').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// Trang không được cuộn ngang, và không chữ nào bị tràn khỏi khung chứa
export async function overflowReport(page) {
  return page.evaluate(() => {
    // Tooltip ẩn (opacity 0) vẫn được tính vào scrollWidth của khung chứa nó; bỏ ra khi đo
    const hideTips = document.createElement('style');
    hideTips.textContent = '[data-tip]::after { display: none !important; }';
    document.head.append(hideTips);
    const doc = document.documentElement;
    const out = [];
    if (doc.scrollWidth > doc.clientWidth) out.push(`page ${doc.scrollWidth}>${doc.clientWidth}`);
    // Khung (sidebar, top bar, inspector) phải đứng yên: chỉ .shell__main được cuộn dọc
    if (doc.scrollHeight > doc.clientHeight) out.push(`page height ${doc.scrollHeight}>${doc.clientHeight}`);
    for (const el of document.querySelectorAll('.shell__main, .shell__side, .shell__top, .insp__body')) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} ${el.scrollWidth}>${el.clientWidth}`);
    }
    hideTips.remove();
    return out;
  });
}

// Chọn ngôn ngữ qua menu trên thanh trên (tên nút theo ngôn ngữ hiện tại)
export async function chooseLang(page, triggerName, optionName) {
  await page.getByRole('button', { name: triggerName }).click();
  await page.getByRole('option', { name: new RegExp(optionName) }).click();
}
