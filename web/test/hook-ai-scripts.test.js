import { readFileSync } from 'node:fs';
import { Linter } from 'eslint';
import js from '@eslint/js';
import globals from 'globals';
import { expect, it } from 'vitest';

it('Hook AI classic scripts are valid in their shared browser scope and load order', () => {
  const read = (file) => readFileSync(new URL('../hook-ai/' + file, import.meta.url), 'utf8');
  const scripts = Array.from(read('index.html').matchAll(/src="([^"]+\.js)"/g), (match) => match[1]);
  expect(scripts[0]).toBe('media/lucide.min.js');
  expect(scripts.at(-1)).toBe('live.js');
  const source = scripts.slice(1).map(read).join('\n');
  const issues = new Linter().verify(source, {
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, module: 'readonly', lucide: 'readonly' },
    },
    rules: js.configs.recommended.rules,
  });
  expect(issues).toEqual([]);
});
