// F12 · Hiệu năng: đo FPS timeline Studio khi zoom + cuộn + rê chuột liên tục (kính, mesh đang bật).
// Ghi số đo vào web/test-results/perf.json. Chỉ chặn khi rơi rất thấp (<30 fps): máy chạy test có thể đang bận.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, GD_SERIES } from './helpers.js';
import { JOB_ID, mockStudio } from './studio-fixtures.js';

test('timeline Studio giữ khung hình khi zoom, cuộn, rê chuột', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPrefs(page, { display: 'glass' }, { series: [GD_SERIES] });
  await mockStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  const canvas = page.locator('.tl__canvas').first();
  await canvas.waitFor();
  const box = await canvas.boundingBox();

  await page.evaluate(() => {
    window.__frames = [];
    const tick = (t) => {
      window.__frames.push(t);
      if (window.__frames.length < 100000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  await page.keyboard.press('ControlOrMeta+Equal');
  await page.keyboard.press('ControlOrMeta+Equal');
  while (Date.now() - t0 < 3000) {
    for (let x = 0; x < box.width; x += 24) await page.mouse.move(box.x + x, box.y + 40);
    await page.mouse.wheel(240, 0);
  }
  const { fps, worst } = await page.evaluate(() => {
    const f = window.__frames;
    const gaps = f.slice(1).map((t, i) => t - f[i]);
    return { fps: (f.length - 1) / ((f.at(-1) - f[0]) / 1000), worst: Math.max(...gaps) };
  });
  fs.mkdirSync('web/test-results', { recursive: true });
  fs.writeFileSync('web/test-results/perf.json', `${JSON.stringify({ at: new Date().toISOString(), timelineFps: Math.round(fps), worstFrameMs: Math.round(worst) }, null, 2)}\n`);
  test.info().annotations.push({ type: 'fps', description: `${Math.round(fps)} fps, khung chậm nhất ${Math.round(worst)}ms` });
  expect(fps).toBeGreaterThan(30);
});
