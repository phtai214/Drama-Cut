// F15: chọn model + effort Claude từng việc (Tạo output › Yêu cầu, Xem lại, Cài đặt), nút Claude ở thanh trên,
// Thư viện (bảng lên trên, thẻ KPI bấm được + có tooltip), Studio (Home/End, popover nhắc/lỗi).
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, QUOTAS, GD_SERIES, ENV_MISSING, draftAt, seedDraft } from './helpers.js';
import { withCount } from '../src/screens/wizard/wizard-model.js';
import { JOB_ID } from './studio-fixtures.js';
import { mockEditableStudio } from './studio-edit-fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

async function openRequest(page, patch = {}) {
  const api = await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await seedDraft(page, { ...withCount(draftAt('request'), 6), step: 'request', ...patch });
  await gotoReady(page, '#/wizard/gd');
  await page.locator('.ctp').waitFor();
  return api;
}

test('Yêu cầu: 3 việc, đặt sẵn Tiết kiệm → 3 lượt, model có mô tả, effort kéo bằng phím, Xem lại có tóm tắt', async ({ page }) => {
  await openRequest(page);
  const rows = page.locator('.ctp-row:not([hidden])');
  await expect(rows.locator('.ctp-row__title')).toHaveText(['Chọn hook A/B', 'Dựng body', 'Brief hook AI']);
  await expect(page.locator('.ctp-foot')).toContainText('Chạy 1 lượt');

  await page.getByRole('radio', { name: 'Tiết kiệm' }).click();
  await expect(page.locator('.ctp-foot')).toContainText('Chạy 3 lượt');
  await expect(page.locator('.ctp-row[data-task="ai"] .menu-select__value')).toHaveText('Haiku');

  // Danh sách model: logo Claude + tên + mô tả
  await page.locator('.ctp-row[data-task="body"] .menu-select__trigger').click();
  const opts = page.locator('.menu-select__list:popover-open .menu-select__option');
  await expect(opts).toHaveCount(4);
  await expect(opts.locator('.claude-mark')).toHaveCount(4);
  await expect(opts.nth(0)).toContainText('Fable');
  await expect(opts.nth(0)).toContainText('Mạnh nhất');
  await opts.nth(1).click();
  await expect(page.locator('.ctp-custom')).toBeVisible();

  // Effort: thanh kéo gốc, → lên một nấc
  const effort = page.locator('.ctp-row[data-task="body"] .effort__input');
  await effort.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.ctp-row[data-task="body"] .effort__value')).toHaveText('Vừa');
  await expect(page.locator('.ctp-row[data-task="body"] .ctp-cost__text')).toHaveText('Tốn vừa');

  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('dramacut.wizardDraft.gd')).draft.claude);
  expect(draft).toEqual({ hooks: { model: 'sonnet', effort: 'medium' }, body: { model: 'opus', effort: 'medium' }, ai: { model: 'haiku', effort: 'medium' } });

  await page.getByRole('button', { name: /Tiếp: xem lại/ }).click();
  await expect(page.locator('.review-claude .ctp-pass')).toHaveCount(3);
  await expect(page.locator('.review-claude')).toContainText('Opus · Vừa');
});

test('Chỉ xuất hook: chỉ còn dòng Chọn hook', async ({ page }) => {
  await openRequest(page, { mode: 'hooks', ratio: { A: 2, B: 2, C: 0 }, count: 4, bodies: [] });
  await expect(page.locator('.ctp-row:not([hidden]) .ctp-row__title')).toHaveText(['Chọn hook A/B']);
});

test('Cài đặt: mặc định từng việc lưu về server', async ({ page }) => {
  const api = await withPrefs(page, {}, {});
  await gotoReady(page, '#/settings');
  await page.getByRole('radio', { name: 'Chất lượng' }).click();
  await expect.poll(() => api.state.claudeTasks?.ai).toEqual({ model: 'opus', effort: 'high' });
});

test('Nút Claude: sẵn sàng thì logo màu, bấm mở bảng chi tiết; chưa đăng nhập thì logo xám + lệnh cần chạy', async ({ page }) => {
  await withPrefs(page, {}, {});
  await gotoReady(page, '#/library');
  const trigger = page.locator('.cls-trigger');
  await expect(trigger).toHaveAttribute('data-state', 'ready');
  await expect(trigger.locator('.claude-mark')).not.toHaveAttribute('data-off');
  await trigger.click();
  const panel = page.locator('#claude-status');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Claude Code');
  await expect(panel).toContainText('Đã đăng nhập');
  await expect(panel.locator('.cls__hint')).toBeHidden();

  await withPrefs(page, {}, { env: ENV_MISSING });
  await page.reload();
  await expect(trigger).toHaveAttribute('data-state', 'login');
  await expect(trigger.locator('.claude-mark')).toHaveAttribute('data-off', '');
  await trigger.click();
  await expect(panel.locator('.cls__hint code')).toHaveText('claude auth login');
});

test('Thư viện: Tất cả phim ngay dưới KPI; mọi thẻ KPI có tooltip; Cảnh báo lọc, Tập đã phân tích sắp bảng', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const order = await page.evaluate(() => {
    const el = (s) => document.querySelector(s);
    const pos = (a, b) => Boolean(el(a).compareDocumentPosition(el(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    return [pos('.dash-kpis', '.lib-body'), pos('.lib-body', '.dash-row')];
  });
  expect(order).toEqual([true, true]);
  const kpis = page.locator('.dash-kpi');
  await expect(kpis).toHaveCount(4);
  for (let i = 0; i < 4; i++) await expect(kpis.nth(i)).toHaveAttribute('data-tip', /.+/);

  await kpis.nth(3).click();
  await expect(page.locator('.dt th[aria-sort="ascending"]')).toContainText('Tập đã phân tích');
  await kpis.nth(2).click();
  await expect(page.locator('.dt tbody tr[data-key]')).toHaveCount(1);
});

test('Studio: Home về đầu, End tới cuối timeline; nút nhắc/lỗi mở danh sách ngay dưới nút', async ({ page }) => {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  const s = await mockEditableStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.locator('.st-list tr[data-key="GD_B1"]').click();
  await expect(page.locator('.st-save')).toHaveAttribute('data-state', 'saved');
  const jump = page.getByRole('textbox', { name: 'Nhảy tới timecode' });
  await jump.fill('0:30');
  await jump.press('Enter');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('End');
  const len = (await s.results.load(JOB_ID)).timelines.find((t) => t.name === 'GD_B1').len;
  const mm = String(Math.floor(len / 60)).padStart(2, '0');
  await expect(page.locator('.pl__time').first()).toContainText(`00:${mm}:`);
  await page.keyboard.press('Home');
  await expect(page.locator('.pl__time').first()).toContainText('00:00:00:00');

  // Bỏ gần hết đoạn của B1 → body quá ngắn → nút lỗi hiện; bấm mở danh sách, có nút mở Chi tiết
  const tl = (await s.results.load(JOB_ID)).timelines.find((t) => t.name === 'GD_B1');
  const box = await page.locator('.tl__canvas').first().boundingBox();
  for (let k = 0; k < tl.pieces.length - 1; k++) {
    const cur = (await s.results.load(JOB_ID)).timelines.find((t) => t.name === 'GD_B1');
    const p = cur.pieces[0];
    const n = s.saves.length;
    await page.mouse.click(box.x + ((p.recIn + p.recOut) / 2 / cur.len) * box.width, box.y + 60);
    await page.keyboard.press('Delete');
    await expect.poll(() => s.saves.length).toBeGreaterThan(n);
  }
  const btn = page.locator('.st-errors');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('data-tip', /bấm để xem/);
  // Inspector đóng: "Xem trong Chi tiết" phải mở lại (trước F15 bấm nút lỗi như không có gì)
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press(']');
  await expect(page.locator('.shell')).toHaveAttribute('data-inspector', 'closed');
  await btn.click();
  const panel = page.locator('#st-errors-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.st-errpanel__item').first()).toBeVisible();
  await panel.getByRole('button', { name: 'Xem trong Chi tiết' }).click();
  await expect(page.locator('.shell')).toHaveAttribute('data-inspector', 'open');
  await expect(panel).toBeHidden();
});

test('Intro (?intro): logo ghép trên lớp phủ, app mờ phía sau; phím bất kỳ bỏ qua, số liệu chạy về đúng', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await page.goto('/?intro#/library');
  const overlay = page.locator('.intro');
  await expect(overlay).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'playing');
  await expect(overlay.locator('.intro__letter')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-intro');
  await expect(page.locator('.dash-kpi').nth(3).locator('.dash-kpi__num')).toHaveText(/^\d+$/);
});

test('Intro tắt được ở Cài đặt › Giao diện (chỉ lưu trên máy)', async ({ page }) => {
  await withPrefs(page, {}, {});
  await gotoReady(page, '#/settings');
  await page.getByRole('switch', { name: 'Intro khi mở app' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dramacut.prefs')).intro)).toBe(false);
});

test('Nền sao: có canvas sau khung kính, tắt ở Cài đặt thì gỡ data-sparkles; chế độ Đặc không hiện', async ({ page }) => {
  await withPrefs(page, {}, {});
  await gotoReady(page, '#/settings');
  await expect(page.locator('canvas.sparkles')).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('data-sparkles', '');
  // Bật nền sao: không còn đốm mesh hay nền poster mờ (Trace báo vệt màu sau intro)
  await expect(page.locator('.mesh')).toBeHidden();
  await expect(page.locator('.backdrop')).toBeHidden();
  await page.getByRole('switch', { name: 'Nền sao lấp lánh' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-sparkles');
  await expect(page.locator('.mesh')).toBeVisible();
  await page.getByRole('switch', { name: 'Nền sao lấp lánh' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sparkles', '');
  await page.evaluate(() => { document.documentElement.dataset.display = 'solid'; });
  await expect(page.locator('canvas.sparkles')).toBeHidden();
});
