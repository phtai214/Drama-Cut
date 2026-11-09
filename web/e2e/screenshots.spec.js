// Ma trận chụp (F12): 9 màn × sáng/tối × vi/ko/en; ở 1440 đủ 3 chế độ Kính/Trong/Đặc, ở 1280/1920 chế độ Kính
// = 270 ảnh (+ ảnh phần dưới) trong web/test-results/shots/. Dữ liệu thật Gold Digger / JEM (fixtures/).
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, ENV_MISSING, GD_SERIES, JEM_SERIES } from './helpers.js';
import { queueScene } from './queue-fixtures.js';
import { JOB_ID, mockStudio } from './studio-fixtures.js';
import { mockHooks } from './hook-lab-fixtures.js';
import { mockHookgen } from './hookgen-fixtures.js';
import { mockReports } from './reports-fixtures.js';

const PAGES = {
  shell: '#/library', pick: '#/wizard', wizard: '#/wizard/gd', components: '#/dev/components', settings: '#/settings',
  queue: '#/queue', studio: `#/studio/${JOB_ID}`, hooks: '#/hooks', reports: '#/reports',
};
// Màn cần server giả riêng (ngoài Thư viện / Cài đặt)
const MOCKS = { studio: mockStudio, hooks: async (page) => { await mockHooks(page); await mockHookgen(page); }, reports: mockReports };
const displaysAt = (width) => (width === 1440 ? ['glass', 'clean', 'solid'] : ['glass']);
const LONG_PAGES = ['wizard', 'components', 'settings'];
const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };

// Chờ dữ liệu phim + ảnh tải xong để ảnh chụp không bắt khung xương
async function settle(page, pageName) {
  if (pageName === 'shell') await page.locator('.lib-insp .ruler').waitFor();
  if (pageName === 'wizard') await page.locator('.map-table tbody tr').first().waitFor();
  if (pageName === 'pick') await page.locator('.pick-row').first().waitFor();
  if (pageName === 'queue') await page.locator('.qjob').first().waitFor();
  if (pageName === 'studio') await page.locator('.tl__canvas').first().waitFor();
  if (pageName === 'hooks') await page.locator('.cast__shot img').first().waitFor();
  if (pageName === 'reports') await page.locator('.dt tbody tr').first().waitFor();
  // Ảnh lazy ngoài màn hình hoặc trong cột đang ẩn không bao giờ tải: chỉ chờ ảnh đang thấy
  await page.evaluate(() => Promise.all([...document.images]
    .filter((img) => img.getClientRects().length && img.getBoundingClientRect().top < innerHeight)
    .map((img) => img.complete || new Promise((r) => { img.onload = img.onerror = r; }))));
}

for (const [pageName, hash] of Object.entries(PAGES)) {
  for (const width of WIDTHS) {
    for (const theme of ['light', 'dark']) {
      for (const lang of ['vi', 'ko', 'en']) {
        for (const display of displaysAt(width)) {
          const name = `${pageName}-${width}-${theme}-${lang}-${display}`;
          test(name, async ({ page }) => {
            await page.setViewportSize({ width, height: HEIGHT[width] });
            await page.emulateMedia({ reducedMotion: 'reduce' }); // ảnh ổn định: mesh đứng yên
            await withPrefs(page, { theme, lang, display, quotas: QUOTAS, recentSeries: [{ id: 'gd', at: '2026-11-01T08:00:00.000Z' }], recentTitles: ['Gold Digger', 'Bound to the Italian Don'] }, { series: [GD_SERIES, JEM_SERIES], jobs: pageName === 'queue' ? queueScene() : undefined });
            await MOCKS[pageName]?.(page);
            await gotoReady(page, hash);
            await settle(page, pageName);
            expect(await overflowReport(page)).toEqual([]);
            await page.screenshot({ path: `web/test-results/shots/${name}.png` });
            if (LONG_PAGES.includes(pageName)) {
              // Phần dưới của trang dài: cuộn vùng làm việc rồi chụp thêm một ảnh
              // Cài đặt (F15) cuộn trong cột nội dung, các màn khác cuộn cả vùng làm việc
              await page.evaluate(() => { for (const el of document.querySelectorAll('.shell__main, .settings__body')) el.scrollTop = el.scrollHeight; });
              await page.screenshot({ path: `web/test-results/shots/${name}-bottom.png` });
            }
          });
        }
      }
    }
  }
}

// Thiếu công cụ: lệnh cài hiện trong bảng, Inspector mở hướng dẫn
for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    const name = `settings-missing-1440-${theme}-${lang}`;
    test(name, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await withPrefs(page, { theme, lang, quotas: QUOTAS }, { env: ENV_MISSING });
      await gotoReady(page, '#/settings');
      // Chờ env-check (giả) về xong: hàng Claude có lệnh cài, rồi mới chọn (bảng không dựng lại giữa chừng)
      const claudeRow = page.locator('tr[data-tool="claude"]');
      await expect(claudeRow.locator('.set-cmd')).toBeVisible();
      await claudeRow.click();
      await expect(claudeRow).toHaveAttribute('aria-selected', 'true');
      await claudeRow.scrollIntoViewIfNeeded();
      expect(await overflowReport(page)).toEqual([]);
      await page.screenshot({ path: `web/test-results/shots/${name}.png` });
    });
  }
}

// Mục Xuất (F03b): đường dẫn có chữ Hàn để thấy cảnh báo, bật cả EDL
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `settings-output-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await withPrefs(page, { theme, lang, quotas: QUOTAS, outputRoot: '/Users/trace/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/EDL_Cuts', exportFormats: ['xml', 'edl', 'srt'] });
        await gotoReady(page, '#/settings');
        await page.locator('.set-path-value').scrollIntoViewIfNeeded();
        await page.locator('.settings__body').evaluate((el) => { el.scrollTop = el.querySelector('.set-path-value').closest('.set-section').offsetTop - el.offsetTop; });
        expect(await overflowReport(page)).toEqual([]);
        await page.screenshot({ path: `web/test-results/shots/${name}.png` });
      });
    }
  }
}

// Thư viện: trống, lọc không ra, hover card trên thước tập; Wizard: chọn tập có cảnh báo (Inspector)
for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    test(`library-empty-1440-${theme}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await withPrefs(page, { theme, lang });
      await gotoReady(page, '#/library');
      await page.locator('.empty').waitFor();
      expect(await overflowReport(page)).toEqual([]);
      await page.screenshot({ path: `web/test-results/shots/library-empty-1440-${theme}-${lang}.png` });
    });

    test(`library-hover-1280-${theme}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
      await gotoReady(page, '#/library');
      await settle(page, 'shell');
      await page.locator('.facet__trigger').nth(1).click();
      await page.locator('.ruler__seg').nth(2).hover();
      await page.locator('.hover-card img').waitFor();
      expect(await overflowReport(page)).toEqual([]);
      await page.screenshot({ path: `web/test-results/shots/library-hover-1280-${theme}-${lang}.png` });
    });

    test(`wizard-episode-1920-${theme}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
      await gotoReady(page, '#/wizard/gd');
      await settle(page, 'wizard');
      await page.locator('tr[data-key="2_A.mp4"] .map-file').click();
      await page.locator('.ep-insp img').waitFor();
      await page.locator('.map-table').scrollIntoViewIfNeeded();
      expect(await overflowReport(page)).toEqual([]);
      await page.screenshot({ path: `web/test-results/shots/wizard-episode-1920-${theme}-${lang}.png` });
    });
  }
}

// Hộp thoại Thêm series: danh sách gợi ý đang mở (gõ "i") và sau khi chọn (folder + luật body)
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `add-series-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await withPrefs(page, { theme, lang, quotas: QUOTAS, recentTitles: ["Dragon Girl's New Choice"] }, { series: [GD_SERIES] });
        await gotoReady(page, '#/library');
        await settle(page, 'shell');
        await page.keyboard.press('n');
        const combo = page.getByRole('combobox');
        await combo.pressSequentially('i');
        await page.locator('.combo__option').nth(1).waitFor();
        expect(await overflowReport(page)).toEqual([]);
        await page.screenshot({ path: `web/test-results/shots/${name}-suggest.png` });
        await combo.fill('');
        await combo.pressSequentially('italian');
        await combo.press('Enter');
        await page.locator('.modal .segmented__item', { hasText: '10' }).click();
        await page.waitForTimeout(250); // đợi chuyển màu của nút chọn (100ms khi giảm chuyển động)
        await page.screenshot({ path: `web/test-results/shots/${name}-filled.png` });
      });
    }
  }
}
