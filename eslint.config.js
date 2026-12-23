import js from '@eslint/js';
import globals from 'globals';

export default [
  // Hook AI loads classic scripts into one scope. web/test/hook-ai-scripts.test.js lints them together.
  { ignores: ['web/hook-ai/', 'outputs/', 'node_modules/', 'dist/', 'web/test-results/', 'web/playwright-report/', '.codegraph/', 'engine-reference/', 'skills-src/', '.claude/'] },
  js.configs.recommended,
  { files: ['server/**/*.{js,cjs}', 'scripts/**/*.js', 'fixtures/**/*.js', '*.config.js', 'web/vite.config.js'], languageOptions: { globals: globals.node } },
  { files: ['web/src/**/*.js', 'web/test/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['web/e2e/**/*.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } },
];
