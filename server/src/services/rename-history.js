// Lịch sử đổi tên video export (F11): <appSupport>/export-renames.json, mới nhất trước, giữ 200 lần.
// Story bible của phim ghi thêm bảng ID ↔ file cũ ↔ thời lượng (như mục Trace ghi tay 30/10/2026). Chỉ chèn thêm.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic, writeFileAtomic, createQueue } from '../store.js';
import { insertUnder, localStamp } from './export-bible.js';

export const RENAMED_HEADING = '## File export đã đặt tên';
const KEEP = 200;

export function renamedSection({ dir, at, items, nextId }) {
  return [
    `### ${path.basename(dir)} · ${localStamp(at)} (DramaCut Studio)`,
    `- Thư mục: ${dir}`,
    '',
    '| ID | File cũ | Thời lượng |',
    '|---|---|---|',
    ...items.map((i) => `| ${i.id} | ${i.from.replace(/\.[^.]+$/, '')} | ${i.secs}s |`),
    '',
    `ID tiếp theo: ${nextId}.`,
  ].join('\n');
}

export const undoneSection = ({ dir, at, items }) => [
  `### Hoàn tác ${path.basename(dir)} · ${localStamp(at)} (DramaCut Studio)`,
  `- Trả lại tên cũ cho ID ${items.map((i) => i.id).join(', ')}`,
].join('\n');

export function createRenameHistory({ dir, series }) {
  const file = path.join(dir, 'export-renames.json');
  const enqueue = createQueue();

  async function list() {
    const { data } = await readJson(file).catch(() => ({ data: null }));
    return Array.isArray(data) ? data : [];
  }

  const save = (fn) => enqueue(async () => {
    const next = (await fn(await list())).slice(0, KEEP);
    await writeJsonAtomic(file, next);
    return next;
  });

  // Ghi story bible trong hàng đợi của folder phim (cùng hàng với Xuất / job); phim đã bỏ khỏi thư viện thì thôi
  async function bible(seriesId, section) {
    if (!seriesId) return;
    const s = await series.get(seriesId).catch(() => null);
    if (!s?.videoDir) return;
    await series.update(seriesId, async (cur) => {
      const target = path.join(cur.videoDir, '.dramacut', 'story-bible.md');
      const old = await fs.readFile(target, 'utf8').catch((err) => {
        if (err.code === 'ENOENT') return '';
        throw err;
      });
      await writeFileAtomic(target, insertUnder(old, RENAMED_HEADING, section));
      return cur;
    });
  }

  return { list, save, bible };
}
