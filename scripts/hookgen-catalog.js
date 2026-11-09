// Dựng danh mục model cho Xưởng hook AI (F16) từ kết quả models_explore list thật của Higgsfield.
// Dùng: node scripts/hookgen-catalog.js fixtures/higgsfield/models-<ngày>.json
// → server/src/services/hookgen/catalog-data.json. Chỉ giữ model tạo ảnh / video dùng được trong luồng ảnh → video
// (bỏ công cụ: tách nền, upscale, lồng tiếng, lipsync, sửa video…). Độ phân giải ghi rõ 480p/720p/1080p/2K/4K.
import fs from 'node:fs';
import { buildCatalog } from '../server/src/services/hookgen/catalog-build.js';

const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/hookgen-catalog.js <models.json>');
  process.exit(2);
}
const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
const out = buildCatalog(raw);
const dest = new URL('../server/src/services/hookgen/catalog-data.json', import.meta.url);
fs.writeFileSync(dest, `${JSON.stringify({ source: src.split('/').pop(), models: out }, null, 1)}\n`);
console.log(`${out.filter((m) => m.kind === 'image').length} image + ${out.filter((m) => m.kind === 'video').length} video models → ${dest.pathname}`);
