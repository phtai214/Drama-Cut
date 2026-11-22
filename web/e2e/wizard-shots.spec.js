// Ảnh Wizard bước 2–4 (F05): 3 bước × 3 độ rộng × sáng/tối × vi/ko/en (+ phần dưới bước 3), chế độ chỉ xuất hook ở 1440.
// Nháp có sẵn (hook trả phí E20–E25, 6 video để thấy 2 body) → ảnh trong web/test-results/shots/wizard-<bước>-*.png
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, draftAt, seedDraft } from './helpers.js';
import { withCount } from '../src/screens/wizard/wizard-model.js';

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

// Body theo loại hook (09/11/2026): 10 video → B1 A4 · B2 B3 · B3 C3; ảnh bảng body. Ở 1440 vi: Thêm body → 4 hàng,
// tỉ lệ đi theo; chọn khoảng tập cho B1; xóa → còn 3; kéo số video loại C về 0 trên vòng không có trong test (canvas)
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `wizard-bodies-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        const draft = { ...withCount(draftAt('request'), 10), step: 'request' };
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
        await seedDraft(page, draft);
        await gotoReady(page, '#/wizard/gd');
        await page.locator('.body-wrap').scrollIntoViewIfNeeded();
        await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
        await expect(page.locator('.body-table tbody tr').nth(2)).toHaveAttribute('data-type', 'C');
        expect(await overflowReport(page)).toEqual([]);
        await page.locator('.body-wrap').screenshot({ path: `web/test-results/shots/${name}.png` });
        if (width === 1440 && lang === 'vi') {
          await page.locator('.body-foot .btn').click();
          await expect(page.locator('.body-table tbody tr')).toHaveCount(4);
          await expect(page.locator('.req-legend')).toContainText('5');
          // B1: chọn tập E2 → tự lấy đến tập cuối dải miễn phí
          await page.locator('.body-table tbody tr').first().locator('.body-eps .menu-select__trigger').click();
          await page.locator('.menu-select__option', { hasText: /^E2$/ }).first().click();
          await expect(page.locator('.body-table tbody tr').first().locator('.body-eps .menu-select__trigger')).toHaveCount(2);
          await page.locator('.body-wrap').screenshot({ path: `web/test-results/shots/${name}-added.png` });
          await page.locator('.body-act .btn').nth(1).click();
          await expect(page.locator('.body-table tbody tr')).toHaveCount(3);
        }
      });
    }
  }
}

// Tập sẽ phân tích (Trace 22/11/2026): body đã kéo khoảng riêng → chỉ phân tích đúng các tập đó, phần còn lại mờ
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `wizard-scope-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        const base = { ...withCount(draftAt('review'), 6), step: 'review' };
        const draft = { ...base, bodies: base.bodies.map((b, i) => ({ ...b, range: [['E1', 'E3'], ['E5', 'E6'], ['E8', 'E9']][i] ?? ['E1', 'E2'] })) };
        await shoot(page, { step: 'review', width, theme, lang, name, draft });
        await expect(page.locator('.scope-bar__cell[data-state="skip"]').first()).toBeVisible();
        await expect(page.locator('.scope .alert')).toHaveCount(0);
        await page.locator('.review-scope').screenshot({ path: `web/test-results/shots/${name}-block.png` });
      });
    }
  }
}

// F18: Sub dịch ở bước 3 — chip JP/KR/CN trong khối Xuất, hàng "Dịch sub" trong khối Claude; bỏ hết thì hàng ẩn
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `wizard-sublangs-${width}-${theme}-${lang}`;
      test(name, async ({ page }) => {
        const draft = { ...withCount(draftAt('request'), 6), step: 'request', subLangs: ['ja', 'ko', 'zh'], subsClaude: { model: 'sonnet', effort: 'low' } };
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        // Phim có SRT tiếng Anh (quét nhận srtLang): chip EN khóa, ghi Gốc
        await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [{ ...GD_SERIES, srtLang: 'en' }] });
        await seedDraft(page, draft);
        await gotoReady(page, '#/wizard/gd');
        await expect(page.locator('.set-chip.is-source[data-lang="en"]')).toBeDisabled();
        const row = page.locator('.ctp-row[data-task="subs"]');
        await expect(row).toBeVisible();
        expect(await overflowReport(page)).toEqual([]);
        await page.locator('.ctp').screenshot({ path: `web/test-results/shots/${name}-claude.png` });
        const out = page.locator('.req-block').filter({ has: page.locator('[data-lang]') });
        await out.scrollIntoViewIfNeeded();
        await out.screenshot({ path: `web/test-results/shots/${name}-output.png` });
        if (width !== 1440 || lang !== 'vi') return;
        for (const l of ['ja', 'ko', 'zh']) await out.locator(`[data-lang="${l}"]`).click();
        await expect(row).toBeHidden();
      });
    }
  }
}
