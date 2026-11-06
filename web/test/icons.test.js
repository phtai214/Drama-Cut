// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { icon } from '../src/lib/icons.js';

// Icon chưa đăng ký ném lỗi lúc vẽ (F13 đợt 2: thiếu PackageCheck làm Thư viện không nhận số Báo cáo).
// Quét mã nguồn: mọi tên icon dạng chuỗi phải có trong lib/icons.js.
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []));
}

describe('icon đã đăng ký', () => {
  it('mọi tên icon trong mã nguồn đều vẽ được', () => {
    const names = new Set();
    for (const f of files('web/src')) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/(?:icon\(|[iI]con: |iconName: |icon\(\w+ \? )'([A-Z][A-Za-z0-9]+)'/g)) names.add(m[1]);
      // Bảng icon theo loại: const ICON(S) = { key: 'Name', … }
      for (const block of src.matchAll(/const [A-Z_]*ICONS? = \{([^}]*)\}/g)) for (const m of block[1].matchAll(/'([A-Z][A-Za-z0-9]+)'/g)) names.add(m[1]);
    }
    expect(names.size).toBeGreaterThan(40);
    for (const n of names) expect(() => icon(n), n).not.toThrow();
  });
});
