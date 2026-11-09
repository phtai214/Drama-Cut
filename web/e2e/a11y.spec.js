// F12 · A11y: axe-core trên 7 màn × sáng/tối × Kính/Trong/Đặc với dữ liệu thật Gold Digger.
// Chặn mọi lỗi mức serious/critical (tương phản < 4.5:1, aria sai, thiếu nhãn). Ảnh không chụp ở đây (screenshots.spec).
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { withPrefs, gotoReady, QUOTAS, GD_SERIES } from './helpers.js';
import { queueScene } from './queue-fixtures.js';
import { JOB_ID, mockStudio } from './studio-fixtures.js';
import { mockHooks } from './hook-lab-fixtures.js';
import { mockHookgen } from './hookgen-fixtures.js';
import { mockReports } from './reports-fixtures.js';

const SCREENS = {
  library: { hash: '#/library' },
  wizard: { hash: `#/wizard/${GD_SERIES.id}` },
  queue: { hash: '#/queue', jobs: queueScene() },
  studio: { hash: `#/studio/${JOB_ID}`, mock: mockStudio },
  hooks: { hash: '#/hooks', mock: async (page) => { await mockHooks(page); await mockHookgen(page); } },
  reports: { hash: '#/reports', mock: mockReports },
  settings: { hash: '#/settings' },
};

async function scan(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    // Video ảo của fixture không có phụ đề: Studio vẽ sub chồng bằng DOM, không dùng <track>
    .disableRules(['video-caption'])
    .analyze();
  return violations
    .filter((v) => ['serious', 'critical'].includes(v.impact))
    .map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
}

for (const theme of ['light', 'dark']) {
  for (const display of ['glass', 'clean', 'solid']) {
    for (const [name, s] of Object.entries(SCREENS)) {
      test(`a11y ${name} ${theme} ${display}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await withPrefs(page, { theme, display, quotas: QUOTAS, editor: 'trace' }, { series: [GD_SERIES], jobs: s.jobs });
        if (s.mock) await s.mock(page);
        await gotoReady(page, s.hash);
        await page.waitForTimeout(400); // chờ vào màn (fade) xong, axe đo màu thật
        expect(await scan(page)).toEqual([]);
      });
    }
  }
}

test('a11y: palette và bảng phím tắt (màn thấp: bảng phải cuộn)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await withPrefs(page, { theme: 'dark' }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  await page.keyboard.press('ControlOrMeta+k');
  await page.waitForTimeout(300);
  expect(await scan(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Slash');
  await page.waitForTimeout(300);
  expect(await scan(page)).toEqual([]);
});
