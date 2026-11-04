// S4 Studio (F08, phần xem): danh sách B1/B2 + creative, timeline canvas, click đoạn → player nhảy đúng,
// ↑/↓ điểm cắt, đang render / thiếu libass, so sánh B1 | B2, không có id → job xong gần nhất, job lạ.
// Dữ liệu: plan Gold Digger Batch03 thật (studio-fixtures.js). Ảnh: studio-<rộng>-<theme>-<ngôn ngữ>.png,
// studio-seg-*, studio-compare-*, studio-render-* trong web/test-results/shots/.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES } from './helpers.js';
import { DONE_STATE, DONE_JOB, DONE_LOGS } from './queue-fixtures.js';
import { JOB_ID, mockStudio, studioModel } from './studio-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const MODEL = studioModel();
const tl = (name) => MODEL.timelines.find((t) => t.name === name);
const doneJob = () => ({ state: { ...structuredClone(DONE_STATE), jobId: JOB_ID, batch: 'Batch03', status: 'done' }, job: { ...structuredClone(DONE_JOB), jobId: JOB_ID }, logs: DONE_LOGS });

// Bấm vào track Body tại giây t của timeline đang mở (canvas vừa khung: x = t / len * rộng)
async function clickBodyAt(page, sec, name) {
  const canvas = page.locator('.tl__canvas').first();
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: (sec / tl(name).len) * box.width, y: 24 + 4 + 28 + 4 + 20 } });
}
const videoTime = (page) => page.locator('.pl__video').first().evaluate((v) => v.currentTime);

test('mở job: danh sách, creative đầu tiên, click đoạn → player + Inspector đúng đoạn', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await mockStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await expect(page.locator('.st-list tbody tr')).toHaveCount(4);
  await expect(page.locator('.st-list tr[aria-selected="true"]')).toContainText('GD_V7_E9-11');
  await expect(page.locator('.st-now__name')).toHaveText('GD_V7_E9-11');
  await expect(page.locator('.st-heading__job')).toContainText('Batch03');
  await expect(page.locator('#inspector')).toContainText('GD_V7_E9-11');
  await page.locator('.pl__video').first().evaluate((v) => new Promise((r) => (v.readyState >= 1 ? r() : v.addEventListener('loadedmetadata', r, { once: true }))));

  // Đoạn thứ 3 (E10): player nhảy đúng recIn, Inspector hiện tập + TC nguồn
  const seg = tl('GD_V7_E9-11').segments[2];
  await clickBodyAt(page, (seg.recIn + seg.recOut) / 2, 'GD_V7_E9-11');
  await expect(page.locator('#inspector .lib-insp__title')).toContainText(seg.label);
  await expect(page.locator('#inspector')).toContainText('#3');
  // Preview e2e chỉ dài 6s (cắt từ preview thật): player tua tới recIn, kẹp ở cuối video
  const dur = await page.locator('.pl__video').first().evaluate((v) => v.duration);
  await expect.poll(() => videoTime(page)).toBeCloseTo(Math.min(seg.recIn, dur), 1);

  // ↑: về điểm cắt trước (đầu timeline), ↓: điểm cắt đầu tiên sau 0
  await page.locator('.st-now').click();
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => videoTime(page)).toBeLessThan(0.05);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => videoTime(page)).toBeCloseTo(Math.min(tl('GD_V7_E9-11').segments[1].recIn, dur), 1);

  // Chọn B2 trong danh sách → timeline đổi, Inspector theo
  await page.locator('.st-list tr[data-key="GD_B2"]').click();
  await expect(page.locator('.st-now__name')).toHaveText('GD_B2');
  await expect(page.locator('#inspector')).toContainText('E8 · E9 · E10 · E11');
});

test('kéo tua trên thước và trên track: video chạy theo chuột, nhả ra không đổi đoạn đang chọn', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await mockStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.locator('.pl__video').first().evaluate((v) => new Promise((r) => (v.readyState >= 1 ? r() : v.addEventListener('loadedmetadata', r, { once: true }))));
  const canvas = page.locator('.tl__canvas').first();
  const box = await canvas.boundingBox();
  const len = tl('GD_V7_E9-11').len;
  const xAt = (sec) => box.x + (sec / len) * box.width;
  // Thước: nhấn là tua ngay, kéo tới giây 4; trong lúc kéo thẻ ảnh hiện theo
  await page.mouse.move(xAt(0.5), box.y + 10);
  await page.mouse.down();
  await page.mouse.move(xAt(2), box.y + 10, { steps: 4 });
  await expect(page.locator('.tl-hover')).toBeVisible();
  await page.mouse.move(xAt(4), box.y + 10, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => videoTime(page)).toBeCloseTo(4, 0);
  await expect(page.locator('.pl__time').first()).toHaveText('00:00:04:00');
  // Track Body: kéo > 4px là tua, không chọn đoạn (Inspector vẫn là timeline)
  await page.mouse.move(xAt(4), box.y + 76);
  await page.mouse.down();
  await page.mouse.move(xAt(2), box.y + 76, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => videoTime(page)).toBeCloseTo(2, 0);
  await expect(page.locator('#inspector .lib-insp__title')).toHaveText('GD_V7_E9-11');
});

test('chưa có preview: xin render, hiện tiến độ; thiếu libass → lệnh cài', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  const { posts } = await mockStudio(page, { model: studioModel({ preview: 'none' }) });
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await expect(page.locator('.pl-state__title')).toHaveText('Đang dựng preview 540p có sub…');
  expect(posts).toEqual(['GD_V7_E9-11']);

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await mockStudio(page, { model: studioModel({ preview: 'none' }), render: { status: 'error', code: 'PREVIEW_NO_LIBASS', error: 'ffmpeg with libass required', hint: 'brew install ffmpeg-full' } });
  await page.reload();
  await expect(page.locator('.pl-state.is-error')).toContainText('libass');
  await expect(page.locator('.pl-state .set-cmd__text')).toHaveText('brew install ffmpeg-full');
});

test('so sánh B1 | B2: hai player, hai timeline cùng thang', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  await mockStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.getByRole('button', { name: 'So sánh B1 | B2' }).click();
  await expect(page.locator('.deck')).toHaveCount(2);
  await expect(page.locator('.st-track-row__name')).toHaveText(['GD_B1', 'GD_B2']);
  await expect(page.getByRole('button', { name: 'Phát cả hai' })).toBeVisible();
  await page.getByRole('button', { name: 'So sánh B1 | B2' }).click();
  await expect(page.locator('.deck')).toHaveCount(1);
});

test('không có id: mở job xong gần nhất; job lạ: màn trống', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES], jobs: [doneJob()] });
  await mockStudio(page);
  await gotoReady(page, '#/studio');
  await expect(page).toHaveURL(new RegExp(`#/studio/${JOB_ID}$`));
  await expect(page.locator('.st-list tbody tr')).toHaveCount(4);
  await page.goto(`/#/studio/khong-co`);
  await expect(page.locator('.empty__title')).toHaveText('Không tìm thấy job này');
});

async function shoot(page, { width, theme, lang, name, scene = 'main' }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withPrefs(page, { theme, lang, quotas: QUOTAS }, { series: [GD_SERIES] });
  await mockStudio(page, scene === 'render' ? { model: studioModel({ preview: 'none' }) } : {});
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.locator('.tl__canvas').first().waitFor();
  if (scene !== 'render') await page.locator('.pl__video').first().evaluate((v) => new Promise((r) => (v.readyState >= 2 ? r() : v.addEventListener('loadeddata', r, { once: true }))));
  if (scene === 'seg') {
    const seg = tl('GD_V7_E9-11').segments[1];
    await clickBodyAt(page, (seg.recIn + seg.recOut) / 2, 'GD_V7_E9-11');
    await page.locator('#inspector .st-frame__img').first().evaluate((img) => img.decode());
    const canvas = page.locator('.tl__canvas').first();
    const box = await canvas.boundingBox();
    await canvas.hover({ position: { x: box.width * 0.42, y: 60 } });
    await page.locator('.tl-hover:not([hidden])').waitFor();
  }
  if (scene === 'compare') {
    await page.locator('.st-actions .btn[aria-pressed]').click();
    await expect(page.locator('.deck')).toHaveCount(2);
  }
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `studio-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  for (const scene of ['seg', 'compare', 'render']) {
    for (const width of [1280, 1440]) {
      const name = `studio-${scene}-${width}-${theme}-vi`;
      test(name, ({ page }) => shoot(page, { width, theme, lang: 'vi', name, scene }));
    }
  }
}
