// Ma trận chụp: 2 trang × 3 độ rộng × sáng/tối × vi/ko/en × glass/solid = 72 ảnh trong web/test-results/shots/
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport } from './helpers.js';

const PAGES = { shell: '#/library', components: '#/dev/components' };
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
            await withPrefs(page, { theme, lang, display });
            await gotoReady(page, hash);
            expect(await overflowReport(page)).toEqual([]);
            await page.screenshot({ path: `web/test-results/shots/${name}.png` });
            if (pageName === 'components') {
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
