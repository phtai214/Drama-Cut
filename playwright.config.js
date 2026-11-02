import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'web/e2e',
  outputDir: 'web/test-results',
  reporter: [['list'], ['html', { outputFolder: 'web/playwright-report', open: 'never' }]],
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:5175',
    ...devices['Desktop Chrome'],
  },
  // Cặp server riêng (4319/5175) với thư mục settings tạm, làm mới mỗi lần chạy:
  // không đụng settings thật của user và bản `npm run dev` đang mở
  webServer: {
    command: 'export DRAMACUT_HOME="${TMPDIR:-/tmp}/dramacut-e2e" DRAMACUT_OUTPUT_ROOT="${TMPDIR:-/tmp}/dramacut-e2e/claude_output" && rm -rf "$DRAMACUT_HOME" && DRAMACUT_PORT=4319 DRAMACUT_WEB_PORT=5175 npm run dev',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
