// Studio F13: panel tabs (Thông tin / Đoạn / Sub / Đánh dấu), phím tắt trong modal, thanh công cụ timeline
// (dao cắt, nhảy timecode, marker), nhích mép ±frame. Lưu plan chạy code server thật (studio-edit-fixtures.js).
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, GD_SERIES } from './helpers.js';
import { JOB_ID } from './studio-fixtures.js';
import { mockEditableStudio } from './studio-edit-fixtures.js';

const B1 = 'GD_B1';
const BODY_Y = 24 + 4 + 28 + 4 + 20;

async function open(page) {
  await withPrefs(page, {}, { series: [GD_SERIES] });
  const s = await mockEditableStudio(page);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.locator(`.st-list tr[data-key="${B1}"]`).click();
  await expect(page.locator('.st-now__name')).toHaveText(B1);
  await expect(page.locator('.st-save')).toHaveAttribute('data-state', 'saved');
  return s;
}
const timeline = async (s) => (await s.results.load(JOB_ID)).timelines.find((t) => t.name === B1);
async function saved(page, s, n) {
  await expect.poll(() => s.saves.length).toBeGreaterThan(n);
  await expect(page.locator('.st-save')).toHaveAttribute('data-state', 'saved');
}
async function clickAt(page, t, len) {
  const box = await page.locator('.tl__canvas').first().boundingBox();
  await page.mouse.click(box.x + (t / len) * box.width, box.y + BODY_Y);
}

test('không còn bảng phím trên màn; nút Phím tắt và ? mở modal có công cụ mới', async ({ page }) => {
  // 1440 đóng inspector: thanh trên đủ chỗ cho nút Phím tắt (khung hẹp ẩn nút, dùng ?)
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await page.keyboard.press(']');
  await expect(page.locator('.st-keys, .tl__hint')).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveText(['Thông tin', 'Đoạn', 'Sub', 'Đánh dấu']);
  await page.getByRole('button', { name: 'Phím tắt' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Dao cắt (bấm lên đoạn để cắt)');
  await expect(dialog).toContainText('Thêm đánh dấu tại playhead');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('Shift+Slash');
  await expect(page.getByRole('dialog')).toContainText('Dao cắt');
});

test('tab Đoạn: nhích In +1 frame lưu plan đúng 1 frame, ⌘Z trả lại', async ({ page }) => {
  const s = await open(page);
  const tl = await timeline(s);
  const p = tl.pieces[0];
  await clickAt(page, (p.recIn + p.recOut) / 2, tl.len);
  await page.getByRole('tab', { name: 'Đoạn' }).click();
  const before = s.plan().bodies.B1[0][1];
  const n = s.saves.length;
  await page.getByRole('button', { name: 'Tới In 1 frame' }).click();
  await saved(page, s, n);
  // Mép nằm trên lưới frame của clip: frame hiện tại + 1
  const cfps = 24;
  expect(s.plan().bodies.B1[0][1]).toBeCloseTo((Math.round(before * cfps) + 1) / cfps, 4);
  const n2 = s.saves.length;
  await page.keyboard.press('ControlOrMeta+z');
  await saved(page, s, n2);
  expect(s.plan().bodies.B1[0][1]).toBeCloseTo(before, 3);
});

test('dao cắt (C): bấm lên đoạn là cắt đôi tại chỗ bấm; V về công cụ chọn', async ({ page }) => {
  const s = await open(page);
  const tl = await timeline(s);
  const p = tl.pieces[0];
  const count = s.plan().bodies.B1.length;
  await page.keyboard.press('c');
  await expect(page.locator('.tl-tool[data-tool="blade"]')).toHaveAttribute('aria-checked', 'true');
  const n = s.saves.length;
  await clickAt(page, p.recIn + (p.recOut - p.recIn) * 0.4, tl.len);
  await saved(page, s, n);
  expect(s.plan().bodies.B1.length).toBe(count + 1);
  await page.keyboard.press('v');
  await expect(page.locator('.tl-tool[data-tool="select"]')).toHaveAttribute('aria-checked', 'true');
});

test('nhảy tới timecode, M thêm marker (còn sau reload), bấm marker để tua', async ({ page }) => {
  await open(page);
  const jump = page.getByRole('textbox', { name: 'Nhảy tới timecode' });
  await jump.fill('0:30');
  await jump.press('Enter');
  await expect(page.locator('.pl__time').first()).toContainText('00:00:30');
  await page.keyboard.press('m');
  await page.getByRole('tab', { name: 'Đánh dấu' }).click();
  await expect(page.locator('.st-mark')).toHaveCount(1);
  await expect(page.locator('.st-mark')).toContainText('00:00:30');
  await page.reload();
  await page.locator(`.st-list tr[data-key="${B1}"]`).click();
  await page.getByRole('tab', { name: 'Đánh dấu' }).click();
  await expect(page.locator('.st-mark')).toHaveCount(1);
  await jump.fill('0:05');
  await jump.press('Enter');
  await page.locator('.st-mark .st-list-row').click();
  await expect(page.locator('.pl__time').first()).toContainText('00:00:30');
});
