// Wizard bước 2–4 (F05): đi hết các bước bằng chuột/bàn phím, khóa bước khi dữ liệu sai, nháp qua reload,
// chế độ chỉ xuất hook, tạo job (POST /api/jobs giả tính bằng hàm thật của server). Dữ liệu: Gold Digger thật.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, QUOTAS, GD_SERIES, draftAt, seedDraft } from './helpers.js';

const next = (page) => page.locator('.wiz-foot').getByRole('button').last();

test('đi hết 4 bước và tạo job', async ({ page }) => {
  const { jobPosts } = await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/wizard/gd');
  // Gold Digger có cảnh báo (fps, SRT lệch) nên mở ở bước 1
  await expect(page.locator('.steps__item.is-current')).toContainText('Nguồn');
  await next(page).click();

  // Bước 2: body mặc định nửa đầu (34 tập dùng được → E1–E16), hook trống → loại B chưa có khoảng: khóa
  await expect(page.locator('.ep-strip__cell')).toHaveCount(34);
  await expect(page.locator('.ep-lane').first()).toContainText('E1–E16');
  await expect(page.locator('.wiz-foot__errors')).toContainText('khoảng tập hook trả phí');
  await expect(next(page)).toBeDisabled();
  await expect(page.locator('.steps__btn').nth(2)).toBeDisabled();

  // Kéo trên làn hook từ E20 tới E25
  const track = page.locator('.range-dual--hook .range-dual__track');
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  const x = (i) => box.x + ((i + 0.5) / 34) * box.width;
  await page.mouse.move(x(20), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x(25), box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.ep-lane').nth(1)).toContainText('E20–E25');
  // Bàn phím: tay nắm cuối lùi một tập
  await page.locator('.range-dual--hook .range-dual__handle').nth(1).press('ArrowLeft');
  await expect(page.locator('.ep-lane').nth(1)).toContainText('E20–E24');
  await expect(page.locator('.ep-strip__cell.is-hook')).toHaveCount(5);
  await next(page).click();

  // Bước 3: chỉ tiêu 4 → 2/1/1, mỗi loại một body (B1 A, B2 B, B3 C); tăng lên 6 → 2/2/2, vẫn 3 body
  await expect(page.locator('.req-legend')).toContainText('2');
  await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
  await page.getByRole('spinbutton', { name: 'Số video' }).first().fill('6');
  await page.getByRole('spinbutton', { name: 'Số video' }).first().press('Tab');
  await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
  await expect(page.locator('.donut__count')).toHaveText('6');
  await expect(page.locator('.body-time').nth(0)).toHaveValue('3:45');
  await expect(page.locator('.body-time').nth(1)).toHaveValue('4:15');
  // Donut: mốc A|B sang phải một video → A3 B1 C2, số video body A / B đi theo
  await page.locator('.donut__knob').first().press('ArrowRight');
  await expect(page.locator('.req-legend li').nth(0)).toContainText('3');
  await expect(page.locator('.req-legend li').nth(1)).toContainText('1');
  await expect(page.locator('.body-table tbody tr').nth(0).locator('.stepper__input')).toHaveValue('3');
  await expect(page.locator('.body-table tbody tr').nth(1).locator('.stepper__input')).toHaveValue('1');
  await page.locator('.donut__knob').first().press('ArrowLeft');
  // Sub một dòng 24 ký tự: xem trước tách thành nhiều cue, không dòng nào quá 24
  await page.getByRole('radio', { name: '1 dòng' }).click();
  await page.getByRole('spinbutton', { name: 'Ký tự mỗi dòng' }).fill('24');
  await page.getByRole('spinbutton', { name: 'Ký tự mỗi dòng' }).press('Tab');
  const lens = await page.locator('.sub-preview__len').allTextContents();
  expect(lens.length).toBeGreaterThan(2);
  expect(Math.max(...lens.map(Number))).toBeLessThanOrEqual(24);
  await next(page).click();

  // Bước 4: ước tính + cảnh báo thật (E1–E5 23.976 → Interpret), thư mục Batch04
  await expect(page.locator('.review-out')).toContainText('GD_Batch04');
  await expect(page.locator('.review-warns')).toContainText('Interpret Footage');
  await expect(page.locator('.review-estimate')).toContainText('phút');
  await next(page).click();
  await expect(page).toHaveURL(/#\/queue\/2026-11-03_GD_b04$/);
  expect(jobPosts).toHaveLength(1);
  expect(jobPosts[0]).toMatchObject({ seriesId: 'gd', mode: 'full', count: 6, ratio: { A: 2, B: 2, C: 2 }, bodyRange: ['E1', 'E16'], hookRange: ['E20', 'E24'], sub: { maxChars: 24, singleLine: true } });
  expect(jobPosts[0].bodies.map((b) => `${b.name}:${b.type}${b.outputs}`)).toEqual(['B1:A2', 'B2:B2', 'B3:C2']);
  expect(jobPosts[0].step).toBeUndefined();
  // Tạo xong thì xóa nháp
  expect(await page.evaluate(() => localStorage.getItem('dramacut.wizardDraft.gd'))).toBeNull();
});

test('nháp tự lưu: reload vẫn ở bước 3 với số video đã đổi', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await seedDraft(page, draftAt('request'));
  await gotoReady(page, '#/wizard/gd');
  await expect(page.locator('.steps__item.is-current')).toContainText('Yêu cầu');
  await page.getByRole('spinbutton', { name: 'Số video' }).first().fill('10');
  await page.getByRole('spinbutton', { name: 'Số video' }).first().press('Tab');
  await page.reload();
  await page.locator('.donut').waitFor();
  await expect(page.locator('.donut__count')).toHaveText('10');
  await expect(page.locator('.req-legend li').nth(0)).toContainText('4');
  // Bấm thanh bước quay lại bước 2, dữ liệu giữ nguyên
  await page.locator('.steps__btn').nth(1).click();
  await expect(page.locator('.ep-lane').nth(1)).toContainText('E20–E25');
});

test('chỉ xuất hook: không có body, không có loại C, thư mục Hooks', async ({ page }) => {
  const { jobPosts } = await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await seedDraft(page, draftAt('request'));
  await gotoReady(page, '#/wizard/gd');
  await page.getByRole('radio', { name: 'Chỉ xuất hook' }).click();
  await expect(page.locator('.body-table')).toHaveCount(0);
  await expect(page.locator('.req-legend li')).toHaveCount(2);
  await next(page).click();
  await expect(page.locator('.review-out')).toContainText('GD_Hooks01');
  await next(page).click();
  await expect(page).toHaveURL(/#\/queue\/2026-11-03_GD_h01$/);
  expect(jobPosts[0]).toMatchObject({ mode: 'hooks', count: 4, ratio: { A: 3, B: 1, C: 0 }, bodies: [] });
});
