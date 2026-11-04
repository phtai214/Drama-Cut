// Mục "Output đã giao" trong story-bible.md (F09): mỗi lần Xuất từ Studio thêm một tiểu mục. Chỉ chèn thêm,
// không sửa/xóa chữ nào của user hay Claude đã ghi: có sẵn mục thì chèn cuối mục đó, chưa có thì thêm cuối file.
import { hms } from './builder/timecode.js';

export const DELIVERED_HEADING = '## Output đã giao';

const pad2 = (n) => String(n).padStart(2, '0');
const localStamp = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const folderName = (dir) => dir.split('/').filter(Boolean).at(-1);

export function deliveredSection({ dir, at, summary, hooksOnly }) {
  const lines = [`### ${folderName(dir)} · ${localStamp(at)} (DramaCut Studio${hooksOnly ? ', chỉ hook' : ''})`, `- Thư mục: ${dir}`];
  for (const s of summary) {
    if (s.kind === 'body') lines.push(`- ${s.name}: body ${hms(s.timelineLen)} · ${s.eps.join(', ')}`);
    else lines.push(`- ${s.name} (${s.type || '?'}): ${s.scenario || '–'} · ${hms(s.timelineLen)}`);
  }
  return lines.join('\n');
}

export function insertDelivered(text, section) {
  const src = text ?? '';
  const start = src.split('\n').findIndex((l) => l.trim() === DELIVERED_HEADING);
  if (start < 0) return `${src.replace(/\s*$/, '')}${src.trim() ? '\n\n' : ''}${DELIVERED_HEADING}\n\n${section}\n`;
  const lines = src.split('\n');
  // Cuối mục: trước heading cấp 1–2 kế tiếp, bỏ qua dòng "# …" nằm trong khối code ```
  let fence = false;
  let end = lines.findIndex((l, i) => {
    if (i <= start) return false;
    if (/^\s*```/.test(l)) fence = !fence;
    return !fence && /^#{1,2}\s/.test(l);
  });
  if (end < 0) end = lines.length;
  while (end > start + 1 && lines[end - 1].trim() === '') end--;
  lines.splice(end, 0, '', section);
  const out = lines.join('\n');
  return out.endsWith('\n') ? out : `${out}\n`;
}
