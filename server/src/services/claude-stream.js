// Đọc stream-json của `claude -p --output-format stream-json --verbose` thành sự kiện gọn cho hàng đợi:
// Claude đang đọc/xem tập nào, ghi file nào, nói gì, và kết quả cuối (PLAN_OK / PLAN_FAIL / lỗi đăng nhập).
// Hàm thuần, không đụng tiến trình: test bằng fixture ndjson.

// Chữ Claude Code in ra khi chưa đăng nhập / token hết hạn (kiểm trên 2.1.x)
const AUTH_RE = /not logged in|please run \/login|invalid api key|oauth token (?:has )?expired|authentication_error/i;
// episodes/E5.json, transcripts/E5.srt = đọc chữ; sheets/E5_1.jpg, sheets/E5_h_2.jpg = xem ảnh
const READ_RE = /\/(?:episodes\/(E[\d.]+)\.json|transcripts\/(E[\d.]+)\.srt)$/;
const VIEW_RE = /\/sheets\/(E[\d.]+)_(?:h_)?\d+\.jpg$/;
const SAY_MAX = 160;

export function parseLine(line) {
  try {
    const msg = JSON.parse(line);
    return msg && typeof msg === 'object' ? msg : null;
  } catch {
    return null;
  }
}

// Dòng cuối skill in ra (SKILL.md Chế độ JOB bước 9); lấy dòng cuối cùng nếu có nhiều
export function planMarker(text = '') {
  const lines = String(text).split('\n').map((l) => l.trim()).reverse();
  for (const l of lines) {
    const ok = /^`?PLAN_OK\s+(.+?)`?$/.exec(l);
    if (ok) return { ok: true, path: ok[1] };
    const fail = /^`?PLAN_FAIL\b\s*(.*?)`?$/.exec(l);
    if (fail) return { ok: false, reason: fail[1] || null };
  }
  return null;
}

export const isAuthError = (text = '') => AUTH_RE.test(text);

function toolEvent({ name, input = {} }) {
  const file = input.file_path ?? input.path ?? null;
  if (name === 'Read' && file) {
    const view = VIEW_RE.exec(file);
    if (view) return { kind: 'view', ep: view[1], file };
    const read = READ_RE.exec(file);
    return { kind: 'read', ep: read ? read[1] ?? read[2] : null, file };
  }
  if ((name === 'Write' || name === 'Edit') && file) return { kind: 'write', file };
  return { kind: 'tool', name };
}

const firstLine = (text) => {
  const line = String(text).trim().split('\n').find((l) => l.trim()) ?? '';
  return line.length > SAY_MAX ? `${line.slice(0, SAY_MAX - 1)}…` : line;
};

// Một message của stream → danh sách sự kiện (thường 0–2)
// Tổng token của cả lần chạy (F14): modelUsage cộng mọi model (kể cả model phụ của CLI); thiếu thì lấy usage
export function usageOf(msg) {
  const models = Object.entries(msg.modelUsage ?? {});
  if (models.length) {
    const sum = (k) => models.reduce((s, [, m]) => s + (m[k] ?? 0), 0);
    return {
      models: models.map(([name]) => name),
      input: sum('inputTokens'), output: sum('outputTokens'), cacheRead: sum('cacheReadInputTokens'), cacheWrite: sum('cacheCreationInputTokens'),
    };
  }
  const u = msg.usage ?? {};
  return { models: [], input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 };
}

export function eventsOf(msg) {
  if (!msg) return [];
  if (msg.type === 'system' && msg.subtype === 'init') return [{ kind: 'init', model: msg.model ?? null, version: msg.claude_code_version ?? null }];
  if (msg.type === 'assistant') {
    return (msg.message?.content ?? []).flatMap((c) => {
      if (c.type === 'tool_use') return [toolEvent(c)];
      if (c.type === 'text' && c.text?.trim()) return [{ kind: 'say', text: firstLine(c.text) }];
      return [];
    });
  }
  if (msg.type === 'result') {
    const text = [msg.result, ...(msg.errors ?? [])].filter(Boolean).join('\n');
    return [{
      kind: 'result',
      ok: msg.is_error !== true,
      subtype: msg.subtype ?? null,
      text,
      marker: planMarker(msg.result ?? ''),
      auth: isAuthError(text),
      turns: msg.num_turns ?? null,
      costUsd: msg.total_cost_usd ?? null,
      usage: usageOf(msg),
      ms: msg.duration_ms ?? null,
      denials: (msg.permission_denials ?? []).map((d) => ({ tool: d.tool_name, file: d.tool_input?.file_path ?? null })),
    }];
  }
  return [];
}
