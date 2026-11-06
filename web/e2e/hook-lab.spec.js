// S5 Hook Lab (F10): Kanban từ hooks.json thật (JEM Batch02 + GD Batch03), kéo thả và ⌥←/→ lưu trạng thái (reload
// vẫn còn), copy prompt đúng nguyên văn, lọc có số đếm, chọn lại frame ảnh ref ±3s, A/B: player + loại cảnh.
// Ảnh: hooks-<rộng>-<theme>-<ngôn ngữ>.png, hooks-ab-1440-*, hooks-pick-1440-*, hooks-drag-1440-* trong web/test-results/shots/.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, JEM_SERIES } from './helpers.js';
import { mockHooks, hookScene, JEM_PROMPT, JEM_JOB } from './hook-lab-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const lane = (page, status) => page.locator(`.hl-lane[data-status="${status}"]`);
const card = (page, key) => page.locator(`.hl-card[data-key="${key}"]`);

async function open(page, { prefs = {}, scene } = {}) {
  await withPrefs(page, { quotas: QUOTAS, ...prefs }, { series: [GD_SERIES, JEM_SERIES] });
  const mock = await mockHooks(page, scene);
  await gotoReady(page, '#/hooks');
  await page.locator('.hl-card').first().waitFor();
  return mock;
}

test('Kanban: 3 cột theo trạng thái, thẻ đầu được chọn, Inspector brief C', async ({ page }) => {
  await open(page);
  await expect(lane(page, 'idea').locator('.hl-card')).toHaveCount(5);
  await expect(lane(page, 'gen').locator('.hl-card')).toHaveCount(2);
  await expect(lane(page, 'done').locator('.hl-card')).toHaveCount(1);
  await expect(page.locator('.sheet__count')).toHaveText('8');
  // Job mới nhất trước: JEM a1 là thẻ đầu, Inspector mở nó
  await expect(lane(page, 'idea').locator('.hl-card').first()).toHaveAttribute('data-key', `${JEM_JOB.jobId}/a1`);
  await card(page, `${JEM_JOB.jobId}/c1`).click();
  const insp = page.locator('#inspector');
  await expect(insp.locator('.hl-insp__title')).toHaveText('Mặt nạ bạc rơi trên giường Beta King');
  await expect(insp.locator('.hl-beats__row')).toHaveCount(5);
  await expect(insp.locator('.hl-beats__t').first()).toHaveText('0–2s');
  await expect(insp.locator('.hl-ref')).toHaveCount(6);
  await expect(insp.locator('.hl-ref[data-exported="true"]')).toHaveCount(2);
});

test('copy prompt đúng nguyên văn', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await card(page, `${JEM_JOB.jobId}/c1`).click();
  await page.locator('#inspector .lib-insp__section', { hasText: 'Prompt' }).getByRole('button', { name: 'Sao chép' }).click();
  await expect(page.locator('.toast')).toContainText('Đã sao chép prompt');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(JEM_PROMPT);
});

test('kéo thẻ sang cột khác: lưu trạng thái, reload vẫn còn', async ({ page }) => {
  const { calls } = await open(page);
  const from = card(page, `${JEM_JOB.jobId}/a1`);
  const to = lane(page, 'done');
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 40, a.y + 30, { steps: 4 });
  await expect(page.locator('.hl-card--ghost')).toHaveCount(1);
  await page.mouse.move(b.x + b.width / 2, b.y + 200, { steps: 8 });
  await expect(to).toHaveAttribute('data-drop', '');
  await page.mouse.up();
  await expect(page.locator('.hl-card--ghost')).toHaveCount(0);
  await expect(lane(page, 'done').locator(`.hl-card[data-key="${JEM_JOB.jobId}/a1"]`)).toHaveCount(1);
  expect(calls).toContainEqual({ method: 'PUT', jobId: JEM_JOB.jobId, sub: 'a1', body: { status: 'done', order: expect.any(Number) } });

  await page.reload();
  await page.locator('.hl-card').first().waitFor();
  await expect(lane(page, 'done').locator(`.hl-card[data-key="${JEM_JOB.jobId}/a1"]`)).toHaveCount(1);
});

test('bàn phím: ⌥→ chuyển cột, ↓ đi trong cột, Inspector đổi trạng thái + đã dùng', async ({ page }) => {
  const { calls } = await open(page);
  const key = `${JEM_JOB.jobId}/a1`;
  await card(page, key).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(lane(page, 'gen').locator(`.hl-card[data-key="${key}"]`)).toHaveCount(1);
  await expect(card(page, key)).toBeFocused();
  // Chuyển cột kèm thứ tự mới trong cột (F12): thẻ a1 PUT status + order, thẻ khác chỉ order
  expect(calls.find((c) => c.method === 'PUT' && c.sub === 'a1')).toMatchObject({ body: { status: 'gen', order: expect.any(Number) } });
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.hl-card[aria-selected="true"]')).not.toHaveAttribute('data-key', key);

  await card(page, key).click();
  const insp = page.locator('#inspector');
  await insp.getByRole('radio', { name: 'Xong' }).click();
  await expect(lane(page, 'done').locator(`.hl-card[data-key="${key}"]`)).toHaveCount(1);
  await insp.getByRole('switch').click();
  await expect(card(page, key)).toHaveAttribute('data-used', 'true');
  expect(calls.at(-1)).toMatchObject({ body: { used: true } });
});

test('lọc Loại C + Mức độ có số đếm, Xóa lọc', async ({ page }) => {
  await open(page);
  await page.locator('.facet__trigger', { hasText: 'Loại' }).click();
  const typePanel = page.locator('.facet__panel:popover-open');
  await expect(typePanel.locator('.facet__option', { hasText: 'C · hook AI' }).locator('.facet__count')).toHaveText('3');
  await typePanel.locator('.facet__option', { hasText: 'C · hook AI' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hl-card')).toHaveCount(3);
  await expect(page.locator('.toolbar__count')).toHaveText('3 / 8');
  await page.locator('.facet__trigger', { hasText: 'Mức độ' }).click();
  await page.locator('.facet__panel:popover-open .facet__option', { hasText: 'Very hot' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hl-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Xóa lọc' }).click();
  await expect(page.locator('.hl-card')).toHaveCount(8);
});

test('chọn lại frame ảnh ref: ±3s, từng frame, xuất PNG', async ({ page }) => {
  const { calls } = await open(page);
  await card(page, `${JEM_JOB.jobId}/c1`).click();
  await page.locator('#inspector .hl-ref').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.hl-pick__stamp')).toHaveText('E2 @ 64s');
  const range = dialog.locator('.hl-pick__range');
  await expect(range).toHaveAttribute('min', '61');
  await expect(range).toHaveAttribute('max', '67');
  await range.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(dialog.locator('.hl-pick__delta')).toHaveText('+0.5s');
  await dialog.getByRole('button', { name: 'Xuất PNG' }).click();
  await expect(dialog).toHaveCount(0);
  expect(calls.at(-1)).toMatchObject({ method: 'POST', sub: 'refs', body: { hookId: 'c1', index: 0 } });
  expect(calls.at(-1).body.t).toBeCloseTo(64.5, 3);
  await expect(page.locator('.toast')).toContainText('JEM_Batch02/_Refs');
  await expect(page.locator('#inspector .hl-ref').first().locator('.hl-ref__at')).toHaveText('E2 @ 64.5');
});

test('A/B: player đoạn nguồn, loại cảnh đoán được rồi chọn lại, mở Studio đúng creative', async ({ page }) => {
  const { calls } = await open(page);
  const insp = page.locator('#inspector');
  await expect(insp.locator('.hl-player__src')).toHaveText('E9 @ 79.85–106.86');
  await expect(insp.locator('.hl-guess')).toBeVisible();
  await insp.locator('.menu-select__trigger').click();
  await page.locator('.menu-select__option', { hasText: 'Cứu người / đỡ đòn' }).click();
  expect(calls.at(-1)).toMatchObject({ method: 'PUT', sub: 'a1', body: { scene: 'rescue' } });
  await expect(insp.locator('.hl-guess')).toHaveCount(0);
  await expect(card(page, `${JEM_JOB.jobId}/a1`).locator('.hl-card__scene')).toHaveText('Cứu người / đỡ đòn');
  await insp.getByRole('button', { name: 'Mở creative trong Studio' }).click();
  await expect(page).toHaveURL(new RegExp(`#/studio/${JEM_JOB.jobId}`));
});

test('ghi tài liệu hook: khóa khi batch chưa xuất', async ({ page }) => {
  await open(page);
  await card(page, '2026-11-03_GD_b03/c1').click();
  await expect(page.locator('#inspector').getByRole('button', { name: 'Ghi tài liệu hook' })).toBeDisabled();
  await card(page, `${JEM_JOB.jobId}/c1`).click();
  await page.locator('#inspector').getByRole('button', { name: 'Ghi tài liệu hook vào batch' }).click();
  await expect(page.locator('.toast')).toContainText('Đã ghi 3 file tài liệu hook vào JEM_Batch02');
});

test('trống: chưa có job nào có hook', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await mockHooks(page, { jobs: [], hooks: [] });
  await gotoReady(page, '#/hooks');
  await expect(page.locator('.empty__title')).toHaveText('Chưa có brief hook');
});

async function shoot(page, { width, theme, lang, name, select, after }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { prefs: { theme, lang } });
  if (select) await card(page, select).click();
  await page.locator('.hl-card img').first().evaluate((img) => img.complete || new Promise((r) => img.addEventListener('load', r, { once: true })));
  if (after) await after(page);
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `hooks-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name, select: `${JEM_JOB.jobId}/c1` }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    test(`hooks-ab-1440-${theme}-${lang}`, ({ page }) => shoot(page, { width: 1440, theme, lang, name: `hooks-ab-1440-${theme}-${lang}` }));
    test(`hooks-pick-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `hooks-pick-1440-${theme}-${lang}`, select: `${JEM_JOB.jobId}/c1`,
      after: async (p) => {
        await p.locator('#inspector .hl-ref').nth(2).click();
        await p.locator('.hl-pick__img').evaluate((img) => img.complete || new Promise((r) => img.addEventListener('load', r, { once: true })));
      },
    }));
  }
  test(`hooks-drag-1440-${theme}-vi`, ({ page }) => shoot(page, {
    width: 1440, theme, lang: 'vi', name: `hooks-drag-1440-${theme}-vi`,
    after: async (p) => {
      const a = await card(p, `${JEM_JOB.jobId}/b2`).boundingBox();
      const b = await lane(p, 'gen').boundingBox();
      await p.mouse.move(a.x + 60, a.y + 20);
      await p.mouse.down();
      await p.mouse.move(b.x + 80, b.y + 260, { steps: 6 });
    },
  }));
}

test('hooks-1440 không chọn bộ lọc vẫn đủ 8 thẻ trên dữ liệu thật (không bảng làm dở)', async ({ page }) => {
  await open(page, { scene: hookScene({ working: false }) });
  await expect(lane(page, 'idea').locator('.hl-card')).toHaveCount(8);
});

test('F12: ⌥↑ / ⌥↓ đổi thứ tự trong cột, lưu order', async ({ page }) => {
  const { calls } = await open(page);
  const first = page.locator('.hl-lane[data-status="idea"] .hl-card').first();
  const key = await first.getAttribute('data-key');
  await first.focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(page.locator('.hl-lane[data-status="idea"] .hl-card').nth(1)).toHaveAttribute('data-key', key);
  expect(calls.some((c) => c.method === 'PUT' && `${c.jobId}/${c.sub}` === key && c.body.order === 20)).toBe(true);
});


test('F13 Kanban: kéo hiện khe thả đúng cỡ thẻ trong cột đích, thu gọn / mở cột', async ({ page }) => {
  await open(page);
  const lanes = page.locator('.hl-lane');
  const card = page.locator('.hl-card').first();
  const box = await card.boundingBox();
  const target = await lanes.nth(1).boundingBox();
  await page.mouse.move(box.x + 40, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 60, { steps: 4 });
  await page.mouse.move(target.x + target.width / 2, target.y + 120, { steps: 8 });
  const slot = lanes.nth(1).locator('.hl-slot');
  await expect(slot).toHaveCount(1);
  expect(Math.round((await slot.boundingBox()).height)).toBe(Math.round(box.height));
  await expect(lanes.nth(1)).toHaveAttribute('data-drop', '');
  // Thả ngoài mọi cột: không đổi gì, khe biến mất
  await page.mouse.move(target.x + target.width / 2, 20, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.hl-slot')).toHaveCount(0);
  await expect(page.locator('.hl-card--ghost')).toHaveCount(0);

  const fold = lanes.nth(2).getByRole('button', { name: 'Thu gọn / mở cột' });
  await fold.click();
  await expect(lanes.nth(2)).toHaveAttribute('data-collapsed', '');
  // Cột co lại có chuyển động: đo khi đã đứng yên
  await expect.poll(async () => Math.round((await lanes.nth(2).boundingBox()).width)).toBe(44);
  await fold.click();
  await expect(lanes.nth(2)).not.toHaveAttribute('data-collapsed', '');
});

test('F13 đợt 2: gợi ý phím nằm cùng hàng sau "Mức độ"; thẻ vào Xong → pet ăn mừng + toast, giảm chuyển động chỉ toast', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await page.keyboard.press(']');
  const hint = page.locator('.hl-keyhint');
  await expect(hint).toBeVisible();
  const [h, tag] = await Promise.all([hint.boundingBox(), page.locator('.facet', { hasText: 'Mức độ' }).boundingBox()]);
  expect(Math.abs((h.y + h.height / 2) - (tag.y + tag.height / 2))).toBeLessThanOrEqual(4);
  expect(h.x).toBeGreaterThanOrEqual(tag.x + tag.width + 16);
  await expect(page.locator('.hl-keys')).toHaveCount(0);

  const key = `${JEM_JOB.jobId}/a1`;
  await card(page, key).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+ArrowRight');
  await expect(lane(page, 'done').locator(`.hl-card[data-key="${key}"]`)).toHaveCount(1);
  await expect(page.locator('.cheer')).toHaveCount(1);
  await expect(page.locator('.cheer .cheer__pet')).toHaveCount(4);
  await expect(page.locator('.toast')).toContainText('Xong hook');
  // Chụp lúc con đầu dừng giữa màn nói câu chúc mừng
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'web/test-results/shots/hooks-cheer-1440-light-vi.png' });
  await expect(page.locator('.cheer')).toHaveCount(0, { timeout: 6000 });

  // Giảm chuyển động: chỉ toast
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const other = page.locator('.hl-lane[data-status="idea"] .hl-card').first();
  await other.focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page.locator('.toast').last()).toContainText('Xong hook');
  await expect(page.locator('.cheer')).toHaveCount(0);
});
