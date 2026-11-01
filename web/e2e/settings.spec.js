import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, ENV_MISSING, QUOTAS } from './helpers.js';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('server thật: đổi giá trị lưu xuống settings.json, reload vẫn còn', async ({ page }) => {
  // Không mock: chạy qua server e2e (thư mục settings tạm). Đặt lại trước để chạy lặp vẫn đúng.
  await page.request.put('/api/settings', { data: { editor: '', theme: 'light', density: 'comfy', quotas: [] } });
  await page.addInitScript(() => localStorage.clear());
  await gotoReady(page, '#/settings');
  await expect(page.locator('.set-save')).toHaveAttribute('data-state', 'saved');

  const editor = page.getByLabel('Tên editor');
  await editor.fill('trace');
  await editor.press('Enter');
  await page.locator('.settings').getByRole('radio', { name: 'Tối' }).click();
  await page.locator('.settings').getByRole('radio', { name: 'Gọn' }).click();
  await page.getByRole('button', { name: 'Thêm phim' }).click();
  await page.keyboard.type('Mistaken for a Gold Digger');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('4');
  await page.keyboard.press('Tab');

  await expect.poll(async () => (await page.request.get('/api/settings')).json())
    .toMatchObject({ editor: 'trace', theme: 'dark', density: 'compact', quotas: [{ title: 'Mistaken for a Gold Digger', target: 4 }], stored: true });

  // Xóa cache trình duyệt: giá trị phải đến từ server
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('.settings').waitFor();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.getByLabel('Tên editor')).toHaveValue('trace');
  await expect(page.locator('.side__quota-row')).toHaveText(['Mistaken for a Gold Digger–/4']);
});

test('thiếu ffmpeg/whisper/model, Claude chưa đăng nhập: hiện lệnh cài, badge vàng, không lỗi', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await withPrefs(page, {}, { env: ENV_MISSING });
  await gotoReady(page, '#/settings');

  const cmds = page.locator('.set-tools .set-cmd__text');
  await expect(cmds).toHaveText(['brew install ffmpeg', 'brew install ffmpeg', 'brew install whisper-cpp', 'bash scripts/setup.sh --model', 'claude auth login']);
  await expect(page.locator('tr[data-tool="claude"] .badge')).toHaveText('Cần đăng nhập');
  await expect(page.locator('tr[data-tool="ffmpeg"] .badge')).toHaveText('Chưa cài');
  await expect(page.locator('.top__claude')).toHaveAttribute('data-state', 'login');

  // Sao chép lệnh → clipboard + toast; bấm nút không chọn hàng
  await page.locator('tr[data-tool="whisper"] .set-cmd button').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('brew install whisper-cpp');
  await expect(page.locator('.toast')).toContainText('Đã sao chép');
  await expect(page.locator('tr[data-tool="whisper"]')).toHaveAttribute('aria-selected', 'false');
  expect(errors).toEqual([]);
});

test('chọn hàng công cụ mở Inspector (chuột và bàn phím)', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/settings');
  await page.locator('tr[data-tool="claude"]').click();
  await expect(page.locator('.tool-insp__title')).toHaveText('Claude Code');
  await expect(page.locator('.tool-insp')).toContainText('2.1.316');
  await page.locator('tr[data-tool="ffmpeg"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tool-insp__title')).toHaveText('ffmpeg');
  await expect(page.locator('tr[data-tool="ffmpeg"]')).toHaveAttribute('aria-selected', 'true');
});

test('server tắt: màn vẫn mở, báo không kết nối, badge đỏ', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 502, body: '' }));
  await gotoReady(page, '#/settings');
  await expect(page.locator('.set-save')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('.top__claude')).toHaveAttribute('data-state', 'offline');
  await expect(page.locator('.set-tools .set-error')).toBeVisible();
  await expect(page.locator('.toast')).toContainText('Không kết nối được server');
});

test('giao diện áp ngay: độ trong suốt, giảm trong suốt, giảm chuyển động; menu thanh trên khớp theo', async ({ page }) => {
  const { puts } = await withPrefs(page, { quotas: QUOTAS });
  await gotoReady(page, '#/settings');
  const html = page.locator('html');

  const slider = page.getByRole('slider', { name: 'Độ trong suốt' });
  await slider.fill('100');
  await expect.poll(() => html.evaluate((el) => el.style.getPropertyValue('--glass-blur-user'))).toBe('12px');
  await expect.poll(() => puts.some((p) => p.transparency === 100)).toBe(true);

  await page.getByRole('switch', { name: 'Giảm độ trong suốt' }).click();
  await expect(html).toHaveAttribute('data-display', 'solid');
  await expect(slider).toBeDisabled();

  await page.getByRole('switch', { name: 'Giảm chuyển động' }).click();
  await expect(html).toHaveAttribute('data-motion', 'reduce');

  await page.locator('.settings').getByRole('radio', { name: 'Tối' }).click();
  await page.getByRole('button', { name: 'Giao diện' }).click();
  await expect(page.locator('#appearance-menu').getByRole('radio', { name: 'Tối' })).toHaveAttribute('aria-checked', 'true');

  // Chỉ tiêu hiện ở cuối sidebar
  await expect(page.locator('.side__quota-row')).toHaveCount(4);
});

test('tên editor có dấu cách báo lỗi ngay, ví dụ tên file cập nhật', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/settings');
  const editor = page.getByLabel('Tên editor');
  await editor.fill('trace nguyen');
  await expect(page.getByText('Tên có ký tự không dùng được trong tên file')).toBeVisible();
  await editor.fill('trace');
  await expect(page.locator('.set-sample')).toContainText('_1080x1920_trace_');
});
