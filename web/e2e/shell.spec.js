import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await withPrefs(page, {});
});

test('mở app thấy shell, 7 màn, không lỗi console', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await gotoReady(page, '#/library');

  await expect(page.locator('.side__item')).toHaveCount(7);
  await expect(page.locator('.side__item[aria-current="page"]')).toHaveAttribute('href', '#/library');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thư viện');

  for (const name of ['wizard', 'queue', 'studio', 'hooks', 'reports', 'settings']) {
    await page.locator(`.side__item[href="#/${name}"]`).click();
    await expect(page.locator('.empty__title')).toBeVisible();
  }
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

  await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('ko');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라이브러리');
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
  await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('ko');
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

  await page.getByRole('combobox', { name: '언어' }).selectOption('vi');
  await expect(page.locator('.sheet__title')).toHaveText('Thư viện');
  await expect.poll(() => renderedFonts('.sheet__title')).toEqual(['Geist']);
});

test('Tab đi đúng thứ tự: logo → menu → thanh trên', async ({ page }) => {
  await gotoReady(page, '#/library');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveClass(/side__brand/);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('href', '#/library');
  for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Thu gọn hoặc mở thanh bên');
});

test('segmented đổi bằng mũi tên', async ({ page }) => {
  await gotoReady(page, '#/dev/components');
  const twoLines = page.getByRole('radio', { name: '2 dòng' });
  await twoLines.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: '1 dòng' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: '1 dòng' })).toBeFocused();
});
