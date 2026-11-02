import { test, expect } from '@playwright/test';
import { withPrefs, gotoReady, ENV_MISSING, QUOTAS, GD_SERIES, JEM_SERIES } from './helpers.js';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('server thật: đổi giá trị lưu xuống settings.json, reload vẫn còn', async ({ page }) => {
  // Không mock: chạy qua server e2e (thư mục settings tạm). Đặt lại trước để chạy lặp vẫn đúng.
  await page.request.put('/api/settings', { data: { editor: '', theme: 'light', density: 'comfy', quotas: [] } });
  await page.addInitScript(() => localStorage.clear());
  await gotoReady(page, '#/settings');
  await expect(page.locator('.set-save')).toHaveAttribute('data-state', 'saved');

  const editor = page.getByLabel('Tên editor');
  await editor.fill('trace');
  await editor.press('Enter');
  await page.locator('.settings').getByRole('radio', { name: 'Tối' }).click();
  await page.locator('.settings').getByRole('radio', { name: 'Gọn' }).click();

  await expect.poll(async () => (await page.request.get('/api/settings')).json())
    .toMatchObject({ editor: 'trace', theme: 'dark', density: 'compact', stored: true });

  // Xóa cache trình duyệt: giá trị phải đến từ server
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('.settings').waitFor();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.getByLabel('Tên editor')).toHaveValue('trace');
});

test('Cài đặt: thanh mục cuộn tới mục, chỉ tiêu dẫn sang Thư viện', async ({ page }) => {
  await withPrefs(page, { quotas: QUOTAS });
  await gotoReady(page, '#/settings');
  await expect(page.locator('.set-nav__link')).toHaveText(['Hồ sơ', 'Xuất', 'Giao diện', 'Công cụ', 'Dữ liệu']);
  await page.locator('.set-nav__link', { hasText: 'Công cụ' }).click();
  await expect(page.locator('.set-nav__link', { hasText: 'Công cụ' })).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#set-profile')).toContainText('4 phim · 30 video');
  await page.getByRole('button', { name: 'Mở Thư viện' }).click();
  await expect(page).toHaveURL(/#\/library$/);
});

test('Cài đặt › Dữ liệu: mở Finder, bỏ phim có xác nhận, xóa tên đã lưu', async ({ page }) => {
  const { puts, seriesPuts } = await withPrefs(page, { quotas: QUOTAS, recentTitles: ['Gold Digger', 'Bound to the Italian Don'] }, { series: [GD_SERIES, JEM_SERIES] });
  await gotoReady(page, '#/settings');
  await page.locator('.set-nav__link', { hasText: 'Dữ liệu' }).click();
  const rows = page.locator('#set-data tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('4');
  await rows.first().getByRole('button', { name: 'Mở trong Finder' }).click();
  await expect.poll(() => seriesPuts.find((p) => p.sub === 'reveal')?.body).toEqual({ videoDir: GD_SERIES.videoDir });

  await rows.nth(1).getByRole('button', { name: 'Bỏ khỏi Thư viện' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bỏ phim khỏi Thư viện?' });
  await expect(dialog).toContainText("Jared's Estranged Mate");
  await dialog.getByRole('button', { name: 'Bỏ khỏi Thư viện' }).click();
  await expect(dialog).toBeHidden();
  expect(seriesPuts.find((p) => p.sub === 'remove').body).toEqual({ videoDir: JEM_SERIES.videoDir });
  await expect(rows).toHaveCount(1);

  await page.getByRole('button', { name: 'Gold Digger ×' }).click();
  await expect.poll(() => puts.findLast((p) => p.recentTitles)?.recentTitles).toEqual(['Bound to the Italian Don']);
});

test('thiếu ffmpeg/whisper/model, Claude chưa đăng nhập: hiện lệnh cài, badge vàng, không lỗi', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await withPrefs(page, {}, { env: ENV_MISSING });
  await gotoReady(page, '#/settings');

  const cmds = page.locator('.set-tools .set-cmd__text');
  await expect(cmds).toHaveText(['brew install ffmpeg', 'brew install ffmpeg', 'brew install whisper-cpp', 'bash scripts/setup.sh --model', 'claude auth login']);
  await expect(page.locator('tr[data-tool="claude"] .badge')).toHaveText('Cần đăng nhập');
  await expect(page.locator('tr[data-tool="ffmpeg"] .badge')).toHaveText('Chưa cài');
  await expect(page.locator('.top__claude')).toHaveAttribute('data-state', 'login');

  // Sao chép lệnh → clipboard + toast; bấm nút không chọn hàng
  await page.locator('tr[data-tool="whisper"] .set-cmd button').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('brew install whisper-cpp');
  await expect(page.locator('.toast')).toContainText('Đã sao chép');
  await expect(page.locator('tr[data-tool="whisper"]')).toHaveAttribute('aria-selected', 'false');
  expect(errors).toEqual([]);
});

test('chọn hàng công cụ mở Inspector (chuột và bàn phím)', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/settings');
  await page.locator('tr[data-tool="claude"]').click();
  await expect(page.locator('.tool-insp__title')).toHaveText('Claude Code');
  await expect(page.locator('.tool-insp')).toContainText('2.1.316');
  await page.locator('tr[data-tool="ffmpeg"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tool-insp__title')).toHaveText('ffmpeg');
  await expect(page.locator('tr[data-tool="ffmpeg"]')).toHaveAttribute('aria-selected', 'true');
});

test('server tắt: màn vẫn mở, báo không kết nối, badge đỏ', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 502, body: '' }));
  await gotoReady(page, '#/settings');
  await expect(page.locator('.set-save')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('.top__claude')).toHaveAttribute('data-state', 'offline');
  await expect(page.locator('.set-tools .set-error')).toBeVisible();
  await expect(page.locator('.toast')).toContainText('Không kết nối được server');
});

test('giao diện áp ngay: độ trong suốt, giảm trong suốt, giảm chuyển động; menu thanh trên khớp theo', async ({ page }) => {
  const { puts } = await withPrefs(page, { quotas: QUOTAS });
  await gotoReady(page, '#/settings');
  const html = page.locator('html');

  const slider = page.getByRole('slider', { name: 'Độ trong suốt' });
  await slider.fill('100');
  await expect.poll(() => html.evaluate((el) => el.style.getPropertyValue('--glass-blur-user'))).toBe('12px');
  await expect.poll(() => puts.some((p) => p.transparency === 100)).toBe(true);

  await page.getByRole('switch', { name: 'Giảm độ trong suốt' }).click();
  await expect(html).toHaveAttribute('data-display', 'solid');
  await expect(slider).toBeDisabled();

  await page.getByRole('switch', { name: 'Giảm chuyển động' }).click();
  await expect(html).toHaveAttribute('data-motion', 'reduce');

  await page.locator('.settings').getByRole('radio', { name: 'Tối' }).click();
  await page.getByRole('button', { name: 'Giao diện' }).click();
  await expect(page.locator('#appearance-menu').getByRole('radio', { name: 'Tối' })).toHaveAttribute('aria-checked', 'true');

  // Chỉ tiêu hiện ở cuối sidebar
  await expect(page.locator('.side__quota-row')).toHaveCount(4);
});

test('tên editor có dấu cách báo lỗi ngay, ví dụ tên file cập nhật', async ({ page }) => {
  await withPrefs(page, {});
  await gotoReady(page, '#/settings');
  const editor = page.getByLabel('Tên editor');
  await editor.fill('trace nguyen');
  await expect(page.getByText('Tên có ký tự không dùng được trong tên file')).toBeVisible();
  await editor.fill('trace');
  await expect(page.locator('.set-sample')).toContainText('_1080x1920_trace_');
});

test.describe('mục Xuất', () => {
  const folderValue = (page) => page.locator('.set-path-value');

  test('đổi thư mục qua hộp thoại, bấm Hủy thì giữ nguyên, mở Finder', async ({ page }) => {
    const { puts } = await withPrefs(page, {});
    const picks = [{ path: '/Users/trace/Exports/GD' }, { path: null, canceled: true }];
    await page.route('**/api/system/pick-folder', (route) => route.fulfill({ json: picks.shift() }));
    let revealed = 0;
    await page.route('**/api/system/reveal', (route) => { revealed += 1; return route.fulfill({ json: { path: '/Users/trace/Exports/GD' } }); });
    await gotoReady(page, '#/settings');
    await expect(folderValue(page)).toHaveText('/Users/trace/Downloads/claude_output');

    await page.getByRole('button', { name: 'Đổi thư mục' }).click();
    await expect(folderValue(page)).toHaveText('/Users/trace/Exports/GD');
    expect(puts.filter((p) => 'outputRoot' in p).at(-1)).toEqual({ outputRoot: '/Users/trace/Exports/GD' });

    const before = puts.length;
    await page.getByRole('button', { name: 'Đổi thư mục' }).click();
    await expect(page.getByRole('button', { name: 'Đổi thư mục' })).toHaveAttribute('aria-busy', 'false');
    expect(puts.length).toBe(before);
    await expect(folderValue(page)).toHaveText('/Users/trace/Exports/GD');

    await page.getByRole('button', { name: 'Mở trong Finder' }).click();
    await expect.poll(() => revealed).toBe(1);
  });

  test('thư mục không ghi được: báo lỗi, giữ đường dẫn cũ', async ({ page }) => {
    await withPrefs(page, {});
    await page.route('**/api/system/pick-folder', (route) => route.fulfill({ json: { path: '/Volumes/ReadOnly' } }));
    await gotoReady(page, '#/settings');
    // Đăng ký sau mockApi nên được ưu tiên: PUT outputRoot bị server từ chối
    await page.route('**/api/settings', (route) => (route.request().method() === 'PUT'
      ? route.fulfill({ status: 400, json: { error: 'x', code: 'VALIDATION', fields: ['outputRoot'], reason: 'notWritable' } })
      : route.fallback()));
    await page.getByRole('button', { name: 'Đổi thư mục' }).click();
    await expect(page.getByRole('alert')).toHaveText('Không ghi được vào thư mục này. Chọn thư mục khác.');
    await expect(folderValue(page)).toHaveText('/Users/trace/Downloads/claude_output');
  });

  test('đường dẫn có chữ Hàn/emoji: cảnh báo vàng', async ({ page }) => {
    await withPrefs(page, { outputRoot: '/Users/trace/Downloads/4. 🟢[실사]Gold Digger' });
    await gotoReady(page, '#/settings');
    await expect(page.locator('.field__msg.is-warn')).toBeVisible();
    await expect(page.locator('.field__msg.is-warn')).toContainText('Premiere có thể báo lỗi');
  });

  test('định dạng: mặc định XML + SRT, luôn giữ ít nhất một timeline', async ({ page }) => {
    const { puts } = await withPrefs(page, {});
    await gotoReady(page, '#/settings');
    const xml = page.getByRole('button', { name: 'XML (Premiere)' });
    const edl = page.getByRole('button', { name: 'EDL (CMX3600)' });
    const srt = page.getByRole('button', { name: 'SRT phụ đề' });
    await expect(xml).toHaveAttribute('aria-pressed', 'true');
    await expect(edl).toHaveAttribute('aria-pressed', 'false');
    await expect(srt).toHaveAttribute('aria-pressed', 'true');
    await expect(xml).toBeDisabled();

    await edl.click();
    await expect(xml).toBeEnabled();
    await xml.click();
    await expect(edl).toBeDisabled();
    await srt.click();
    await expect.poll(() => puts.filter((p) => p.exportFormats).at(-1)?.exportFormats).toEqual(['edl']);
  });
});
