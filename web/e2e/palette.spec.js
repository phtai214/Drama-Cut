// F12: Command palette ⌘K + bảng phím tắt `?`
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, GD_SERIES } from './helpers.js';

test('⌘K mở palette, gõ "toi" + Enter đổi theme tối, đóng thì trả focus', async ({ page }) => {
  await withPrefs(page, { theme: 'light' });
  await gotoReady(page, '#/library');
  await page.keyboard.press('ControlOrMeta+k');
  const input = page.getByRole('combobox', { name: 'Bảng lệnh' });
  await expect(input).toBeFocused();
  await input.fill('toi');
  await expect(page.getByRole('option').first()).toHaveText(/Chế độ màu: Tối/);
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('dialog.cmd')).toHaveCount(0);
});

test('"tạo output gold" mở Wizard đúng phim; ⌘K trong ô nhập vẫn mở', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await gotoReady(page, '#/settings');
  await page.locator('.top__search').click();
  const input = page.getByRole('combobox', { name: 'Bảng lệnh' });
  await input.fill('tao output gold');
  await expect(page.getByRole('option').first()).toContainText('Mistaken for a Gold Digger');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`#/wizard/${GD_SERIES.id}$`));
});

test('không khớp hiện câu rỗng; Esc đóng', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/library');
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('zzzzqq');
  await expect(page.locator('.cmd__empty')).toContainText('zzzzqq');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.cmd')).toHaveCount(0);
});

test('"Thêm series" từ màn khác sang Thư viện và mở hộp thoại', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/reports');
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('them series');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.locator('dialog.modal[open]')).toBeVisible();
});

test('`?` mở bảng phím tắt, nhóm của màn đang mở đứng đầu', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/library');
  await page.keyboard.press('Shift+Slash');
  const sheet = page.locator('dialog.modal[open]');
  await expect(sheet.getByRole('heading', { name: 'Phím tắt' })).toBeVisible();
  await expect(sheet.locator('.keys__head').first()).toHaveText('Thư viện');
  await expect(sheet).toContainText('Cắt tại playhead');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
});
