// F04: Thư viện + Wizard bước 1 với dữ liệu quét thật của Gold Digger (server giả theo trang)
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, QUOTAS, GD_SERIES } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test('Thư viện: phim đã quét + chỉ tiêu chưa có folder, Inspector có thước tập và cảnh báo', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const rows = page.locator('.dt tbody tr[data-key]');
  await expect(rows).toHaveCount(4);
  // Chỉ tiêu "Mistaken for a Gold Digger" ghép theo tên vào phim đã quét, 3 chỉ tiêu còn lại chưa có folder
  await expect(rows.first()).toContainText('Mistaken for a Gold Digger');
  await expect(rows.first()).toContainText('0/4');
  await expect(rows.nth(1)).toContainText('Chưa chọn folder video');

  const insp = page.locator('.lib-insp');
  await expect(insp.locator('.ruler__seg')).toHaveCount(35);
  await expect(insp.locator('.ruler__seg.is-branch')).toHaveCount(1);
  await expect(insp.locator('.ruler__mark-label')).toHaveText('24 fps →');
  await expect(insp.locator('.item')).toContainText(['E1–E5: 23.976 fps, khác 24 fps', 'E2.1: 2_A.mp4 → 2_2.srt, tên SRT lệch']);

  // Chọn hàng chỉ tiêu bằng phím ↓ → Inspector đổi sang "Quét folder"
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(insp.getByRole('button', { name: 'Quét folder' })).toBeVisible();
});

test('Thư viện: lọc có số đếm, tìm, xóa lọc, sắp xếp theo cột', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const rows = page.locator('.dt tbody tr[data-key]');

  await page.getByRole('button', { name: 'Trạng thái' }).click();
  await expect(page.locator('.facet__option', { hasText: 'Chưa quét' }).locator('.facet__count')).toHaveText('3');
  await page.locator('.facet__option', { hasText: 'Cần chú ý' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('.toolbar__count')).toHaveText('1 / 4');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Xóa lọc' }).click();
  await expect(rows).toHaveCount(4);
  await page.getByRole('searchbox', { name: 'Tìm phim' }).fill('italian');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Bound to the Italian Don');
  await page.getByRole('searchbox', { name: 'Tìm phim' }).fill('');

  const header = page.locator('th', { hasText: 'Phim' });
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first()).toContainText('Bound to the Italian Don');
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('Mistaken for a Gold Digger');
});

test('Thư viện trống: mời thêm series, nút mở Wizard', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/library');
  await page.getByRole('button', { name: 'Thêm series' }).click();
  await expect(page).toHaveURL(/#\/wizard$/);
  await expect(page.getByRole('button', { name: 'Chọn folder video' })).toBeVisible();
});

test('Wizard bước 1: bảng ghép đúng, ô cảnh báo, sửa SRT và nhánh phụ gửi lên server', async ({ page }) => {
  const { seriesPuts } = await withPrefs(page, {}, { series: [GD_SERIES] });
  await gotoReady(page, '#/wizard/gd');
  const row = (file) => page.locator(`tr[data-key="${file}"]`);
  await expect(page.locator('.map-table tbody tr')).toHaveCount(35);
  await expect(row('2_A.mp4').locator('.map-srt .menu-select__value')).toHaveText('2_2.srt');
  await expect(row('2_B.mp4').locator('.map-srt .menu-select__value')).toHaveText('2_1.srt');
  await expect(row('2_A.mp4').locator('td.map-warn')).toHaveCount(2); // fps + SRT lệch tên
  await expect(row('6.mp4').locator('td.map-warn')).toHaveCount(0);
  await expect(page.locator('.alert--warn')).toContainText('mục cần chú ý');

  await row('11.mp4').locator('.map-srt .menu-select__trigger').click();
  await page.getByRole('option', { name: 'Không có SRT' }).click();
  await expect(row('11.mp4').locator('.map-status')).toContainText('Thiếu SRT');
  await row('2_.mp4').locator('.map-branch').check();
  expect(seriesPuts.map((p) => p.body.episodes[0])).toEqual([{ file: '11.mp4', srt: null }, { file: '2_.mp4', branch: true }]);

  // Nhãn sai dạng bị từ chối, không gửi
  await row('3.mp4').locator('.map-label').fill('tap 3');
  await row('3.mp4').locator('.map-label').press('Enter');
  await expect(page.locator('.toast')).toContainText('E12');
  expect(seriesPuts).toHaveLength(2);
});

test('Wizard: phim không còn trong Thư viện → màn báo, về Thư viện', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/wizard/khong-co');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy phim' })).toBeVisible();
});
