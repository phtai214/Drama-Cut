// Sinh lại đáp án golden: chạy engine-reference/build_cuts.py cho mọi fixtures/plans/*.json.
// Python ghi đè vào outdir của từng plan (fixtures/expected/<tên>), không xóa file nào.
// <uuid> của XML ngẫu nhiên mỗi lần chạy: thay bằng rỗng để sinh lại không làm đổi file trong git.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PLANS = path.join(ROOT, 'fixtures/plans');

try {
  execFileSync('python3', ['--version'], { stdio: 'ignore' });
} catch {
  console.error('python3 not found: install Xcode Command Line Tools (xcode-select --install)');
  process.exit(1);
}

for (const file of fs.readdirSync(PLANS).filter((f) => f.endsWith('.json')).sort()) {
  console.log(`== ${file}`);
  // cwd = gốc repo vì đường dẫn srt/outdir trong plan mẫu là tương đối
  execFileSync('python3', ['engine-reference/build_cuts.py', path.join('fixtures/plans', file)], { cwd: ROOT, stdio: 'inherit' });
  const { outdir } = JSON.parse(fs.readFileSync(path.join(PLANS, file), 'utf8'));
  for (const rel of fs.readdirSync(path.join(ROOT, outdir), { recursive: true }).filter((f) => f.endsWith('.xml'))) {
    const xml = path.join(ROOT, outdir, rel);
    fs.writeFileSync(xml, fs.readFileSync(xml, 'utf8').replace(/<uuid>[^<]*<\/uuid>/g, '<uuid></uuid>'));
  }
}
