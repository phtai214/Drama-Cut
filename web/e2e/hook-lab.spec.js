// S5 Hook Lab (F10 + F16): danh sách hook theo phim › batch, Xưởng hook AI 5 chặng cho hook C (chat Claude chữ chạy,
// chọn phương án, báo giá → xác nhận → gen ảnh có tiến độ, chọn ảnh, gen video, xuất vào batch), hook A/B: player
// đoạn nguồn. F10 giữ: copy prompt nguyên văn, lọc có số đếm, chọn lại frame ảnh ref ±3s, ghi tài liệu, màn trống.
// Ảnh: hooks-<rộng>-<theme>-<ngôn ngữ>.png (chặng Ý tưởng), hooks-chat-1440-*, hooks-gen-1440-*, hooks-ab-1440-*.
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, overflowReport, QUOTAS, GD_SERIES, JEM_SERIES } from './helpers.js';
import { mockHooks, hookScene, JEM_PROMPT, JEM_JOB } from './hook-lab-fixtures.js';
import { mockHookgen } from './hookgen-fixtures.js';

const WIDTHS = [1280, 1440, 1920];
const HEIGHT = { 1280: 800, 1440: 900, 1920: 1080 };
const row = (page, key) => page.locator(`.hl-row[data-key="${key}"]`);
const C1 = `${JEM_JOB.jobId}/c1`;
const A1 = `${JEM_JOB.jobId}/a1`;

async function open(page, { prefs = {}, scene, connected = true, seed = null } = {}) {
  await withPrefs(page, { quotas: QUOTAS, ...prefs }, { series: [GD_SERIES, JEM_SERIES] });
  const mock = await mockHooks(page, scene);
  const studio = await mockHookgen(page, { connected, seed });
  await gotoReady(page, '#/hooks');
  await page.locator('.hl-row').first().waitFor();
  return { ...mock, studio };
}

const stage = (page, label) => page.locator('.hsp__btn', { hasText: label });

test('sidebar mở: danh sách thành dải thẻ ngang dưới ô tìm (chip + số loại); thu sidebar: về cột dọc; ←→ đi giữa thẻ', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const strip = page.locator('.hl-rail__list');
  await expect(strip).toHaveCSS('flex-direction', 'row');
  await expect(page.locator('.hl-rail__types').first()).toBeVisible();
  // Dải nằm trên khu làm việc, không chen bên cạnh
  const [r, w] = await Promise.all([page.locator('.hl-rail').boundingBox(), page.locator('.hl-ws, .hl-detail').first().boundingBox()]);
  expect(r.y + r.height).toBeLessThanOrEqual(w.y + 1);
  await page.screenshot({ path: 'web/test-results/shots/hooks-strip-1440-light-vi.png' });
  await row(page, C1).focus();
  await page.keyboard.press('ArrowRight');
  await expect(row(page, C1)).toHaveAttribute('aria-selected', 'false');
  await page.locator('.side__toggle').click();
  await expect(page.locator('.shell')).toHaveAttribute('data-sidebar', 'collapsed');
  await expect(strip).toHaveCSS('flex-direction', 'column');
  await expect(page.locator('html')).not.toHaveAttribute('data-vt', /.+/);
});

test('danh sách theo phim › batch, hook C đầu tiên mở Xưởng 5 chặng, Higgsfield đã kết nối, Inspector gọn', async ({ page }) => {
  await open(page);
  await expect(page.locator('.hl-rail__film-title')).toHaveCount(2);
  await expect(page.locator('.hl-row')).toHaveCount(8);
  await expect(page.locator('.sheet__count')).toHaveText('8');
  await expect(row(page, C1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.hsp__step')).toHaveCount(6);
  await expect(page.locator('.hsp__step[data-current="true"]')).toContainText('Ý tưởng');
  await expect(page.locator('.hf-badge')).toHaveAttribute('data-state', 'on');
  await expect(page.locator('.hf-badge .hf-mark:not([data-off])')).toHaveCount(1);
  // Chặng Ý tưởng có nhịp + bảng nhân vật (3 ảnh/người, bối cảnh 1 ảnh); Inspector không lặp lại nhịp
  await expect(page.locator('.stage-idea .hl-beats__row')).toHaveCount(5);
  await expect(page.locator('.cast').first().locator('.cast__shot')).toHaveCount(3);
  await expect(page.locator('.cast:has(.cast__shots.is-place) .cast__shot')).toHaveCount(2);
  await expect(page.locator('#inspector .hl-beats__row')).toHaveCount(0);
  // Chặng Video / Xuất khóa có lý do
  await expect(stage(page, 'Video')).toBeDisabled();
  await expect(stage(page, 'Video')).toHaveAttribute('data-tip', 'Gen và chọn một ảnh khởi đầu trước.');
});

test('chat với Claude: chữ chạy dần, phương án mới thành thẻ, chọn phương án sang Ảnh khởi đầu với prompt đó', async ({ page }) => {
  const { studio } = await open(page);
  await stage(page, 'Phương án').click();
  await page.locator('.cpick .menu-select__trigger').click();
  await page.locator('.menu-select__option', { hasText: 'Opus' }).click();
  await page.locator('.chip', { hasText: '3 hướng khác' }).click();
  await expect(page.locator('.chat__input')).toHaveValue(/3 hướng khác hẳn nhau/);
  await page.locator('.chat__input').press('Meta+Enter');
  await expect(page.locator('.msg.is-live')).toContainText('Đây là 2 hướng khác');
  await expect(page.locator('.msg.is-assistant:not(.is-live)')).toContainText('ban công trong bão');
  await expect(page.locator('.msg__meta').last()).toHaveText('Opus · Vừa');
  await expect(page.locator('.opt')).toHaveCount(3);
  expect(studio.calls.find((c) => c.path.endsWith('/chat')).body).toMatchObject({ model: 'opus', effort: 'medium' });
  await page.locator('.opt', { hasText: 'Ban công bão' }).getByRole('button', { name: 'Chọn phương án' }).click();
  await expect(page.locator('.hsp__step[data-current="true"]')).toContainText('Ảnh khởi đầu');
  await expect(page.locator('.pe__input')).toHaveValue(/stone balcony in a storm/);
  await expect(page.locator('.pe__back .pe__token').first()).toHaveText('@Image1');
});

test('gen ảnh: báo giá trước rồi xác nhận, tiến độ realtime, chọn ảnh; gen video; xuất vào batch', async ({ page }) => {
  const { studio } = await open(page);
  await stage(page, 'Ảnh khởi đầu').click();
  // Ảnh ref mặc định theo thứ tự @Image: mặt Jared, mặt Brandon, rồi bối cảnh; credit theo số ảnh
  await expect(page.locator('.pe__chip')).toHaveCount(4);
  await expect(page.locator('.pe__chip').first()).toContainText('@Image1');
  await expect(page.locator('.pe__chip').first()).toHaveAttribute('data-tip', /^Jared/);
  await expect(page.locator('.gen-credit')).toHaveText('2 credit');
  await page.getByRole('button', { name: 'Gen ảnh' }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm.locator('.gen-confirm__cost')).toContainText('2 credit');
  await confirm.getByRole('button', { name: 'Gen ngay' }).click();
  await expect(page.locator('.run[data-status="generating"]')).toBeVisible();
  await expect(page.locator('.run__phase[data-state="live"]')).toContainText('Đang tạo');
  await expect(page.locator('.run__jobs')).toContainText('đang tạo');
  await expect(page.locator('.run[data-status="done"]')).toBeVisible();
  await expect(page.locator('.gen-tile')).toHaveCount(2);
  await expect(page.locator('.gen-tile[data-picked="true"]')).toHaveCount(1);
  const gen = studio.calls.filter((c) => c.path.endsWith('/generate'));
  expect(gen.map((c) => c.body.quote ?? false)).toEqual([true, false]);
  expect(gen[1].body.inputs[0]).toMatch(/^cast:Jared/);

  await page.getByRole('button', { name: 'Tiếp' }).click();
  await expect(page.locator('.hsp__step[data-current="true"]')).toContainText('Video');
  await expect(page.locator('.gen-start img')).toBeVisible();
  await page.locator('.mp__trigger').click();
  await page.locator('.mp__search').fill('kling 3');
  await page.locator('.mp__opt', { hasText: 'Kling v3.0' }).first().click();
  await expect(page.locator('.gen-credit')).toHaveText('≈ 30 credit');
  await page.getByRole('button', { name: 'Gen video' }).click();
  await expect(page.getByRole('dialog').locator('.gen-confirm__cost')).toContainText('25 credit');
  await page.getByRole('dialog').getByRole('button', { name: 'Gen ngay' }).click();
  await expect(page.locator('.gen-tile video')).toHaveCount(1);
  expect(studio.calls.filter((c) => c.path.endsWith('/generate')).at(-1).body).toMatchObject({ kind: 'video', params: { model: 'kling3_0' }, inputs: [expect.stringMatching(/^asset:image_/)] });

  // Chấm điểm không bắt buộc: nhảy thẳng sang Xuất
  await stage(page, 'Xuất').click();
  await expect(page.locator('.xp__item')).toHaveCount(2);
  await expect(page.locator('.xp__item code').last()).toHaveText('JEM_V3_E1_3_AI_Hook.mp4');
  await page.getByRole('button', { name: 'Xuất vào batch' }).click();
  await expect(page.locator('.toast', { hasText: 'Đã xuất hook AI' })).toContainText('(2 file)');
  await expect(page.locator('.xp__done')).toContainText('Đã ghi 2 file');
});

test('chấm điểm Virality Predictor: chọn clip, tiến độ realtime, bảng xếp hạng, Higgsfield gợi ý, dùng video để xuất', async ({ page }) => {
  const { studio } = await open(page, { seed: 'videos' });
  await expect(page.locator('.hsp__step')).toHaveCount(6);
  await expect(page.locator('.hsp__step[data-current="true"]')).toContainText('Chấm điểm');
  await expect(page.locator('.vp-step[data-state="now"]')).toContainText('Chọn clip');
  await expect(page.locator('.vp-clip[aria-pressed="true"]')).toHaveCount(2);
  await expect(page.locator('.vp-empty')).toBeVisible();
  await page.locator('.vp-pick__actions').getByRole('button', { name: 'Chấm điểm' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Chấm điểm' }).click();
  await expect(page.locator('.vp-step[data-state="now"]')).toContainText('Higgsfield phân tích');
  await expect(page.locator('.vp-card[data-status="generating"]')).toHaveCount(2);
  await expect(page.locator('.vp-live__phases li[data-state="live"]').first()).toContainText('Đang phân tích');
  await expect(page.locator('.vp-card[data-status="done"]')).toHaveCount(2);
  await expect(page.locator('.vp-step[data-state="now"]')).toContainText('Xem kết quả');
  // Xếp hạng: video điểm cao nhất lên đầu, có huy hiệu Higgsfield gợi ý
  const first = page.locator('.vp-card').first();
  await expect(first.locator('.vp-best')).toContainText('Higgsfield gợi ý');
  await expect(first.locator('.vp-card__rank')).toHaveText('#1');
  await expect(first.locator('.vp-ring__num')).toHaveText('83');
  await expect(first.locator('.vp-brain__row')).toHaveCount(5);
  await expect(first.locator('.vp-tl__peak')).toHaveAttribute('data-tip', /1\.4s/);
  expect(studio.calls.find((c) => c.path.endsWith('/score')).body).toEqual({ files: ['video_r2_2.mp4', 'video_r2_1.mp4'] });
  await first.getByRole('button', { name: 'Dùng video này để xuất' }).click();
  await expect(page.locator('.hsp__step[data-current="true"]')).toContainText('Xuất');
  await expect(page.locator('.xp__score')).toContainText('Engagement 83');
  await expect(page.locator('.xp__score')).toContainText('Higgsfield gợi ý');
});

test('đủ model Higgsfield: tìm model, nhóm Đề xuất, Grok Image 2.0 có độ phân giải 1K/2K + chất lượng', async ({ page }) => {
  await open(page);
  await stage(page, 'Ảnh khởi đầu').click();
  await page.locator('.mp__trigger').click();
  await expect(page.locator('.mp__group-head').first()).toContainText('Đề xuất cho hook');
  expect(await page.locator('.mp__opt').count()).toBeGreaterThanOrEqual(30);
  await expect(page.locator('.mp__tag').first()).toHaveText('Unlimited');
  await page.locator('.mp__search').fill('grok');
  await page.locator('.mp__opt', { hasText: 'Grok Image 2.0' }).click();
  await expect(page.locator('.gen-set', { hasText: 'Độ phân giải' }).locator('.segmented__item')).toHaveText(['1K', '2K']);
  await expect(page.locator('.gen-set', { hasText: 'Chất lượng' }).locator('.segmented__item')).toHaveText(['Thấp', 'Vừa']);
  await expect(page.locator('.gen-ratios .segmented__item').first()).toContainText('9:16');
});

test('prompt: gõ @ mở danh sách ảnh, chọn → chèn @ImageN tô màu; kéo thời lượng video thấy credit ngay', async ({ page }) => {
  await open(page, { seed: 'videos' });
  await stage(page, 'Ảnh khởi đầu').click();
  const area = page.locator('.pe__input');
  await area.click();
  await area.press('End');
  await area.pressSequentially(' with @');
  await expect(page.locator('.pe__pop')).toBeVisible();
  await page.locator('.pe__opt', { hasText: 'location: trăng máu' }).click();
  await expect(area).toHaveValue(/with @Image\d /);
  await expect(page.locator('.pe__back .pe__token').last()).toHaveAttribute('data-bad', 'false');
  // Số không có ảnh → tô cảnh báo
  await area.pressSequentially(' @Image9');
  await expect(page.locator('.pe__back .pe__token[data-bad="true"]')).toHaveText('@Image9');

  await stage(page, 'Video').click();
  await expect(page.locator('.gen-start .pe__token')).toHaveText('@Image1');
  await expect(page.locator('.gen-credit')).toHaveText('≈ 30 credit');
  const range = page.locator('.gen-set.is-slider input[type="range"]');
  await range.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.gen-credit')).toHaveText('≈ 33 credit');
  // Tới đúng mốc đã hỏi giá (15s) thì là giá chính xác, không còn dấu ≈
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('.gen-credit')).toHaveText('45 credit');
});

test('xuất: chọn thư mục khác (hộp chọn folder), thư mục con theo creative, thư mục gần đây, xem trước đường dẫn', async ({ page }) => {
  const { studio } = await open(page, { seed: 'videos' });
  await stage(page, 'Xuất').click();
  await expect(page.locator('.xp-dest[data-mode="batch"]')).toHaveAttribute('data-on', 'true');
  await expect(page.locator('.xp-final .xp__dir')).toHaveText('~/Downloads/claude_output/JEM_Batch02/JEM_V3_E1-3/AI_Hook');
  await page.getByRole('button', { name: 'Chọn thư mục…' }).click();
  await expect(page.locator('.xp-dest[data-mode="custom"]')).toHaveAttribute('data-on', 'true');
  await expect(page.locator('.xp-final .xp__dir')).toHaveText('~/Desktop/Hook giao lead/JEM_V3_E1-3');
  expect(studio.calls.find((c) => c.method === 'PATCH' && c.body.exportTarget).body.exportTarget).toEqual({ mode: 'custom', dir: '/Users/trace/Desktop/Hook giao lead', sub: true });
  // Tắt thư mục con → ghi thẳng vào thư mục đã chọn
  await page.locator('.xp-dest[data-mode="custom"]').getByRole('switch').click();
  await expect(page.locator('.xp-final .xp__dir')).toHaveText('~/Desktop/Hook giao lead');
  await page.getByRole('button', { name: 'Xuất vào thư mục này' }).click();
  await expect(page.locator('.xp__done-dir')).toHaveText('~/Desktop/Hook giao lead');
  // Quay về batch: thư mục vừa dùng nằm trong "Gần đây"
  await page.locator('.xp-dest[data-mode="batch"] input').check();
  await expect(page.locator('.xp-recent__chip')).toHaveCount(1);
  await page.locator('.xp-recent__chip').click();
  await expect(page.locator('.xp-dest[data-mode="custom"]')).toHaveAttribute('data-on', 'true');
});

test('Higgsfield chưa kết nối: nút gen khóa có lý do, huy hiệu mở cách nối + Kiểm tra lại', async ({ page }) => {
  const { studio } = await open(page, { connected: false });
  await stage(page, 'Ảnh khởi đầu').click();
  await expect(page.locator('.hf-badge')).toHaveAttribute('data-state', 'off');
  await expect(page.getByRole('button', { name: 'Gen ảnh' })).toBeDisabled();
  await expect(page.locator('.gen-reason')).toContainText('Higgsfield chưa kết nối');
  await expect(page.locator('.hf-badge .hf-mark[data-off]')).toHaveCount(1);
  await page.locator('.hf-badge').click();
  await expect(page.locator('.hf-badge__cta')).toHaveText('Kết nối');
  await expect(page.locator('.hf-pop:popover-open li')).toHaveCount(3);
  await page.locator('.hf-pop:popover-open').getByRole('button', { name: 'Kiểm tra lại' }).click();
  await expect.poll(() => studio.calls.some((c) => c.path === 'connectors' && c.method === 'GET')).toBe(true);
});

test('copy prompt đúng nguyên văn', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.locator('#inspector .lib-insp__section', { hasText: 'Prompt' }).getByRole('button', { name: 'Sao chép' }).click();
  await expect(page.locator('.toast')).toContainText('Đã sao chép prompt');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(JEM_PROMPT);
});

test('Inspector đổi trạng thái + đã dùng: chip trên danh sách đổi theo', async ({ page }) => {
  const { calls } = await open(page);
  await row(page, A1).click();
  const insp = page.locator('#inspector');
  await insp.getByRole('radio', { name: 'Xong' }).click();
  await expect(row(page, A1).locator('.hl-status')).toHaveAttribute('data-status', 'done');
  await insp.getByRole('switch').click();
  expect(calls.at(-1)).toMatchObject({ method: 'PUT', sub: 'a1', body: { used: true } });
  // ↑↓ đi giữa các hàng
  await row(page, A1).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.hl-row[aria-selected="true"]')).not.toHaveAttribute('data-key', A1);
});

test('lọc Loại C + Mức độ có số đếm, Xóa lọc', async ({ page }) => {
  await open(page);
  await page.locator('.facet__trigger', { hasText: 'Loại' }).click();
  const typePanel = page.locator('.facet__panel:popover-open');
  await expect(typePanel.locator('.facet__option', { hasText: 'C · hook AI' }).locator('.facet__count')).toHaveText('3');
  await typePanel.locator('.facet__option', { hasText: 'C · hook AI' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hl-row')).toHaveCount(3);
  await expect(page.locator('.toolbar__count')).toHaveText('3 / 8');
  await page.locator('.facet__trigger', { hasText: 'Mức độ' }).click();
  await page.locator('.facet__panel:popover-open .facet__option', { hasText: 'Very hot' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hl-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'Xóa lọc' }).click();
  await expect(page.locator('.hl-row')).toHaveCount(8);
});

test('chọn lại frame ảnh ref: ±3s, từng frame, xuất PNG', async ({ page }) => {
  const { calls } = await open(page);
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
});

test('A/B: khu làm việc có player đoạn nguồn lớn, Inspector chọn loại cảnh, mở Studio đúng creative', async ({ page }) => {
  const { calls } = await open(page);
  await row(page, A1).click();
  await expect(page.locator('.hl-ab .hl-player__src')).toHaveText('E9 @ 79.85–106.86');
  await expect(page.locator('#inspector .hl-player')).toHaveCount(0);
  const insp = page.locator('#inspector');
  await expect(insp.locator('.hl-guess')).toBeVisible();
  await insp.locator('.menu-select__trigger').click();
  await page.locator('.menu-select__option', { hasText: 'Cứu người / đỡ đòn' }).click();
  expect(calls.at(-1)).toMatchObject({ method: 'PUT', sub: 'a1', body: { scene: 'rescue' } });
  await page.locator('.hl-ab').getByRole('button', { name: 'Mở creative trong Studio' }).click();
  await expect(page).toHaveURL(new RegExp(`#/studio/${JEM_JOB.jobId}`));
});

test('ghi tài liệu hook: khóa khi batch chưa xuất', async ({ page }) => {
  await open(page);
  await row(page, '2026-11-03_GD_b03/c1').click();
  await expect(page.locator('#inspector').getByRole('button', { name: 'Ghi tài liệu hook' })).toBeDisabled();
  await row(page, C1).click();
  await page.locator('#inspector').getByRole('button', { name: 'Ghi tài liệu hook vào batch' }).click();
  await expect(page.locator('.toast')).toContainText('Đã ghi 3 file tài liệu hook vào JEM_Batch02');
});

test('trống: chưa có job nào có hook', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await mockHooks(page, { jobs: [], hooks: [] });
  await gotoReady(page, '#/hooks');
  await expect(page.locator('.empty__title')).toHaveText('Chưa có brief hook');
});

test('dữ liệu thật chưa làm dở: đủ 8 hook, chip đều Ý tưởng', async ({ page }) => {
  await open(page, { scene: hookScene({ working: false }) });
  await expect(page.locator('.hl-row .hl-status[data-status="idea"]')).toHaveCount(8);
});

const imagesReady = (page) => page.evaluate(() => Promise.all([...document.images].filter((i) => i.getClientRects().length && i.getBoundingClientRect().top < innerHeight).map((i) => i.complete || new Promise((r) => { i.onload = i.onerror = r; }))));

async function shoot(page, { width, theme, lang, name, after }) {
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { prefs: { theme, lang } });
  await page.locator('.cast__shot img').first().waitFor();
  if (after) await after(page);
  await imagesReady(page);
  expect(await overflowReport(page)).toEqual([]);
  await page.screenshot({ path: `web/test-results/shots/${name}.png` });
}

for (const width of WIDTHS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['vi', 'ko', 'en']) {
      const name = `hooks-${width}-${theme}-${lang}`;
      test(name, ({ page }) => shoot(page, { width, theme, lang, name }));
    }
  }
}

for (const theme of ['light', 'dark']) {
  for (const lang of ['vi', 'ko', 'en']) {
    test(`hooks-chat-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `hooks-chat-1440-${theme}-${lang}`,
      after: async (p) => {
        await p.locator('.hsp__btn').nth(1).click();
        await p.locator('.chip').first().click();
        await p.locator('.chat__input').press('Meta+Enter');
        await p.locator('.msg.is-assistant:not(.is-live)').waitFor();
      },
    }));
    test(`hooks-gen-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `hooks-gen-1440-${theme}-${lang}`,
      after: async (p) => {
        await p.locator('.hsp__btn').nth(2).click();
        await p.locator('.gen-actions .btn').last().click();
        await p.locator('.modal__foot .btn').last().click();
        await p.locator('.run[data-status="done"]').waitFor();
      },
    }));
    test(`hooks-score-1440-${theme}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, { prefs: { theme, lang }, seed: 'videos' });
      await page.locator('.vp-pick__actions .btn').click();
      await page.locator('.modal__foot .btn').last().click();
      await page.locator('.vp-card[data-status="done"]').nth(1).waitFor();
      await page.locator('.vp-board').scrollIntoViewIfNeeded();
      await imagesReady(page);
      expect(await overflowReport(page)).toEqual([]);
      await page.screenshot({ path: `web/test-results/shots/hooks-score-1440-${theme}-${lang}.png` });
    });
    test(`hooks-ab-1440-${theme}-${lang}`, ({ page }) => shoot(page, {
      width: 1440, theme, lang, name: `hooks-ab-1440-${theme}-${lang}`,
      after: async (p) => { await p.locator(`.hl-row[data-key="${A1}"]`).click(); },
    }));
  }
}
