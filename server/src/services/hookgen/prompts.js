// Prompt từng lượt của Xưởng hook AI (F16). Hàm thuần. Lượt chat chỉ nói chuyện + đề xuất phương án;
// lượt gen làm đúng các bước tool Higgsfield (khảo sát 09/11/2026), tham số do server đã kiểm, Claude không tự đổi.
import fs from 'node:fs';
import { HIGGSFIELD_PREFIX } from './connectors.js';

export const SYSTEM_PROMPT = fs.readFileSync(new URL('./hookgen-prompt.md', import.meta.url), 'utf8');
// Lượt gen / chấm điểm chỉ chuyển tiếp: không dùng system prompt sáng tác, không tự duyệt nội dung prompt
// (Trace chốt 09/11/2026: Higgsfield tự kiểm duyệt, chặn thì trả nsfw và app báo GEN_NSFW)
export const RELAY_SYSTEM_PROMPT = [
  'Bạn là bộ chuyển tiếp lệnh tool Higgsfield cho DramaCut Studio. Prompt và tham số do editor đã chốt.',
  'Gửi prompt nguyên văn, không sửa, không đánh giá hay từ chối vì nội dung: Higgsfield tự kiểm duyệt và trả lỗi nếu chặn.',
  'Làm đúng các bước trong tin nhắn, kết thúc bằng đúng một khối ```json theo dạng được yêu cầu. Không bịa job id, URL hay số credit.',
].join('\n');
const T = (name) => `${HIGGSFIELD_PREFIX}${name}`;
export const GEN_TOOLS = ['ToolSearch', ...['media_upload', 'media_confirm', 'generate_image', 'generate_video', 'jobs_wait'].map(T)];
export const SCORE_TOOLS = ['ToolSearch', ...['media_confirm', 'virality_predictor', 'jobs_wait', 'job_display'].map(T)];
const MAX_POLLS = 40;

const CHAT_CONTRACT = 'Trả lời ngắn (tối đa ~120 chữ) bằng văn bản thường, không tiêu đề markdown. Kết thúc bằng khối ```json {"reply": "<trả lời editor, tiếng Việt>", "options": [{"title": "…", "idea": "<tiếng Việt>", "beats": ["0–2s …"], "imagePrompt": "<EN, start frame, dùng @Image1…>", "videoPrompt": "<EN, chuyển động cho image-to-video>"}]}. "options" chỉ có khi bạn đề xuất hoặc sửa phương án (tối đa 4), không thì để [].';

function hookContext(hook, cast) {
  const lines = [
    `Hook: ${hook.output} (loại C, mức độ ${hook.tag ?? 'romance'}).`,
    hook.title ? `Tiêu đề brief: ${hook.title}` : null,
    hook.idea ? `Ý tưởng brief: ${hook.idea}` : null,
    hook.startFrame ? `Start frame: ${hook.startFrame}` : null,
    hook.beats?.length ? `Nhịp: ${hook.beats.join(' | ')}` : null,
    hook.cliffLink ? `Nối với cliffhanger: ${hook.cliffLink}` : null,
    hook.prompt ? `Prompt brief: ${hook.prompt}` : null,
    hook.negative ? `Negative: ${hook.negative}` : null,
  ];
  if (cast.length) {
    lines.push('Ảnh ref nhân vật (Read được):');
    cast.forEach((c) => lines.push(`- ${c.who}: ${c.files.join(', ')}`));
  }
  return lines.filter(Boolean).join('\n');
}

// Lượt đầu gửi đủ bối cảnh; lượt sau (--resume) chỉ gửi lời editor + nhắc hợp đồng
export function chatPrompt({ hook, cast = [], text, first }) {
  return [first ? hookContext(hook, cast) : null, `Editor: ${text}`, CHAT_CONTRACT].filter(Boolean).join('\n\n');
}

// Bước 1 của lượt gen có ảnh ref máy: xin URL tải lên rồi dừng (server tự PUT file, rồi mới confirm)
export function uploadPrompt(files) {
  return [
    `Dùng ToolSearch với query "select:${T('media_upload')}". Gọi ${T('media_upload')} đúng một lần với files: ${JSON.stringify(files)}.`,
    'Không gọi tool nào khác. Dừng ngay sau đó.',
    'Kết thúc bằng khối ```json {"uploads": [{"filename": "…", "media_id": "…"}]}.',
  ].join('\n');
}

// Bước 2: confirm ảnh vừa tải (nếu có) → generate với params y nguyên → jobs_wait tới khi xong → báo kết quả
export function generatePrompt({ kind, params, confirmIds = [], quote = false }) {
  const tool = T(kind === 'image' ? 'generate_image' : 'generate_video');
  const load = `Dùng ToolSearch với query "select:${[confirmIds.length ? T('media_confirm') : null, tool, quote ? null : T('jobs_wait')].filter(Boolean).join(',')}".`;
  const steps = [load];
  if (confirmIds.length) steps.push(`Gọi ${T('media_confirm')} với type "image" và media_ids ${JSON.stringify(confirmIds)}.`);
  if (quote) {
    steps.push(`Gọi ${tool} với params ${JSON.stringify({ ...params, get_cost: true })} (chỉ báo giá, không tạo job).`);
    steps.push('Kết thúc bằng khối ```json {"cost": <số credit từ kết quả tool hoặc null>, "jobs": [], "error": null}.');
  } else {
    steps.push(`Gọi ${tool} đúng một lần với params ${JSON.stringify({ ...params, use_unlim: false })}. Không đổi tham số nào.`);
    steps.push('Nếu kết quả có recovery_tool thì gọi nó ngay như tool hướng dẫn. Nếu báo lỗi (hết credit, nsfw, tham số sai) thì dừng, không thử lại.');
    steps.push(`Lấy các job_id vừa trả về, gọi ${T('jobs_wait')} (jobs [{index, job_id}], timeout_seconds 15) lặp lại tới khi mọi job kết thúc (completed/failed/nsfw), tối đa ${MAX_POLLS} lần.`);
    steps.push('Kết thúc bằng khối ```json {"jobs": [{"job_id": "…", "status": "…", "urls": ["https://…"]}], "cost": <credit nếu tool trả về, không thì null>, "error": <lý do ngắn hoặc null>}. URL chép nguyên văn từ kết quả tool.');
  }
  steps.push('Gửi trường prompt nguyên văn như trên. Không giải thích dài, không hỏi lại editor, không gọi tool Higgsfield nào khác.');
  return steps.join('\n');
}

// Chấm điểm một video bằng Virality Predictor (F16 đợt 2): id = job_id video đã gen trên Higgsfield, hoặc media_id
// video vừa tải lên (confirm trước). Chờ tới khi có điểm, báo kết quả thô nguyên văn để server tự đọc số.
export function viralityPrompt({ id, confirm = false }) {
  const tools = [confirm ? T('media_confirm') : null, T('virality_predictor'), T('jobs_wait'), T('job_display')].filter(Boolean);
  return [
    `Dùng ToolSearch với query "select:${tools.join(',')}".`,
    confirm ? `Gọi ${T('media_confirm')} với type "video" và media_id "${id}".` : null,
    `Gọi ${T('virality_predictor')} đúng một lần với action "create" và params ${JSON.stringify({ model: 'virality_predictor', medias: [{ role: 'video', id }] })}.`,
    `Lấy job_id vừa trả về, gọi ${T('jobs_wait')} (jobs [{index: 0, job_id}], timeout_seconds 15) lặp lại tới khi job kết thúc (completed/failed, tối đa ${MAX_POLLS} lần).`,
    `Job completed thì gọi ${T('job_display')} đúng một lần với id = job_id đó (số liệu nằm trong trường analysis của kết quả; preview chỉ trả link dashboard, không dùng).`,
    'Nếu báo lỗi (video quá dài, hết credit, định dạng sai) thì dừng, không thử lại.',
    'Kết thúc bằng khối ```json {"job_id": "…", "status": "completed|failed", "metrics": null, "error": <lý do ngắn hoặc null>}. Không chép số liệu (server tự đọc kết quả tool), không bịa số.',
  ].filter(Boolean).join('\n');
}
