// S6 Báo cáo (F11): bảng Creative mọi batch (lọc có số đếm, copy cột Scenario, CSV), chỉ tiêu ở sidebar, đặt tên
// export (xem trước → đổi → hoàn tác), quét ngược (kết quả thật 6 video GD, sửa tay vai trò, quét mới), thống kê.
// Ảnh: reports-<rộng>-<theme>-<ngôn ngữ>.png + reports-{rename,match,stats}-1440-* trong web/test-results/shots/.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, JEM_SERIES } from './helpers.js';
import { mockReports, OUTPUT_DIR, ROWS } from './reports-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const rows = (page) => page.locator('.rp-table tbody tr[data-key]');

async function open(page, hash = '#/reports', { prefs = {}, ...opts } = {}) {
  await withPrefs(page, { quotas: QUOTAS, ...prefs }, { series: [GD_SERIES, JEM_SERIES] });
  const mock = await mockReports(page, opts);
  await gotoReady(page, hash);
  return mock;
}

test('Creative: mọi batch, mới trước; lọc phim có số đếm; Inspector; chỉ tiêu sidebar', async ({ page }) => {
  await open(page);
  await expect(rows(page)).toHaveCount(14);
  await expect(page.locator('.sheet__count')).toHaveText('14');
  await expect(rows(page).first()).toContainText('GD_V7_E9-11');
  await expect(page.locator('#inspector .lib-insp__title')).toHaveText('GD_V7_E9-11');
  await expect(page.locator('#inspector .rp-insp__scenario')).toHaveText('Pay Off E8 + Time + E9');

  await page.locator('.facet__trigger', { hasText: 'Phim' }).click();
  await expect(page.locator('.facet__option', { hasText: 'Mistaken for a Gold Digger' }).locator('.facet__count')).toHaveText('8');
  await page.locator('.facet__option', { hasText: 'Mistaken for a Gold Digger' }).click();
  await page.keyboard.press('Escape');
  await expect(rows(page)).toHaveCount(8);
  await expect(page.locator('.toolbar__count')).toHaveText('8 / 14');
  await page.getByRole('button', { name: 'Xóa lọc' }).first().click();
  await expect(rows(page)).toHaveCount(14);

  // Sidebar: GD 8 creative đã giao / chỉ tiêu 4 → đủ (✓); JEM 6/6
  const quota = page.locator('.side__quota-row');
  await expect(quota.filter({ hasText: 'Gold Digger' })).toHaveAttribute('data-full', 'true');
  await expect(quota.filter({ hasText: 'Gold Digger' }).locator('.side__quota-count')).toHaveText('8/4');
  await expect(quota.filter({ hasText: "Jared's" }).locator('.side__quota-count')).toHaveText('6/6');
  await expect(quota.filter({ hasText: 'Italian Don' }).locator('.side__quota-count')).toHaveText('0/10');
});

test('copy cột Scenario đúng thứ tự đang xem + Xuất CSV đúng các dòng đã lọc', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.locator('.facet__trigger', { hasText: 'Loại' }).click();
  await page.locator('.facet__check[value="C"]').check();
  await page.keyboard.press('Escape');
  const want = ROWS.filter((r) => r.type === 'C').map((r) => r.scenario);
  await expect(rows(page)).toHaveCount(want.length);
  await page.getByRole('button', { name: 'Copy cột Scenario' }).click();
  await expect(page.locator('.toast')).toContainText(`Đã copy ${want.length} dòng scenario`);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(want.join('\n'));

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất CSV' }).click()]);
  const csv = fs.readFileSync(await download.path(), 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xFEFF);
  const lines = csv.trim().split('\r\n');
  expect(lines[0]).toBe('Phim,Output,Loại,Scenario,Body,Tập body,Hook,Hook ep,Body length,Timeline length,Cliffhanger,Batch,Ngày');
  expect(lines).toHaveLength(want.length + 1);
  expect(download.suggestedFilename()).toMatch(/^DramaCut_Creative_\d{8}\.csv$/);
});

test('đặt tên export: chọn folder → xem trước → đổi → hoàn tác', async ({ page }) => {
  const { calls } = await open(page, '#/reports/rename');
  await page.locator('.rp-rename').getByRole('button', { name: 'Chọn folder' }).first().click();
  await expect(page.locator('.rp-rename-table tbody tr[data-key]')).toHaveCount(7);
  await expect(page.locator('.rp-rename-table tbody tr').nth(5)).toContainText('video90046_hypereels_en_412s_1080x1920_trace_051126.mp4');
  await expect(page.locator('.rp-rename-table tbody tr').nth(6)).toContainText('Đã đặt tên');
  await expect(page.locator('.rp-start')).toHaveValue('90041');
  await expect(page.locator('.rp-summary')).toContainText('6 file sẽ đổi (ID 90041–90046)');
  await page.getByRole('button', { name: 'Đổi tên 6 file' }).click();
  await expect(page.locator('.toast').first()).toContainText('Đã đổi tên 6 file');
  const applied = calls.find((c) => c.path === '/rename');
  expect(applied).toMatchObject({ method: 'POST', body: { dir: OUTPUT_DIR, token: 't90041', seriesId: 'gd' } });
  // Không tự gõ ID: không gửi startId, server dùng bộ đếm hiện tại (hai cửa sổ không cấp trùng)
  expect(applied.body.startId).toBeUndefined();
  await expect(page.locator('.rp-history .item')).toHaveCount(2);
  await expect(page.locator('.rp-history .item').first()).toContainText('90041–90046');
  await page.locator('.rp-history .item').first().getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.locator('.rp-history .item').first()).toContainText('đã hoàn tác');
  expect(calls.some((c) => /\/renames\/.+\/undo$/.test(c.path))).toBe(true);
});

test('quét ngược: kết quả thật 6 video GD, sửa tay vai trò, quét mới', async ({ page }) => {
  const { calls } = await open(page, '#/reports/match');
  const results = page.locator('.mresult');
  await expect(results).toHaveCount(6);
  await expect(results.nth(0).locator('.mresult__scenario')).toHaveText('Hook AI + Time + E3');
  await expect(results.nth(1).locator('.mresult__scenario')).toHaveText('Pay Off E2.1 + Time + E1');
  await expect(results.nth(3).locator('.mresult__scenario')).toHaveText('Pay Off E3 + Time + E3');
  await results.nth(3).click();
  await expect(page.locator('#inspector .lib-insp__code')).toHaveText('90038');
  const first = page.locator('#inspector .mseg').first();
  await expect(first.locator('.mseg__src')).toContainText('E3 112.');
  await first.getByRole('button').click();
  await page.getByRole('option', { name: 'Body' }).click();
  expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: expect.stringMatching(/\/videos\/3$/), body: { roles: expect.arrayContaining(['body']) } });

  await page.locator('.rp-match').getByRole('button', { name: 'Chọn folder' }).first().click();
  await expect(page.locator('.rp-video')).toHaveCount(6);
  await page.locator('.rp-video').nth(5).locator('input').uncheck();
  await page.getByRole('button', { name: 'Quét 5 video' }).click();
  expect(calls.find((c) => c.path === '/match')).toMatchObject({ body: { seriesId: 'gd', timer: true, files: expect.any(Array) } });
  expect(calls.find((c) => c.path === '/match').body.files).toHaveLength(5);
});

test('thống kê: chỉ tiêu, theo phim, theo tuần', async ({ page }) => {
  await open(page, '#/reports/stats');
  await expect(page.locator('.qlist__row')).toHaveCount(4);
  await expect(page.locator('.qlist__row').first()).toHaveAttribute('data-full', 'true');
  await expect(page.locator('.hbars__row')).toHaveCount(2);
  await expect(page.locator('.hbars__row').first()).toContainText('Mistaken for a Gold Digger');
  await expect(page.locator('.hbars__row').first().locator('.hbars__value')).toHaveText('8');
  await expect(page.locator('.vcols__col')).toHaveCount(12);
  await expect(page.locator('.vcols__col').last()).toHaveAttribute('data-tip', /T45 · 02\/11 · A: 3 · B: 2 · C: 3/);
});

test('trống: chưa có creative', async ({ page }) => {
  await open(page, '#/reports', { scene: { rows: [], batches: [], quota: [], stats: { byFilm: [], byWeek: [] }, issues: [] } });
  await expect(page.locator('.empty__title')).toHaveText('Chưa có creative nào');
});

async function shoot(page, { width, theme, lang, name, hash = '#/reports', after }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, hash, { prefs: { theme, lang } });
  await page.locator('.rp-tab').first().waitFor();
  if (after) await after(page);
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `reports-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, after: (p) => rows(p).first().waitFor() }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    test(`reports-rename-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `reports-rename-1440-${theme}-${lang}`, hash: '#/reports/rename',
      after: async (p) => {
        await p.locator('.rp-rename .rp-pick .btn').click();
        await p.locator('.rp-rename-table tbody tr[data-key]').first().waitFor();
      },
    }));
    test(`reports-match-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `reports-match-1440-${theme}-${lang}`, hash: '#/reports/match',
      after: async (p) => {
        await p.locator('.mresult').nth(1).click();
        await p.locator('#inspector .mseg').first().waitFor();
      },
    }));
    test(`reports-stats-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `reports-stats-1440-${theme}-${lang}`, hash: '#/reports/stats', after: (p) => p.locator('.vcols__col').first().waitFor(),
    }));
  }
}
