import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'web/e2e',
  outputDir: 'web/test-results',
  reporter: [['list'], ['html', { outputFolder: 'web/playwright-report', open: 'never' }]],
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
