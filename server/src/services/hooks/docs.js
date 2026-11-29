// Tài liệu hook giao kèm batch (skill drama-ua-cut, Bước 6): <V>/<V>_Hook.md cho mỗi creative loại C và
// _Docs/<SHOW>_Hook_Ideas.md gộp mọi hook của job (C: brief đủ mục; A/B: đoạn nguồn, loại cảnh, vì sao).
// Chữ trong file theo tiếng Việt như CutPlan/story bible (tài liệu giao cho team, không theo ngôn ngữ giao diện).
import { refName, secText } from './refs.js';

const SCENE_VI = { kiss: 'Hôn / cảnh nóng', fight: 'Đánh nhau / VFX', sexy: 'Sensational sexy', rescue: 'Cứu người / đỡ đòn', slap: 'Vả mặt / trả thù', caught: 'Ghen / bắt quả tang', other: 'Khác' };
const STATUS_VI = { idea: 'Ý tưởng', gen: 'Đang gen', done: 'Xong' };

// Khối code giữ prompt nguyên văn; prompt có ``` thì rào bằng nhiều dấu hơn
function codeBlock(text) {
  const longest = Math.max(2, ...(String(text).match(/`+/g) ?? []).map((s) => s.length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}text\n${text}\n${fence}`;
}

// level: cấp tiêu đề của hook (1 trong file riêng, 2 trong Hook_Ideas)
function hookSection(hook, level) {
  const H = (n) => '#'.repeat(level + n);
  const head = [hook.output, `loại ${hook.type}`, hook.tag].filter(Boolean).join(' · ');
  const out = [`${H(0)} ${head}`, ''];
  if (hook.title) out.push(`**${hook.title}**`, '');
  const meta = [`- Trạng thái: ${STATUS_VI[hook.status] ?? STATUS_VI.idea}${hook.used ? ' · đã dùng' : ''}`];
  if (hook.cliffLink) meta.push(`- Nối với: ${hook.cliffLink}`);
  out.push(...meta, '');

  if (hook.type !== 'C') {
    const s = hook.source;
    if (s) out.push(`${H(1)} Đoạn nguồn`, '', `- ${s.ep} @ ${secText(s.t)}–${secText(s.end)}s (${secText(s.end - s.t)}s)`, `- Loại cảnh: ${SCENE_VI[hook.scene] ?? SCENE_VI.other}`, '');
    if (hook.why) out.push(`${H(1)} Vì sao chọn`, '', hook.why, '');
    return out;
  }
  const part = (title, body) => body && out.push(`${H(1)} ${title}`, '', body, '');
  part('Ý tưởng', hook.idea);
  part('Start frame', hook.startFrame);
  part('Nhịp', (hook.beats ?? []).map((b) => `- ${b}`).join('\n'));
  part('Text overlay', hook.overlay);
  part('Prompt', hook.prompt && codeBlock(hook.prompt));
  part('Negative', hook.negative && codeBlock(hook.negative));
  if (hook.refs?.length) {
    out.push(`${H(1)} Ảnh tham chiếu (_Refs/)`, '', '| File | Ai / bối cảnh | Tập @ giây |', '|---|---|---|');
    for (const r of hook.refs) out.push(`| \`${refName(r)}\` | ${String(r.who).replace(/\|/g, '/')} | ${r.ep} @ ${secText(r.t)} |`);
    out.push('');
  }
  return out;
}

const join = (lines) => `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;

export const hookMd = (hook) => join(hookSection(hook, 1));

export function hookIdeasMd({ show, batch, hooks }) {
  const c = hooks.filter((h) => h.type === 'C').length;
  return join([
    `# ${show} · Hook ${batch ?? ''}`.trimEnd(), '',
    `${hooks.length} hook: ${hooks.length - c} cắt từ phim (A/B), ${c} hook AI (C). Ảnh tham chiếu ở \`_Refs/\`.`, '',
    ...hooks.flatMap((h) => hookSection(h, 2)),
  ]);
}

// Các file tài liệu (đường dẫn tương đối với thư mục batch) theo đúng bố cục docs/02
export function hookDocFiles({ show, batch, hooks }) {
  if (!hooks.length) return [];
  return [
    ...hooks.filter((h) => h.type === 'C').map((h) => ({ rel: `${h.output}/${h.output}_Hook.md`, data: hookMd(h) })),
    { rel: `_Docs/${show}_Hook_Ideas.md`, data: hookIdeasMd({ show, batch, hooks }) },
  ];
}
