// F20 · phim sub cứng: Wizard bước 1 (nguồn phụ đề), bước 3 (khối Xuất không SRT, không sub dịch), bước 4 (ước tính OCR)
// × 3 độ rộng × sáng/tối × vi/ko/en → web/test-results/shots/burned-<bước>-*.png. Dữ liệu Gold Digger gắn cờ sub cứng.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, draftAt, seedDraft } from './helpers.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const BURNED = {
  ...structuredClone(GD_SERIES), subSource: 'burned', subGuess: { burned: true, hits: 10, samples: 32, at: '2026-12-19T07:12:03.079Z' },
  srtDir: null, srtFiles: [], episodes: GD_SERIES.episodes.map((e) => ({ ...e, srt: null })),
};
const READY = { source: '.src-row--subs', request: '.donut', review: '.review-estimate .review-list' };

async function open(page, { step, width, theme, lang }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [BURNED] });
  await seedDraft(page, { ...draftAt(step), subLangs: ['ko'] });
  await gotoReady(page, '#/wizard/gd');
  await page.locator(READY[step]).first().waitFor();
}

for (const step of ['source', 'request', 'review']) {
  for (const width of WIDTHS) {
    for (const theme of ['light', 'dark']) {
      for (const lang of ['vi', 'ko', 'en']) {
        const name = `burned-${step}-${width}-${theme}-${lang}`;
        test(name, async ({ page }) => {
          await open(page, { step, width, theme, lang });
          if (step === 'source') {
            await expect(page.locator('.src-row--subs [aria-checked="true"]')).toHaveAttribute('data-value', 'burned');
            await expect(page.locator('.map-burned').first()).toBeVisible();
          }
          if (step === 'request') {
            // Không chip SRT, không hàng sub dịch, không khối chia dòng sub
            await expect(page.locator('.set-chip[data-f="srt"]')).toHaveCount(0);
            await expect(page.locator('[data-i18n="wizard.req.subLangs"]')).toHaveCount(0);
            await expect(page.locator('[data-i18n="wizard.req.subHint"]')).toHaveCount(0);
            await page.locator('[data-i18n="wizard.req.burnedHint"]').scrollIntoViewIfNeeded();
          }
          if (step === 'review') await expect(page.locator('.review-out__fmt')).toHaveText('XML');
          expect(await overflowReport(page)).toEqual([]);
          await page.screenshot({ path: `web/test-results/shots/${name}.png` });
        });
      }
    }
  }
}
