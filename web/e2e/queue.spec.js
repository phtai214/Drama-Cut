// S3 Hàng đợi (F06): danh sách job, 4 chấm mỗi tập, log lọc theo tập, tạm dừng/tiếp/hủy/chạy lại, link #/queue/<id>,
// chấm trạng thái trên top bar, "Xóa cache phân tích" ở Thư viện. Dữ liệu: lần chạy thật Gold Digger (fixtures/gd/queue).
// F07: bước Claude (đang xem, plan đạt → Mở Studio, cần xem, chưa đăng nhập → Cài đặt, job cũ → Lên plan).
// Ảnh: queue-<rộng>-<theme>-<ngôn ngữ>.png, queue-claude-*, queue-review-*, queue-login-*, queue-done-*, queue-error-*,
// queue-empty-* trong web/test-results/shots/.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES } from './helpers.js';
import { queueScene, subsRunning, withError, claudeRunning, claudeDone, claudeExported, claudeReview, claudeLogin, DONE_STATE, DONE_JOB, DONE_LOGS } from './queue-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const detail = (page) => page.locator('.qd');
// F15: tập mặc định là Lưới; các kiểm tra theo hàng (4 chấm) chuyển sang Bảng
const asTable = (page) => detail(page).getByRole('radio', { name: 'Bảng' }).click();

test('đang chạy: job mới trên cùng, chấm tiến độ, ETA, log lọc theo tập', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES], jobs: queueScene() });
  await gotoReady(page, '#/queue');
  await expect(page.locator('.qjob')).toHaveCount(2);
  await expect(page.locator('.qjob').first()).toContainText('Batch04');
  await expect(page.locator('.qjob').first()).toHaveAttribute('data-trail', 'live');
  await expect(page).toHaveURL(/#\/queue\/2026-11-03_GD_b04$/);
  await expect(detail(page).locator('.qd__batch')).toHaveText('Batch04');
  await expect(detail(page).locator('.badge')).toContainText('Đang chạy');
  await expect(detail(page).locator('.qtime')).toContainText('còn ~2 phút');
  // Lưới: ô E3 đang chạy 42%, bảng chặng có Frame đang chạy, dòng "Đang làm"
  await expect(detail(page).locator('.qtile[data-key="E3"]')).toHaveAttribute('data-status', 'running');
  await expect(detail(page).locator('.qtile[data-key="E3"] .qtile__pct')).toHaveText('42%');
  await expect(detail(page).locator('.qstage[data-step="frame"]')).toHaveAttribute('data-status', 'running');
  await expect(detail(page).locator('.qlive')).toContainText('E3');
  await asTable(page);
  // E3 đang cắt frame 42%; tập chỉ đọc chữ không có Đo/Frame; Claude chờ máy xong
  const e3 = detail(page).locator('tr[data-key="E3"]');
  await expect(e3.locator('.step-dot.is-running')).toContainText('42%');
  await expect(e3.locator('.step-dot').first()).toHaveClass(/is-done/);
  await expect(detail(page).locator('tr[data-key="E5"] .step-dot.is-na')).toHaveCount(2);
  await expect(detail(page).locator('tr[data-key="E5"]')).toContainText('chỉ đọc chữ');
  await expect(detail(page).locator('tr[data-key="E5"] .step-dot').last()).toHaveClass(/is-pending/);
  await expect(detail(page).locator('.qlive')).not.toContainText('Claude');
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'running');

  // Log mở sẵn (F15)
  await expect(page.locator('.qlog__line').last()).toContainText('E3');
  await detail(page).locator('tr[data-key="E1"]').click();
  await expect(page.locator('.qlog__filter')).toContainText('E1');
  const eps = await page.locator('.qlog__ep').allTextContents();
  expect(new Set(eps)).toEqual(new Set(['E1']));
  await page.locator('.qlog__filter').click();
  await expect(page.locator('.qlog__filter')).toHaveCount(0);
  expect(await page.locator('.qlog__ep').allTextContents()).toContain('·');

  // Chọn job cũ: chi tiết + Inspector + địa chỉ đổi theo
  await page.locator('.qjob').nth(1).click();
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
  await expect(detail(page).locator('.qtile[data-key="E4"]')).toHaveAttribute('data-status', 'error');
  await asTable(page);
  await expect(detail(page).locator('tr[data-key="E4"] .step-dot.is-error')).toHaveCount(1);
  await expect(detail(page).locator('.qd__errs')).toContainText('1 lỗi');
  await expect(page.locator('#inspector .item.is-err')).toContainText('moov atom not found');
  await expect(page.locator('.top__dot')).toHaveAttribute('data-state', 'error');
  await detail(page).getByRole('button', { name: 'Chạy lại bước lỗi' }).click();
  expect(jobActions).toEqual([{ id: '2026-11-03_GD_b01', action: 'retry' }]);
});

test('F07 Claude đang chạy: tập đang xem, chấm không có %, log của Claude', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeRunning()] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('.qlive')).toHaveText('Claude đang xem E3…');
  await expect(detail(page).locator('.qstage[data-step="claude"]')).toHaveAttribute('data-status', 'running');
  await asTable(page);
  const e3 = detail(page).locator('tr[data-key="E3"] .step-dot').last();
  await expect(e3).toHaveClass(/is-running/);
  await expect(e3.locator('.step-dot__pct')).toBeEmpty();
  await expect(detail(page).locator('tr[data-key="E1"] .step-dot').last()).toHaveClass(/is-done/);
  await expect(page.locator('.qlog__line').last()).toContainText('Claude xem sheet');
  await expect(page.locator('.qlog__line').last()).toContainText('E3_1.jpg');
});

test('F07 plan đạt: Mở Studio, Inspector bước Claude', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeDone()] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('.badge')).toContainText('Plan xong');
  await expect(detail(page).locator('.alert')).toHaveCount(0);
  await expect(page.locator('#inspector')).toContainText('1 lần');
  await expect(page.locator('#inspector')).toContainText('/build');
  await detail(page).getByRole('button', { name: 'Mở Studio' }).click();
  await expect(page).toHaveURL(/#\/studio\/2026-11-03_GD_b01$/);
});

test('tự xuất: nút Mở folder xuất gọi reveal đúng thư mục; xuất lỗi thì nhắc mở Studio', async ({ page }) => {
  const exported = claudeExported();
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [exported] });
  const reveals = [];
  await page.route('**/api/results/*/export/reveal', (route) => {
    reveals.push(route.request().postDataJSON());
    route.fulfill({ json: { ok: true } });
  });
  await gotoReady(page, '#/queue');
  await detail(page).getByRole('button', { name: 'Mở folder xuất' }).click();
  await expect.poll(() => reveals).toEqual([{ dir: exported.job.outDir }]);

  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeExported({ error: 'SUBS_MISSING' })] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('.alert')).toContainText('Chưa tự xuất được file dựng');
  await expect(detail(page).locator('.alert')).toContainText('SUBS_MISSING');
  await expect(detail(page).getByRole('button', { name: 'Mở folder xuất' })).toHaveCount(0);
});

test('F07 cần xem: liệt kê lỗi validator, chạy lại Claude', async ({ page }) => {
  const { jobActions } = await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeReview()] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('.badge')).toContainText('Cần xem');
  const notice = detail(page).locator('.alert--warn');
  await expect(notice).toContainText('Plan còn 5 lỗi');
  await expect(notice).toContainText('body chỉ được đi tới');
  await expect(notice.locator('li')).toHaveCount(5);
  await expect(page.locator('#inspector')).toContainText('2 lần (có sửa)');
  await expect(detail(page).getByRole('button', { name: 'Mở Studio' })).toBeVisible();
  await detail(page).getByRole('button', { name: 'Chạy lại Claude' }).click();
  expect(jobActions).toEqual([{ id: '2026-11-03_GD_b01', action: 'retry' }]);
});

// Claude tự dừng (PLAN_FAIL): chưa có plan nên không có lỗi validator nào để đếm
const claudeStopped = () => {
  const job = claudeReview();
  job.result = { ...job.result, reason: 'không có quyền ghi vào .dramacut', errors: [] };
  return job;
};

test('F07 Claude dừng giữa chừng: báo lý do, không ghi "còn 0 lỗi"', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeStopped()] });
  await gotoReady(page, '#/queue');
  const notice = detail(page).locator('.alert--warn');
  await expect(notice).toContainText('Claude dừng giữa chừng');
  await expect(notice).toContainText('không có quyền ghi vào .dramacut');
  await expect(notice).not.toContainText('0 lỗi');
});

test('F07 chưa đăng nhập: hướng dẫn + Mở Cài đặt', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [claudeLogin()] });
  await gotoReady(page, '#/queue');
  const notice = detail(page).locator('.alert--err');
  await expect(notice).toContainText('claude auth login');
  await expect(page.locator('#inspector .item.is-err')).toContainText('Claude');
  await expect(detail(page).locator('.qd__errs')).toContainText('1 lỗi');
  await notice.getByRole('button', { name: 'Mở Cài đặt' }).click();
  await expect(page).toHaveURL(/#\/settings$/);
});

test('F07 job phân tích trước F07: nút Lên plan với Claude', async ({ page }) => {
  const { jobActions } = await withPrefs(page, {}, { series: [GD_SERIES], jobs: [{ state: DONE_STATE, job: DONE_JOB, logs: DONE_LOGS }] });
  await gotoReady(page, '#/queue');
  await expect(detail(page).locator('.badge')).toContainText('Đã phân tích');
  await detail(page).getByRole('button', { name: 'Lên plan với Claude' }).click();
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
  // Inspector vẽ lại khi chi tiết phim tải xong (thước tập): chờ xong rồi mới mở menu, không thì menu bị thay giữa chừng
  await page.locator('.lib-insp .ruler__seg').first().waitFor();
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
  await page.locator(jobs.length ? '.qtile' : '.empty__title').first().waitFor();
  // Log mở sẵn (F15); log=false: thu gọn để ảnh thấy hết lưới tập
  if (!log && jobs.length) await page.locator('.qlog__head .btn[aria-expanded="true"]').click();
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `queue-stopped-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, jobs: [claudeStopped()], log: false }));
    }
  }
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `queue-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, jobs: queueScene(), log: false }));
    }
  }
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `queue-claude-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, jobs: [claudeRunning()] }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    for (const [scene, make] of [['review', claudeReview], ['login', claudeLogin]]) {
      const name = `queue-${scene}-1440-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width: 1440, theme, lang, name, jobs: [make()], log: false }));
    }
  }
  for (const lang of ['vi', 'ko', 'en']) {
    for (const width of WIDTHS) {
      const name = `queue-exported-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, jobs: [claudeExported()], log: false }));
    }
    const failed = `queue-export-failed-1440-${theme}-${lang}`;
    test(failed, ({ page }) => shoot(page, { width: 1440, theme, lang, name: failed, jobs: [claudeExported({ error: 'SUBS_MISSING' })], log: false }));
  }
  test(`queue-done-1440-${theme}-vi`, ({ page }) => shoot(page, { width: 1440, theme, lang: 'vi', name: `queue-done-1440-${theme}-vi`, jobs: [claudeDone()] }));
  test(`queue-error-1440-${theme}-vi`, ({ page }) => shoot(page, { width: 1440, theme, lang: 'vi', name: `queue-error-1440-${theme}-vi`, jobs: [withError()] }));
  test(`queue-empty-1440-${theme}-vi`, ({ page }) => shoot(page, { width: 1440, theme, lang: 'vi', name: `queue-empty-1440-${theme}-vi`, jobs: [] }));
}

// F18: chặng Dịch sub (5 chặng) khi job chọn ngôn ngữ sub
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `queue-subs-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        await shoot(page, { width, theme, lang, name, jobs: [subsRunning()] });
        await expect(page.locator('.qstage[data-step="subs"]')).toBeVisible();
        await expect(page.locator('.qlive')).toContainText('63%');
      });
    }
  }
}
