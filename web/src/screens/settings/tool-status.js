// Từ kết quả env-check ra trạng thái hiển thị của từng công cụ (dùng chung cho bảng và Inspector)
export const TOOL_ORDER = ['ffmpeg', 'ffprobe', 'whisper', 'whisperModel', 'claude'];

export const TOOL_NAME = {
  ffmpeg: 'ffmpeg',
  ffprobe: 'ffprobe',
  whisper: 'whisper-cli',
  whisperModel: 'Whisper model',
  claude: 'Claude Code',
};

// → { tone: badge tone, key: i18n key trạng thái }
export function toolStatus(name, tool) {
  if (!tool) return { tone: 'queued', key: 'env.status.unknown' };
  if (tool.ok && name === 'claude' && !tool.loggedIn) return { tone: 'warning', key: 'env.status.login' };
  if (tool.ok) return { tone: 'done', key: 'env.status.ready' };
  if (tool.reason === 'timeout') return { tone: 'warning', key: 'env.status.timeout' };
  if (name === 'whisperModel') return { tone: 'error', key: 'env.status.noModel' };
  if (tool.reason === 'missing') return { tone: 'error', key: 'env.status.missing' };
  return { tone: 'error', key: 'env.status.error' };
}

export const needsAction = (name, tool) => toolStatus(name, tool).tone !== 'done';

// Kích thước model (byte) → "1.5 GB" theo locale
export function formatSize(bytes, lang) {
  if (!Number.isFinite(bytes)) return '';
  const gb = bytes / 1024 ** 3;
  return gb >= 1 ? `${gb.toLocaleString(lang, { maximumFractionDigits: 1 })} GB` : `${Math.round(bytes / 1024 ** 2)} MB`;
}
