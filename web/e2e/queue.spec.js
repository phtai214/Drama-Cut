// S3 Hàng đợi (F06): danh sách job, 4 chấm mỗi tập, log lọc theo tập, tạm dừng/tiếp/hủy/chạy lại, link #/queue/<id>,
// chấm trạng thái trên top bar, "Xóa cache phân tích" ở Thư viện. Dữ liệu: lần chạy thật Gold Digger (fixtures/gd/queue).
// Ảnh: queue-<rộng>-<theme>-<ngôn ngữ>.png, queue-error-*, queue-empty-* trong web/test-results/shots/.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES } from './helpers.js';
import { queueScene, withError } from './queue-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const detail = (page) => page.locator('.qd');

test('đang chạy: job mới trên cùng, chấm tiến độ, ETA, log lọc theo tập', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES], jobs: queueScene() });
  await gotoReady(page, '#/queue');
  await expect(page.locator('.ql-table tbody tr')).toHaveCount(2);
  await expect(page.locator('.ql-table tbody tr').first()).toContainText('Batch04');
  await expect(page).toHaveURL(/#\/queue\/2026-11-03_GD_b04$/);
  await expect(detail(page).locator('.qd__batch')).toHaveText('Batch04');
  await expect(detail(page).locator('.badge')).toContainText('Đang chạy');
  await expect(detail(page).locator('.qd__eta')).toHaveText('còn ~2 phút');
  // E3 đang cắt frame 42%; tập chỉ đọc chữ không có Đo/Frame; Claude chưa bật
  const e3 = detail(page).locator('tr[data-key="E3"]');
  await expect(e3.locator('.step-dot.is-running')).toContainText('42%');
  await expect(e3.locator('.step-dot').first()).toHaveClass(/is-done/);
  await expect(detail(page).locator('tr[data-key="E5"] .step-dot.is-na')).toHaveCount(2);
  await expect(detail(page).locator('tr[data-key="E5"]')).toContainText('chỉ đọc chữ');
  await expect(detail(page).locator('.step-dot.is-waiting')).toHaveCount(35);
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'running');

  await page.getByRole('button', { name: 'Hiện log' }).click();
  await expect(page.locator('.qlog__line').last()).toContainText('E3');
  await detail(page).locator('tr[data-key="E1"]').click();
  await expect(page.locator('.qlog__filter')).toContainText('E1');
  const eps = await page.locator('.qlog__ep').allTextContents();
  expect(new Set(eps)).toEqual(new Set(['E1']));
  await page.locator('.qlog__filter').click();
  await expect(page.locator('.qlog__filter')).toHaveCount(0);
  expect(await page.locator('.qlog__ep').allTextContents()).toContain('·');

  // Chọn job cũ: chi tiết + Inspector + địa chỉ đổi theo
  await page.locator('.ql-table tbody tr').nth(1).click();
  await expect(detail(page).locator('.qd__batch')).toHaveText('Batch03');
  await expect(page).toHaveURL(/#\/queue\/2026-11-03_GD_b03$/);
  await expect(page.locator('#inspector')).toContainText('Đọc SRT');
  await expect(page.locator('#inspector')).toContainText('35 tập');
});

test('tạm dừng → tiếp tục; hủy cần xác nhận', async ({ page }) => {
  const { jobActions } = await withPrefs(page, {}, { series: [GD_SERIES], jobs: queueScene() });
  await gotoReady(page, '#/queue');
  await detail(page).getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(detail(page).locator('.badge')).toContainText('Tạm dừng');
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'paused');
  await detail(page).getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(detail(page).locator('.badge')).toContainText('Đang chờ');

  await detail(page).getByRole('button', { name: 'Hủy job' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Phần đã xong được giữ trong cache');
  await dialog.getByRole('button', { name: 'Không hủy' }).click();
  await expect(dialog).toHaveCount(0);
  await detail(page).getByRole('button', { name: 'Hủy job' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy job' }).click();
  await expect(detail(page).locator('.badge')).toContainText('Đã hủy');
  await expect(detail(page).getByRole('button', { name: 'Chạy tiếp' })).toBeVisible();
  expect(jobActions.map((a) => a.action)).toEqual(['pause', 'resume', 'cancel']);
});

test('bước lỗi: Inspector ghi lý do, nút chạy lại bước lỗi', async ({ page }) => {
  const { jobActions } = await withPrefs(page, {}, { series: [GD_SERIES], jobs: [withError()] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('tr[data-key="E4"] .step-dot.is-error')).toHaveCount(1);
  await expect(detail(page).locator('.qd__errs')).toContainText('1 lỗi');
  await expect(page.locator('#inspector .item.is-err')).toContainText('moov atom not found');
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'error');
  await detail(page).getByRole('button', { name: 'Chạy lại bước lỗi' }).click();
  expect(jobActions).toEqual([{ id: '2026-11-03_GD_b01', action: 'retry' }]);
});

test('hàng đợi trống → Tạo output; chấm top bar mở Hàng đợi', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'idle');
  await page.locator('.top__dot').click();
  await expect(page.locator('.empty__title')).toHaveText('Hàng đợi trống');
  await page.getByRole('button', { name: 'Tạo output' }).click();
  await expect(page).toHaveURL(/#\/wizard$/);
});

test('Thư viện: Xóa cache phân tích khi phim đã có kết quả đo', async ({ page }) => {
  const analyzed = structuredClone(GD_SERIES);
  analyzed.episodes.slice(0, 4).forEach((e) => Object.assign(e.status, { scenes: true, edges: true, sheets: true }));
  await withPrefs(page, {}, { series: [analyzed] });
  const posts = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('clear-cache') && posts.push(r.url()));
  await gotoReady(page, '#/library');
  await page.locator('.lib-insp').getByRole('button', { name: 'Thao tác khác' }).click();
  await page.getByRole('menuitem', { name: 'Xóa cache phân tích' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('4 tập');
  await dialog.getByRole('button', { name: 'Xóa cache phân tích' }).click();
  await expect(page.locator('.toast')).toContainText('Đã xóa cache phân tích');
  expect(posts).toHaveLength(1);
});

async function shoot(page, { width, theme, lang, jobs, name, log = true }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES], jobs });
  await gotoReady(page, '#/queue');
  await page.locator(jobs.length ? '.qd__table tbody tr' : '.empty__title').first().waitFor();
  if (log && jobs.length) {
    await page.locator('.qlog__head .btn').click();
    await page.locator('.qlog__body').waitFor();
  }
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `queue-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, jobs: queueScene(), log: false }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  test(`queue-error-1440-${theme}-vi`, ({ page }) => shoot(page, { width: 1440, theme, lang: 'vi', name: `queue-error-1440-${theme}-vi`, jobs: [withError()] }));
  test(`queue-empty-1440-${theme}-vi`, ({ page }) => shoot(page, { width: 1440, theme, lang: 'vi', name: `queue-empty-1440-${theme}-vi`, jobs: [] }));
}
