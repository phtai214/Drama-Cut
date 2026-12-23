import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, chooseLang } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await withPrefs(page, {});
});

test('mở app thấy shell, 7 màn và Hook AI, không lỗi console', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await gotoReady(page, '#/library');

  await expect(page.locator('.side__item')).toHaveCount(8);
  await expect(page.locator('.side__item[data-screen=hook-ai]')).toHaveAttribute('href', '/hook-ai/');
  await expect(page.locator('.side__item[aria-current="page"]')).toHaveAttribute('href', '#/library');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thư viện');

  for (const name of ['wizard', 'queue', 'studio', 'hooks', 'reports']) {
    await page.locator(`.side__item[href="#/${name}"]`).click();
    await expect(page.locator('.empty__title')).toBeVisible();
  }
  await page.locator('.side__item[href="#/settings"]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cài đặt');
  expect(errors).toEqual([]);
});

test('studio có id hiện breadcrumb, đường dẫn lạ ra trang không tồn tại', async ({ page }) => {
  await gotoReady(page, '#/studio/GD_Batch03');
  await expect(page.locator('.top__crumb')).toHaveText(['Studio', 'GD_Batch03']);
  await gotoReady(page, '#/khong-co');
  await expect(page.locator('.empty__body')).toContainText('#/khong-co');
});

test('đổi theme, display, ngôn ngữ tức thì và còn sau reload', async ({ page }) => {
  await gotoReady(page, '#/library');
  const html = page.locator('html');

  await page.getByRole('button', { name: 'Giao diện' }).click();
  await page.getByRole('radio', { name: 'Tối' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'Đặc' }).click();
  await expect(html).toHaveAttribute('data-display', 'solid');
  await page.keyboard.press('Escape');

  await chooseLang(page, 'Ngôn ngữ', '한국어');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라이브러리');
  await expect(page.locator('.menu-select__value')).toHaveText('KR');
  await expect(html).toHaveAttribute('lang', 'ko');

  await page.reload();
  await page.locator('.shell__main > *').first().waitFor();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('data-display', 'solid');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라이브러리');
});

test('phím [ ] thu gọn sidebar/inspector, ⌘2 chuyển màn, gõ trong ô nhập không kích hoạt', async ({ page }) => {
  await gotoReady(page, '#/library');
  const shell = page.locator('.shell');

  await page.keyboard.press('[');
  await expect(shell).toHaveAttribute('data-sidebar', 'collapsed');
  await page.keyboard.press(']');
  await expect(shell).toHaveAttribute('data-inspector', 'closed');
  await page.keyboard.press('ControlOrMeta+2');
  await expect(page).toHaveURL(/#\/wizard$/);

  await gotoReady(page, '#/dev/components');
  const input = page.getByLabel('Tên phim');
  await input.click();
  await input.press('End');
  await input.pressSequentially('[');
  await expect(input).toHaveValue('Mistaken for a Gold Digger[');
  await expect(shell).toHaveAttribute('data-sidebar', 'collapsed');
});

test('tiếng Hàn dùng Pretendard, tiếng Việt dùng Geist', async ({ page }) => {
  await gotoReady(page, '#/library');
  await chooseLang(page, 'Ngôn ngữ', '한국어');
  // Hỏi Chromium font thật sự dùng để vẽ chữ (không chỉ font-family khai báo).
  // Pretendard chỉ tải khi gặp chữ Hàn (unicode-range, ~2MB) nên chờ lâu hơn mặc định.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const renderedFonts = async (selector) => {
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts.map((f) => f.familyName);
  };

  await expect.poll(() => renderedFonts('.sheet__title'), { timeout: 15_000 }).toEqual(['Pretendard Variable']);

  await chooseLang(page, '언어', 'Tiếng Việt');
  await expect(page.locator('.sheet__title')).toHaveText('Thư viện');
  await expect.poll(() => renderedFonts('.sheet__title')).toEqual(['Geist']);
});

test('Tab đi đúng thứ tự: bỏ qua tới nội dung → logo → menu', async ({ page }) => {
  await gotoReady(page, '#/library');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Bỏ qua tới nội dung');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveClass(/side__brand/);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('href', '#/library');
});

test('sidebar không hiện số phím tắt, có pet + chỉ tiêu; giảm chuyển động thì ẩn pet', async ({ page }) => {
  await gotoReady(page, '#/library');
  await expect(page.locator('.shell__side kbd')).toHaveCount(0);
  await expect(page.locator('.shell__side')).not.toContainText('⌘');
  await expect(page.locator('.side__pet')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('[');
  await page.keyboard.press('[');
  await expect(page.locator('.side__pet')).toBeHidden();
});

test('nút trong sidebar thu gọn rồi mở lại sidebar', async ({ page }) => {
  await gotoReady(page, '#/library');
  const shell = page.locator('.shell');
  const toggle = page.locator('.shell__side').getByRole('button', { name: 'Thu gọn hoặc mở thanh bên' });
  await toggle.click();
  await expect(shell).toHaveAttribute('data-sidebar', 'collapsed');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(shell).toHaveAttribute('data-sidebar', 'open');
});

test('phím tắt chạy ngay lần bấm đầu khi đang bật bộ gõ Telex', async ({ page }) => {
  await gotoReady(page, '#/library');
  // Telex: phím [ cho ra "ư" (event.key), phím vật lý vẫn là BracketLeft
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ư', code: 'BracketLeft', bubbles: true })));
  await expect(page.locator('.shell')).toHaveAttribute('data-sidebar', 'collapsed');
});

test('tooltip trên thanh trên và sidebar thu gọn không bị vùng làm việc che', async ({ page }) => {
  await gotoReady(page, '#/library');
  // Cho phép bấm trúng ::after để hỏi trình duyệt phần tử nào nằm trên cùng tại vị trí tooltip
  await page.addStyleTag({ content: '.e2e-tip::after { pointer-events: auto !important; opacity: 1 !important; }' });
  const topmostIsOwner = (selector) => page.locator(selector).evaluate((el) => {
    el.classList.add('e2e-tip'); // chỉ bật tooltip đang kiểm, để tooltip bên cạnh không lẫn vào
    const tip = getComputedStyle(el, '::after');
    const r = el.getBoundingClientRect();
    const side = el.dataset.tipSide;
    const x = side === 'right' ? r.right + 16 : side === 'left' ? r.right - 8 : r.left + r.width / 2;
    const y = side === 'right' ? r.top + r.height / 2 : r.bottom + 8 + parseFloat(tip.height) / 2;
    const hit = document.elementFromPoint(x, y);
    el.classList.remove('e2e-tip');
    return hit === el;
  });
  expect(await topmostIsOwner('.top__dot')).toBe(true);
  expect(await topmostIsOwner('.cls-trigger')).toBe(true);
});

test('rail thu gọn: rê mục thì nhãn chảy ra thành viên ngang, nằm trên vùng làm việc', async ({ page }) => {
  await gotoReady(page, '#/library');
  await page.keyboard.press('[');
  const item = page.locator('.side__item[href="#/queue"]');
  // Sidebar co lại có chuyển động ~240ms, rê khi đã đứng yên
  await page.waitForTimeout(400);
  await item.hover();
  // F15: thân viên (.side__pill, lọc goo) và chữ (.side__pill-label) tách lớp
  const pill = page.locator('.side__pill');
  await expect(page.locator('.side__pill-label')).toHaveText('Hàng đợi');
  await expect.poll(() => pill.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.9);
  await expect.poll(() => page.locator('.side__pill-label').evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.9);
  // Rail nằm giữa theo chiều dọc
  const rail = await page.locator('.shell__side').boundingBox();
  const vh = page.viewportSize().height;
  expect(Math.abs(rail.y - (vh - rail.y - rail.height))).toBeLessThanOrEqual(2);
  // Viên nhãn tràn ra ngoài rail, sang vùng làm việc (sidebar ở lớp trên, z-index 4)
  const [p, side] = await Promise.all([pill.boundingBox(), page.locator('.shell__side').boundingBox()]);
  expect(p.x + p.width).toBeGreaterThan(side.x + side.width + 24);
  // Nút mở lại sidebar nằm cuối rail
  await page.locator('.shell__side').getByRole('button', { name: 'Thu gọn hoặc mở thanh bên' }).click();
  await expect(page.locator('.shell')).toHaveAttribute('data-sidebar', 'open');
});

test('menu ngôn ngữ xổ xuống dưới nút, dùng được bằng bàn phím', async ({ page }) => {
  await gotoReady(page, '#/library');
  const trigger = page.getByRole('button', { name: 'Ngôn ngữ' });
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox', { name: 'Ngôn ngữ' });
  await expect(list).toBeVisible();
  const [t, l] = await Promise.all([trigger.boundingBox(), list.boundingBox()]);
  expect(l.y).toBeGreaterThan(t.y + t.height - 1);
  await expect(page.getByRole('option', { name: /Tiếng Việt/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Library');
  await expect(page.locator('.menu-select__trigger')).toHaveText('EN');
});

test('segmented đổi bằng mũi tên', async ({ page }) => {
  await gotoReady(page, '#/dev/components');
  const twoLines = page.getByRole('radio', { name: '2 dòng' });
  await twoLines.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: '1 dòng' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: '1 dòng' })).toBeFocused();
});

test('Bỏ qua tới nội dung: Enter đưa focus vào vùng làm việc', async ({ page }) => {
  await gotoReady(page, '#/library');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});
