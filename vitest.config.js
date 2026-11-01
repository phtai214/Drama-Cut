import { defineConfig } from 'vitest/config';

// Test web cần DOM thì khai báo `// @vitest-environment jsdom` ở đầu file
export default defineConfig({
  test: { include: ['server/test/**/*.test.js', 'web/test/**/*.test.js'] },
});
