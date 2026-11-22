// S4 Studio (F09, phần sửa): kéo mép bám shot, B cắt + Delete xóa, undo/redo, đổi hook, thêm đoạn, Xuất (folder mới
// khi đã có, chặn khi còn lỗi). Lưu plan / validator / xuất chạy code server thật trên thư mục tạm (studio-edit-fixtures.js).
// Ảnh: studio-edit-<rộng>-<theme>-<ngôn ngữ>.png, studio-export-*, studio-hook-*, studio-add-* trong web/test-results/shots/.
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, GD_SERIES } from './helpers.js';
import { JOB_ID } from './studio-fixtures.js';
import { mockEditableStudio } from './studio-edit-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const BODY_Y = 24 + 4 + 28 + 4 + 20;
const B1 = 'GD_B1';

async function open(page, { name = B1, prefs = {}, subs = {} } = {}) {
  await withPrefs(page, prefs, { series: [GD_SERIES] });
  const s = await mockEditableStudio(page, subs);
  await gotoReady(page, `#/studio/${JOB_ID}`);
  await page.locator(`.st-list tr[data-key="${name}"]`).click();
  await expect(page.locator('.st-now__name')).toHaveText(name);
  await expect(page.locator('.st-save')).toContainText(/Đã lưu|Saved|저장됨/);
  return s;
}
const timeline = async (s, name = B1) => (await s.results.load(JOB_ID)).timelines.find((t) => t.name === name);

// x (px CSS trong canvas) của giây timeline t khi vừa khung
async function xAt(page, t, len) {
  const box = await page.locator('.tl__canvas').first().boundingBox();
  return { x: box.x + (t / len) * box.width, y: box.y + BODY_Y, box };
}
// Chờ có thêm lần lưu (PUT plan) sau mốc n rồi về trạng thái "Đã lưu"
async function act(page, s, fn) {
  const n = s.saves.length;
  await fn();
  await saved(page, s, n);
}
async function saved(page, s, n) {
  await expect.poll(() => s.saves.length).toBeGreaterThan(n);
  await expect(page.locator('.st-save')).toHaveAttribute('data-state', 'saved');
}

test('kéo mép OUT: bám điểm đổi shot thật (scene − 0.1s), không cắt câu, lưu plan, ⌘Z trả lại', async ({ page }) => {
  const s = await open(page);
  const tl = await timeline(s);
  const piece = tl.pieces[0];
  const before = s.plan().bodies.B1[0];
  const ep = JSON.parse(fs.readFileSync(path.join(s.cacheDir, 'episodes', `${piece.label}.json`), 'utf8'));
  const inCue = (t) => ep.cues.some((c) => t > c.s + 0.05 && t < c.e - 0.05);
  // Điểm đổi shot thật trong đoạn, cách mép ≥ 3s, điểm bám (scene − 0.1) không rơi vào câu
  const scene = ep.scenes.find((sc) => sc > piece.a + 3 && sc < piece.b - 3 && !inCue(sc - 0.1));
  const recOf = (src) => piece.recIn + (src - piece.a);
  const { x, y } = await xAt(page, piece.recOut, tl.len);
  await page.mouse.move(x - 2, y);
  await page.mouse.down();
  // Thả cách điểm bám 0.25s (trong ±0.5s): mép phải hút về đúng scene − 0.1
  const target = await xAt(page, recOf(scene - 0.1 + 0.25), tl.len);
  await page.mouse.move(target.x, y, { steps: 8 });
  await expect(page.locator('.tl__edit-tip')).toBeVisible();
  await act(page, s, () => page.mouse.up());
  const after = s.plan().bodies.B1[0];
  expect(after[2]).toBeCloseTo(Math.round((scene - 0.1) * 24) / 24, 2);
  expect(inCue(after[2])).toBe(false);
  // Danh sách cập nhật độ dài B1 mới
  await expect(page.locator('.st-list tr[data-key="GD_B1"]')).not.toContainText('3:23.88');

  await act(page, s, () => page.keyboard.press('Meta+z'));
  expect(s.plan().bodies.B1[0]).toEqual(before);
});

test('F12: B rồi Delete liền tay (chưa kịp lưu) vẫn ra cắt + xóa nửa sau, không mất thao tác', async ({ page }) => {
  const s = await open(page);
  const original = s.plan().bodies.B1;
  const tl = await timeline(s);
  const { x, box } = await xAt(page, 3, tl.len);
  await page.mouse.click(x, box.y + 10);
  const n = s.saves.length;
  await page.keyboard.press('b');
  await page.keyboard.press('Delete');
  await expect.poll(() => s.saves.length).toBeGreaterThan(n + 1);
  await expect(page.locator('.st-save')).toHaveAttribute('data-state', 'saved');
  const after = s.plan().bodies.B1;
  expect(after).toHaveLength(original.length);
  expect(after[0][1]).toBe(original[0][1]);
  expect(after[0][2]).toBeLessThan(original[0][2]);
  expect(after.slice(1)).toEqual(original.slice(1));
});

test('B cắt tại playhead, Delete xóa nửa sau (đoạn sau dồn lên), B lần hai, undo/redo nhiều bước', async ({ page }) => {
  const s = await open(page);
  const original = s.plan().bodies.B1;
  const tl = await timeline(s);
  // Preview e2e chỉ dài 6s: playhead đặt ở giây 3 (trong đoạn đầu, E9)
  const { x, box } = await xAt(page, 3, tl.len);
  await page.mouse.click(x, box.y + 10);
  await act(page, s, () => page.keyboard.press('b'));
  const split = s.plan().bodies.B1;
  expect(split).toHaveLength(original.length + 1);
  expect(split[0][2]).toBe(split[1][1]);
  // Sau khi cắt, nửa sau được chọn: Delete xóa nó, các đoạn sau dồn lên
  await act(page, s, () => page.keyboard.press('Delete'));
  const cut = s.plan().bodies.B1;
  expect(cut).toHaveLength(original.length);
  expect(cut[0]).toEqual(split[0]);
  expect(cut.slice(1)).toEqual(original.slice(1));
  // B cắt lần nữa (⌘K là Command palette từ F12, không cắt)
  await page.mouse.click((await xAt(page, 1.5, (await timeline(s)).len)).x, box.y + 10);
  await act(page, s, () => page.keyboard.press('b'));
  const last = s.plan().bodies.B1;
  expect(last).toHaveLength(original.length + 1);
  for (let k = 0; k < 3; k++) await act(page, s, () => page.keyboard.press('Meta+z'));
  expect(s.plan().bodies.B1).toEqual(original);
  await act(page, s, async () => {
    for (let k = 0; k < 3; k++) await page.keyboard.press('Meta+Shift+z');
  });
  expect(s.plan().bodies.B1).toEqual(last);
});

test('preview tức thì: đang phát mà cắt B thì vẫn phát tiếp, không có màn chờ dựng, timeline mới nạp ngay', async ({ page }) => {
  const s = await open(page);
  const video = page.locator('.pl__video').first();
  const tl = await timeline(s);
  const { x, box } = await xAt(page, 0.3, tl.len);
  await page.mouse.click(x, box.y + 10);
  await page.locator('.st-now').click();
  await page.keyboard.press('Space');
  await expect.poll(() => video.evaluate((v) => v.paused)).toBe(false);
  await act(page, s, () => page.keyboard.press('b'));
  expect(s.plan().bodies.B1).toHaveLength(tl.pieces.length + 1);
  // Vẫn đang phát, thời gian vẫn chạy, không có lớp "đang dựng". Video mẫu chỉ 6s: khi máy chạy test bận, lưu
  // chậm có thể phát tới hết clip trước lúc kiểm, nên chờ trạng thái (poll) thay vì đọc một lần
  await expect.poll(() => video.evaluate((v) => v.paused || v.ended)).toBe(false);
  const t0 = await video.evaluate((v) => v.currentTime);
  await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(t0 + 0.2);
  await expect(page.locator('.pl-state')).toHaveCount(0);
  await expect(page.locator('.lv__layer.is-on')).toHaveCount(1);
  await page.keyboard.press('Space');
});

test('đổi hook loại A từ beats; thêm đoạn từ tập cho phép; Về bản Claude', async ({ page }) => {
  const s = await open(page, { name: 'GD_V7_E9-11' });
  await page.locator('#inspector').getByRole('button', { name: /Đổi hook/ }).click();
  await expect(page.locator('dialog[open] .hook-pick__row')).toHaveCount(3);
  await act(page, s, () => page.locator('dialog[open] .hook-pick__row', { hasText: 'Victoria tát Sophia' }).click());
  const hook = s.plan().outputs[0].hook;
  expect(hook.desc).toBe('Hook E8: Victoria tát Sophia trước mặt khách');
  expect(hook.segments).toHaveLength(1);
  expect(hook.segments[0][0]).toBe('8.mp4');
  const len = hook.segments[0][2] - hook.segments[0][1];
  expect(len).toBeGreaterThanOrEqual(15);
  expect(len).toBeLessThanOrEqual(30.01);

  // Thêm đoạn vào cuối body: chỉ E11 (tập cuối của B1) trở đi được chọn
  const bodyLen = s.plan().bodies.B1.length;
  await page.locator('#inspector').getByRole('button', { name: /Thêm đoạn/ }).click();
  await expect(page.locator('dialog[open] .add-strip__cell')).toHaveCount(14);
  await act(page, s, () => page.locator('dialog[open]').getByRole('button', { name: /Chèn đoạn/ }).click());
  const body = s.plan().bodies.B1;
  expect(body).toHaveLength(bodyLen + 1);
  expect(body.at(-1)[0]).toBe('11.mp4');
  expect(body.at(-1)[1]).toBeGreaterThanOrEqual(body.at(-2)[2] - 1e-6);

  await page.locator('.st-actions .dropdown > .btn').click();
  await page.getByRole('menuitem', { name: /Về bản Claude/ }).click();
  await expect.poll(() => s.plan().outputs[0].hook.desc).toBe('Pay Off E8: Alexander nhảy xuống hồ cứu Sophia');
  expect(s.plan()).toEqual(JSON.parse(fs.readFileSync(path.join(s.cacheDir, 'jobs', JOB_ID, 'plan.claude.json'), 'utf8')));
  expect(s.plan().outputs[0].hook.segments[0]).toEqual(['8.mp4', 9.09, 24.74]);
});

test('Xuất từng phần: tick sẵn timeline đang mở, chỉ ghi thư mục phần đó; lần 2 → _2; không đụng thư mục batch', async ({ page }) => {
  const s = await open(page);
  await page.locator('.st-actions .btn--primary').click();
  const dlg = page.locator('dialog[open]');
  await dlg.getByRole('radio', { name: 'Chọn phần' }).click();
  await expect(dlg.locator('.xp-part input:checked')).toHaveCount(1);
  await expect(dlg.locator('.modal__foot .btn--primary')).toContainText('Xuất 1 phần');
  const name = await dlg.locator('.xp-part:has(input:checked) .xp-part__name').textContent();
  await dlg.locator('.modal__foot .btn--primary').click();
  await expect(page.locator('.toast')).toContainText('1 phần');
  const batch = path.join(s.outRoot, 'GD_Batch03');
  expect(fs.readdirSync(batch)).toEqual([name]);
  expect(fs.readdirSync(path.join(batch, name)).sort()).toEqual([`${name}.srt`, `${name}.xml`]);

  await page.locator('.st-actions .btn--primary').click();
  await dlg.getByRole('radio', { name: 'Chọn phần' }).click();
  await expect(dlg.locator('.xp-part:has(input:checked) .xp-part__note')).toHaveText(`→ ${name}_2`);
  await dlg.locator('.modal__foot .btn--primary').click();
  await expect.poll(() => fs.readdirSync(batch).sort()).toEqual([name, `${name}_2`].sort());
});

test('Xuất từng phần: nhóm Hook riêng xuất đúng một hook A/B (chỉ đoạn hook), tên như chế độ Chỉ xuất hook', async ({ page }) => {
  const s = await open(page);
  await page.locator('.st-actions .btn--primary').click();
  const dlg = page.locator('dialog[open]');
  await dlg.getByRole('radio', { name: 'Chọn phần' }).click();
  const hooks = dlg.locator('.xp-group[data-kind="hook"] .xp-part');
  await expect(hooks.first()).toBeVisible();
  // Bỏ tick phần đang mở, chỉ tick hook đầu tiên
  await dlg.locator('.xp-parts__all').check();
  await dlg.locator('.xp-parts__all').uncheck();
  await hooks.first().locator('input').check();
  const name = (await hooks.first().locator('.xp-part__name .mono').first().textContent()).trim();
  expect(name).toMatch(/^GD_Hook[AB]1_E/);
  await expect(dlg.locator('.modal__foot .btn--primary')).toContainText('Xuất 1 phần');
  await dlg.locator('.modal__foot .btn--primary').click();
  const batch = path.join(s.outRoot, 'GD_Batch03');
  await expect.poll(() => (fs.existsSync(batch) ? fs.readdirSync(batch) : [])).toEqual([name]);
  expect(fs.readdirSync(path.join(batch, name)).sort()).toEqual([`${name}.srt`, `${name}.xml`]);
});

test('Xuất: ghi XML + SRT; lần 2 folder đã có → xuất vào _2, không ghi đè; còn lỗi thì khóa nút', async ({ page }) => {
  const s = await open(page);
  await page.locator('.st-actions .btn--primary').click();
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toContainText('GD_Batch03');
  await dlg.locator('.modal__foot .btn--primary').click();
  await expect(page.locator('.toast')).toContainText('GD_Batch03');
  const files = fs.readdirSync(path.join(s.outRoot, 'GD_Batch03'));
  expect(files).toEqual(expect.arrayContaining(['GD_All.xml', 'GD_B1', 'GD_B2', 'GD_V7_E9-11', 'GD_V11_E8-11', '_Docs']));
  expect(fs.readdirSync(path.join(s.outRoot, 'GD_Batch03', 'GD_V7_E9-11')).sort()).toEqual(['GD_V7_E9-11.srt', 'GD_V7_E9-11.xml']);

  await page.locator('.st-actions .btn--primary').click();
  await expect(dlg.locator('.alert--warn').first()).toContainText('GD_Batch03');
  await expect(dlg.locator('.modal__foot .btn--primary')).toContainText('GD_Batch03_2');
  await dlg.locator('.modal__foot .btn--primary').click();
  await expect(page.locator('.toast').last()).toContainText('GD_Batch03_2');
  expect(fs.existsSync(path.join(s.outRoot, 'GD_Batch03_2', 'GD_All.xml'))).toBe(true);

  // Xóa gần hết B1 → body quá ngắn → lỗi chặn, nút Xuất khóa
  const tl = await timeline(s);
  for (let k = 0; k < tl.pieces.length - 1; k++) {
    const cur = await timeline(s);
    const first = cur.pieces[0];
    const { x, y } = await xAt(page, (first.recIn + first.recOut) / 2, cur.len);
    await page.mouse.click(x, y);
    await act(page, s, () => page.keyboard.press('Delete'));
  }
  await page.locator('.st-actions .btn--primary').click();
  await expect(dlg.locator('.alert--err')).toBeVisible();
  await expect(dlg.locator('.modal__foot .btn--primary')).toBeDisabled();
});

// Ảnh: chế độ sửa (đoạn body đang chọn, Inspector có mục Chỉnh sửa), hộp Xuất, Đổi hook, Thêm đoạn
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      test(`ảnh studio-edit-${width}-${theme}-${lang}`, async ({ page }) => {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const s = await open(page, { name: 'GD_V7_E9-11', prefs: { theme, lang } });
        const tl = await timeline(s, 'GD_V7_E9-11');
        const p = tl.pieces[2];
        const { x, y } = await xAt(page, (p.recIn + p.recOut) / 2, tl.len);
        await page.mouse.click(x, y);
        await expect(page.locator('#inspector .st-edit-tools')).toBeVisible();
        // Chuột ra khỏi timeline: ảnh không dính thẻ hover
        await page.mouse.move(4, 4);
        await page.locator('#inspector .st-frame__img').first().evaluate((img) => img.decode().catch(() => {}));
        expect(await overflowReport(page)).toEqual([]);
        const head = await page.locator('.st-head').boundingBox();
        const acts = await page.locator('.st-actions').boundingBox();
        expect(acts.x + acts.width).toBeLessThanOrEqual(head.x + head.width + 1);
        await page.screenshot({ path: `web/test-results/shots/studio-edit-${width}-${theme}-${lang}.png` });

        await page.locator('.st-actions .btn--primary').click();
        await expect(page.locator('dialog[open] .review-out__path')).toBeVisible();
        await page.screenshot({ path: `web/test-results/shots/studio-export-${width}-${theme}-${lang}.png` });
        await page.keyboard.press('Escape');

        if (width !== 1440) return;
        // Đoạn hook (piece đầu) → Inspector có nút Đổi hook (nút cuối hàng công cụ)
        const hk = await xAt(page, (tl.pieces[0].recIn + tl.pieces[0].recOut) / 2, tl.len);
        await page.mouse.click(hk.x, hk.y);
        await page.locator('#inspector .st-edit-tools .btn').last().click();
        await expect(page.locator('dialog[open] .hook-pick__row').first()).toBeVisible();
        await page.screenshot({ path: `web/test-results/shots/studio-hook-${width}-${theme}-${lang}.png` });
        await page.keyboard.press('Escape');
        await page.locator('.st-list tr[data-key="GD_B1"]').click();
        await page.locator('#inspector .st-edit-tools .btn').first().click();
        await expect(page.locator('dialog[open] .add-strip__cell').first()).toBeVisible();
        await page.screenshot({ path: `web/test-results/shots/studio-add-${width}-${theme}-${lang}.png` });
      });
    }
  }
}

// F18: hộp Xuất có Sub dịch — job chọn JP/KR/CN, E11 chưa dịch: dòng "thiếu", nút "Dịch 1 tập rồi xuất" → xuất đủ _JP/_KR/_CN
for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      test(`ảnh studio-export-subs-${width}-${theme}-${lang}`, async ({ page }) => {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const s = await open(page, { name: 'GD_V7_E9-11', prefs: { theme, lang }, subs: { subLangs: ['ja', 'ko', 'zh'], pretranslate: ['E8', 'E9', 'E10'] } });
        await page.locator('.st-actions .btn--primary').click();
        const dlg = page.locator('dialog[open]');
        await expect(dlg.locator('.export-subs__row')).toHaveCount(3);
        // Sub gốc của Gold Digger là tiếng Anh: chip EN khóa, không có dòng EN
        await expect(dlg.locator('.set-chip.is-source[data-lang="en"]')).toBeDisabled();
        await expect(dlg.locator('.export-subs__row[data-state="missing"]').first()).toContainText('E11');
        expect(await overflowReport(page)).toEqual([]);
        await page.screenshot({ path: `web/test-results/shots/studio-export-subs-${width}-${theme}-${lang}.png` });
        if (width !== 1440 || theme !== 'light' || lang !== 'vi') return;
        await expect(dlg.locator('.modal__foot .btn--primary')).toContainText('Dịch 1 tập rồi xuất');
        await dlg.locator('.modal__foot .btn--primary').click();
        await expect(page.locator('.toast')).toBeVisible();
        const out = fs.readdirSync(path.join(s.outRoot, 'GD_Batch03', 'GD_V7_E9-11'));
        expect(out).toEqual(expect.arrayContaining(['GD_V7_E9-11.srt', 'GD_V7_E9-11_JP.srt', 'GD_V7_E9-11_KR.srt', 'GD_V7_E9-11_CN.srt']));
      });
    }
  }
}
