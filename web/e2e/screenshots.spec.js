// Ma trận chụp: 3 trang × 3 độ rộng × sáng/tối × vi/ko/en × glass/solid = 108 ảnh (+ ảnh phần dưới) trong web/test-results/shots/
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, ENV_MISSING } from './helpers.js';

const PAGES = { shell: '#/library', components: '#/dev/components', settings: '#/settings' };
const LONG_PAGES = ['components', 'settings'];
const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };

for (const [pageName, hash] of Object.entries(PAGES)) {
  for (const width of WIDTHS) {
    for (const theme of ['light', 'dark']) {
      for (const lang of ['vi', 'ko', 'en']) {
        for (const display of ['glass', 'solid']) {
          const name = `${pageName}-${width}-${theme}-${lang}-${display}`;
          test(name, async ({ page }) => {
            await page.setViewportSize({ width, height: HEIGHT[width] });
            await page.emulateMedia({ reducedMotion: 'reduce' }); // ảnh ổn định: mesh đứng yên
            await withPrefs(page, { theme, lang, display, quotas: QUOTAS });
            await gotoReady(page, hash);
            expect(await overflowReport(page)).toEqual([]);
            await page.screenshot({ path: `web/test-results/shots/${name}.png` });
            if (LONG_PAGES.includes(pageName)) {
              // Phần dưới của trang dài: cuộn vùng làm việc rồi chụp thêm một ảnh
              await page.locator('.shell__main').evaluate((el) => { el.scrollTop = el.scrollHeight; });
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
      await page.locator('tr[data-tool="claude"]').click();
      await page.locator('tr[data-tool="claude"]').scrollIntoViewIfNeeded();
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
        await page.locator('.shell__main').evaluate((el) => { el.scrollTop = el.querySelector('.set-path-value').closest('.set-section').offsetTop - 24; });
        expect(await overflowReport(page)).toEqual([]);
        await page.screenshot({ path: `web/test-results/shots/${name}.png` });
      });
    }
  }
}
