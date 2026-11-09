// Đọc câu trả lời cuối của Claude ở Hook Lab (F16): một khối JSON (```json … ``` hoặc object cuối bài).
// Hàm thuần. JSON thiếu/sai → ném lỗi có mã để lượt đó báo rõ, session vẫn nguyên.
const MAX_OPTIONS = 4;

export class ReplyError extends Error {
  constructor(message) {
    super(message);
    this.code = 'BAD_REPLY';
  }
}

// Khối ```json cuối cùng; không có thì object {…} cân ngoặc cuối cùng trong bài
export function extractJson(text = '') {
  const fences = [...String(text).matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)];
  const candidates = fences.map((m) => m[1]).reverse();
  const s = String(text);
  const end = s.lastIndexOf('}');
  if (end >= 0) {
    let depth = 0;
    for (let i = end; i >= 0; i--) {
      if (s[i] === '}') depth++;
      else if (s[i] === '{' && --depth === 0) {
        candidates.push(s.slice(i, end + 1));
        break;
      }
    }
  }
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch {
      // thử ứng viên kế tiếp
    }
  }
  return null;
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Lượt chat → { reply, options[] } (options đã có id o<n> tính tiếp từ số phương án đang có)
export function parseChatReply(text, { nextIndex = 1 } = {}) {
  const v = extractJson(text);
  if (!v || !str(v.reply)) throw new ReplyError('Claude did not return the expected JSON block');
  const options = (Array.isArray(v.options) ? v.options : []).slice(0, MAX_OPTIONS)
    .filter((o) => o && str(o.title) && (str(o.imagePrompt) || str(o.videoPrompt)))
    .map((o, i) => ({
      id: `o${nextIndex + i}`,
      title: str(o.title),
      idea: str(o.idea),
      beats: Array.isArray(o.beats) ? o.beats.map(str).filter(Boolean) : [],
      imagePrompt: str(o.imagePrompt),
      videoPrompt: str(o.videoPrompt),
      from: 'claude',
    }));
  return { reply: str(v.reply), options };
}

// Lượt gen → { jobs: [{ jobId, status, urls[] }], cost, error }
export function parseGenReply(text) {
  const v = extractJson(text);
  if (!v) throw new ReplyError('Claude did not return the expected JSON block');
  const jobs = (Array.isArray(v.jobs) ? v.jobs : []).map((j) => ({
    jobId: str(j.job_id ?? j.jobId),
    status: str(j.status) || 'unknown',
    urls: (Array.isArray(j.urls) ? j.urls : []).map(str).filter((u) => u.startsWith('https://')),
  })).filter((j) => j.jobId);
  const cost = Number.isFinite(Number(v.cost)) && v.cost !== null && v.cost !== '' ? Number(v.cost) : null;
  return { jobs, cost, error: str(v.error) || null, uploads: Array.isArray(v.uploads) ? v.uploads : [] };
}
