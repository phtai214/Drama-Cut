// F04: Thư viện + Wizard bước 1 với dữ liệu quét thật của Gold Digger (server giả theo trang)
import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, QUOTAS, GD_SERIES, JEM_SERIES } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test('Thư viện: phim đã quét + chỉ tiêu chưa có folder, Inspector có thước tập và cảnh báo', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const rows = page.locator('.dt tbody tr[data-key]');
  await expect(rows).toHaveCount(4);
  // Chỉ tiêu "Mistaken for a Gold Digger" ghép theo tên vào phim đã quét, 3 chỉ tiêu còn lại chưa có folder
  await expect(rows.first()).toContainText('Mistaken for a Gold Digger');
  await expect(rows.first()).toContainText('0/4');
  await expect(rows.nth(1)).toContainText('Chưa chọn folder video');

  const insp = page.locator('.lib-insp');
  await expect(insp.locator('.ruler__seg')).toHaveCount(35);
  await expect(insp.locator('.ruler__seg.is-branch')).toHaveCount(1);
  await expect(insp.locator('.ruler__run-label')).toHaveText('E1–E5 · 23.976 fps');
  await expect(insp.locator('.item')).toContainText(['E1–E5: 23.976 fps, khác 24 fps', 'E2.1: 2_A.mp4 → 2_2.srt, tên SRT lệch']);

  // Chọn hàng chỉ tiêu bằng phím ↓ → Inspector đổi sang "Quét folder"
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(insp.getByRole('button', { name: 'Quét folder' })).toBeVisible();
});

test('Thư viện: lọc có số đếm, tìm, xóa lọc, sắp xếp theo cột', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const rows = page.locator('.dt tbody tr[data-key]');

  await page.getByRole('button', { name: 'Trạng thái' }).click();
  await expect(page.locator('.facet__option', { hasText: 'Chưa quét' }).locator('.facet__count')).toHaveText('3');
  await page.locator('.facet__option', { hasText: 'Cần chú ý' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('.toolbar__count')).toHaveText('1 / 4');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Xóa lọc' }).click();
  await expect(rows).toHaveCount(4);
  await page.getByRole('searchbox', { name: 'Tìm phim' }).fill('italian');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Bound to the Italian Don');
  await page.getByRole('searchbox', { name: 'Tìm phim' }).fill('');

  const header = page.locator('th', { hasText: 'Phim' });
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first()).toContainText('Bound to the Italian Don');
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('Mistaken for a Gold Digger');
});

test('Thêm series: gõ "gd" → Enter chọn folder gợi ý → 6 video → thêm & quét, không rời Thư viện', async ({ page }) => {
  const { puts, seriesPuts } = await withPrefs(page, {});
  await gotoReady(page, '#/library');
  await page.getByRole('button', { name: 'Thêm series' }).click();
  const dialog = page.getByRole('dialog', { name: 'Thêm series' });
  const name = dialog.getByRole('combobox', { name: 'Tên phim' });
  await expect(name).toBeFocused();
  await name.pressSequentially('gd');
  await expect(dialog.getByRole('option').first()).toContainText('Gold Digger');
  await expect(dialog.getByRole('option')).toHaveCount(1);
  await name.press('Enter');
  await expect(name).toHaveValue('Gold Digger');
  await expect(dialog.locator('.add-folder')).toContainText('35 tập');
  // Đường dẫn macOS lưu chữ Hàn dạng NFD nên chỉ so phần ASCII
  await expect(dialog.locator('.add-folder')).toContainText('SRT: Subtitle(');
  await expect(dialog.getByLabel('Mã')).toHaveValue('GD');

  await dialog.getByRole('radio', { name: '6' }).click();
  await expect(dialog.locator('.add-count__rule')).toHaveText('2 body: B1 3:00–3:30 cho 3 video · B2 6:15–6:45 cho 3 video');
  await dialog.getByRole('button', { name: 'Thêm & quét' }).click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/library$/);
  expect(seriesPuts[0]).toEqual({ sub: 'scan', body: { videoDir: GD_SERIES.videoDir } });
  expect(seriesPuts[1]).toMatchObject({ id: 'gd', sub: 'meta', body: { title: 'Gold Digger', code: 'GD', kind: 'original' } });
  await expect.poll(() => puts.findLast((p) => p.quotas)).toMatchObject({ quotas: [{ title: 'Gold Digger', target: 6, seriesId: 'gd' }], recentTitles: ['Gold Digger'] });
  await expect(page.locator('.dt tbody tr[aria-selected="true"]')).toContainText('Gold Digger');
  await expect(page.locator('.lib-insp .lib-quota__input')).toHaveValue('6');
  // Toast có nút đi tiếp: mở Tạo output đúng phim, bước 1 hiện chỉ tiêu + chia body
  await page.locator('.toast').getByRole('button', { name: 'Tạo output' }).click();
  await expect(page).toHaveURL(/#\/wizard\/gd$/);
  await expect(page.locator('.wiz-quota .lib-quota__input')).toHaveValue('6');
  await expect(page.locator('.wiz-quota')).toContainText('2 body: B1 3:00–3:30 cho 3 video');
});

test('Tạo output ở thanh bên: danh sách phim + xem trước, lọc nhanh, ↑↓ Enter, nút Bắt đầu; nút trên hàng Thư viện', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS, recentSeries: [{ id: 'jem', at: '2026-11-01T08:00:00.000Z' }, { id: 'gd', at: '2026-10-31T08:00:00.000Z' }] }, { series: [GD_SERIES, JEM_SERIES] });
  await gotoReady(page, '#/library');
  await page.getByRole('link', { name: /Tạo output/ }).click();
  await expect(page).toHaveURL(/#\/wizard$/);
  const rows = page.locator('.pick-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Jared's Estranged Mate");
  await expect(rows.first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Thêm series' })).toHaveCount(0);
  // Panel xem trước: gợi ý batch theo chỉ tiêu, thước tập, nút Bắt đầu BatchNN
  const pv = page.locator('.pick-pv');
  await expect(pv.locator('.pick-pv__title')).toHaveText("Jared's Estranged Mate");
  await expect(pv.locator('.pick-pv__grid')).toContainText('6');
  await expect(pv.locator('.ruler__seg').first()).toBeVisible();
  await expect(pv.getByRole('button', { name: /Bắt đầu Batch/ })).toBeVisible();
  // ↓ đổi phim đang xem, Enter mở bước 1
  await page.locator('.pick-list').focus();
  await page.keyboard.press('ArrowDown');
  await expect(pv.locator('.pick-pv__title')).toHaveText('Mistaken for a Gold Digger');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/wizard\/gd$/);
  await expect(page.locator('.wiz-series')).toHaveText('Mistaken for a Gold Digger');

  // Mở xong thì phim này lên đầu lịch sử; lọc "Mở gần đây" có số đếm
  await page.getByRole('button', { name: 'Đổi phim' }).click();
  await expect(rows.first()).toContainText('Mistaken for a Gold Digger');
  const warn = page.getByRole('radio', { name: /Có cảnh báo/ });
  const n = Number(await warn.getAttribute('data-count'));
  await warn.click();
  await expect(rows).toHaveCount(n);
  await page.getByRole('radio', { name: 'Tất cả' }).click();

  // Thư viện: nút Tạo output trên hàng mở thẳng bước 1
  await page.goto('/#/library');
  await page.locator('tr', { hasText: "Jared's Estranged Mate" }).first().getByRole('button', { name: 'Tạo output' }).click();
  await expect(page).toHaveURL(/#\/wizard\/jem$/);
});

test('Thêm series: tên mới không có folder → chỉ lưu chỉ tiêu; tên đã dùng hiện lại trong gợi ý', async ({ page }) => {
  const { puts } = await withPrefs(page, { recentTitles: ['Dragon Girl\'s New Choice'] });
  await gotoReady(page, '#/library');
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog', { name: 'Thêm series' });
  const name = dialog.getByRole('combobox', { name: 'Tên phim' });
  await name.pressSequentially('drag');
  await expect(dialog.getByRole('option')).toHaveText(['Dragon Girl\'s New Choice']);
  await expect(dialog.locator('.combo__group')).toHaveText(['Đã dùng']);
  await name.fill('Phim lead mới');
  await dialog.getByRole('spinbutton').fill('10');
  await dialog.getByRole('button', { name: 'Thêm chỉ tiêu' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => puts.findLast((p) => p.quotas)?.quotas).toEqual([{ title: 'Phim lead mới', target: 10 }]);
  await expect(page.locator('.dt tbody tr[aria-selected="true"]')).toContainText('Chưa chọn folder video');
});

test('Hàng chỉ tiêu chưa có folder: Quét folder mở hộp thoại với tên, số và folder trùng tên chọn sẵn', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS });
  await gotoReady(page, '#/library');
  await page.locator('tr', { hasText: 'Jared' }).getByRole('button', { name: 'Quét folder' }).click();
  const dialog = page.getByRole('dialog', { name: 'Thêm series' });
  await expect(dialog.getByRole('combobox', { name: 'Tên phim' })).toHaveValue("Jared's Estranged Mate");
  await expect(dialog.getByRole('spinbutton')).toHaveValue('6');
  await expect(dialog.locator('.add-folder')).toContainText('40 tập');
  await expect(dialog.locator('.add-notice')).toContainText('đã có chỉ tiêu 6 video');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('Inspector: sửa chỉ tiêu tại chỗ, menu … xóa chỉ tiêu', async ({ page }) => {
  const { puts } = await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES] });
  await gotoReady(page, '#/library');
  const input = page.locator('.lib-insp .lib-quota__input');
  await expect(input).toHaveValue('4');
  await input.fill('5');
  await expect(page.locator('.lib-insp__rule')).toContainText('2 body');
  await input.press('Enter');
  await expect.poll(() => puts.findLast((p) => p.quotas)?.quotas[0]).toEqual({ title: 'Mistaken for a Gold Digger', target: 5, seriesId: 'gd' });
  await page.locator('.lib-insp').getByRole('button', { name: 'Thao tác khác' }).click();
  await page.getByRole('menuitem', { name: 'Xóa chỉ tiêu' }).click();
  await expect.poll(() => puts.findLast((p) => p.quotas)?.quotas.length).toBe(3);
});

test('Wizard bước 1: bảng ghép đúng, ô cảnh báo, sửa SRT và nhánh phụ gửi lên server', async ({ page }) => {
  const { seriesPuts } = await withPrefs(page, {}, { series: [GD_SERIES] });
  await gotoReady(page, '#/wizard/gd');
  const row = (file) => page.locator(`tr[data-key="${file}"]`);
  await expect(page.locator('.map-table tbody tr')).toHaveCount(35);
  await expect(row('2_A.mp4').locator('.map-srt .menu-select__value')).toHaveText('2_2.srt');
  await expect(row('2_B.mp4').locator('.map-srt .menu-select__value')).toHaveText('2_1.srt');
  await expect(row('2_A.mp4').locator('td.map-warn')).toHaveCount(2); // fps + SRT lệch tên
  await expect(row('6.mp4').locator('td.map-warn')).toHaveCount(0);
  await expect(page.locator('.alert--warn')).toContainText('mục cần chú ý');

  await row('11.mp4').locator('.map-srt .menu-select__trigger').click();
  await page.getByRole('option', { name: 'Không có SRT' }).click();
  await expect(row('11.mp4').locator('.map-status')).toContainText('Thiếu SRT');
  await row('2_.mp4').locator('.map-branch').check();
  expect(seriesPuts.map((p) => p.body.episodes[0])).toEqual([{ file: '11.mp4', srt: null }, { file: '2_.mp4', branch: true }]);

  // Nhãn sai dạng bị từ chối, không gửi
  await row('3.mp4').locator('.map-label').fill('tap 3');
  await row('3.mp4').locator('.map-label').press('Enter');
  await expect(page.locator('.toast')).toContainText('E12');
  expect(seriesPuts).toHaveLength(2);
});

test('Wizard: phim không còn trong Thư viện → màn báo, về Thư viện', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/wizard/khong-co');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy phim' })).toBeVisible();
});

test('Thư viện dashboard: KPI, chỉ tiêu theo phim, hoạt động gần đây, Tiếp tục làm đủ chữ, bấm Cảnh báo để lọc, Lưới nhớ qua reload', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS }, { series: [GD_SERIES, JEM_SERIES] });
  await gotoReady(page, '#/library');
  const kpis = page.locator('.dash-kpi');
  await expect(kpis).toHaveCount(4);
  await expect(kpis.nth(3)).toContainText('/40');
  await expect(page.locator('.dash-quota__row').first()).toBeVisible();
  await expect(page.locator('.dash-quota__total')).toContainText('/');
  await expect(page.locator('.dash-activity__row').first()).toBeVisible();
  // Thẻ Tiếp tục làm: chữ trên nền đặc, nút không bị cắt chữ
  const cards = page.locator('.dash-card');
  await expect(cards).toHaveCount(2);
  const clipped = await page.locator('.dash-card .btn').evaluateAll((els) => els.filter((b) => b.scrollWidth > b.clientWidth + 1).length);
  expect(clipped).toBe(0);
  // Bấm hàng chỉ tiêu → chọn phim ở bảng
  await page.locator('.dash-quota__row', { hasText: "Jared's" }).click();
  await expect(page.locator('.dt tbody tr[aria-selected="true"]')).toContainText("Jared's");
  // Bấm ô Cảnh báo tập → bộ lọc Trạng thái = Cần chú ý
  await page.locator('.dash-kpi', { hasText: 'Cảnh báo tập' }).click();
  await expect(page.locator('.dt tbody tr[data-key]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Xóa lọc' }).click();
  await page.getByRole('radio', { name: 'Lưới' }).click();
  const tiles = page.locator('.lib-tile');
  await expect(tiles).toHaveCount(4);
  await tiles.nth(1).click();
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('.lib-gallery')).toBeVisible();
  await page.getByRole('radio', { name: 'Bảng' }).click();
  await expect(page.locator('.dt')).toBeVisible();
});
