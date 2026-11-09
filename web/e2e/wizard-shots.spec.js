// Ảnh Wizard bước 2–4 (F05): 3 bước × 3 độ rộng × sáng/tối × vi/ko/en (+ phần dưới bước 3), chế độ chỉ xuất hook ở 1440.
// Nháp có sẵn (hook trả phí E20–E25, 6 video để thấy 2 body) → ảnh trong web/test-results/shots/wizard-<bước>-*.png
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, draftAt, seedDraft } from './helpers.js';
import { addBody, withCount } from '../src/screens/wizard/wizard-model.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const READY = { episodes: '.ep-strip__thumb', request: '.donut', review: '.review-estimate .review-list' };

async function shoot(page, { step, width, theme, lang, draft, name }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
  await seedDraft(page, draft);
  await gotoReady(page, '#/wizard/gd');
  await page.locator(READY[step]).first().waitFor();
  await page.evaluate(() => Promise.all([...document.images].filter((i) => i.getClientRects().length && i.getBoundingClientRect().top < innerHeight).map((i) => i.complete || new Promise((r) => { i.onload = i.onerror = r; }))));
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
  if (step === 'request') {
    await page.locator('.shell__main').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.screenshot({ path: `web/test-results/shots/${name}-bottom.png` });
  }
}

for (const step of ['episodes', 'request', 'review']) {
  for (const width of WIDTHS) {
    for (const theme of ['light', 'dark']) {
      for (const lang of ['vi', 'ko', 'en']) {
        const name = `wizard-${step}-${width}-${theme}-${lang}`;
        test(name, ({ page }) => shoot(page, { step, width, theme, lang, name, draft: { ...withCount(draftAt(step), 6), step } }));
      }
    }
  }
}

for (const step of ['request', 'review']) {
  for (const theme of ['light', 'dark']) {
    const name = `wizard-hooks-${step}-1440-${theme}-vi`;
    test(name, ({ page }) => shoot(page, { step, width: 1440, theme, lang: 'vi', name, draft: draftAt(step, { mode: 'hooks', ratio: { A: 2, B: 2, C: 0 }, bodies: [] }) }));
  }
}

// Nhiều body (09/11/2026): 10 video chia 3 body, bảng cuộn tới cho thấy cả 3 hàng + Thêm body; bấm Thêm → B4, Xóa → còn 3
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `wizard-bodies3-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        const base = withCount(draftAt('request'), 10);
        const draft = { ...base, step: 'request', bodies: addBody(base) };
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
        await seedDraft(page, draft);
        await gotoReady(page, '#/wizard/gd');
        await page.locator('.body-wrap').scrollIntoViewIfNeeded();
        await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
        expect(await overflowReport(page)).toEqual([]);
        await page.locator('.body-wrap').screenshot({ path: `web/test-results/shots/${name}.png` });
        if (width === 1440 && lang === 'vi') {
          await page.locator('.body-foot .btn').click();
          await expect(page.locator('.body-table tbody tr')).toHaveCount(4);
          await expect(page.locator('.body-table tbody th').last()).toHaveText('B4');
          await page.locator('.body-act .btn').last().click();
          await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
          await expect(page.locator('.body-foot__sum')).toHaveAttribute('data-off', 'false');
        }
      });
    }
  }
}
