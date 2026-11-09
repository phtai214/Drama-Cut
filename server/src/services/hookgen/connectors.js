// Trạng thái connector Higgsfield (F16): đọc `claude mcp list` (chính lệnh Claude Code dùng, không tốn token),
// cache 60s. Connector claude.ai do user bấm Connect trên claude.ai; tool chỉ đọc trạng thái, không tự đăng nhập.
import { execFile } from 'node:child_process';
import { toolEnv } from '../../config.js';

const CACHE_MS = 60_000;
const LIST_TIMEOUT_MS = 45_000;
// Connector có đủ tool tạo ảnh/video (claude.ai Higgsfield AI chỉ có balance/models/workspace)
export const HIGGSFIELD = 'claude.ai Higgsfield';
export const HIGGSFIELD_PREFIX = 'mcp__claude_ai_Higgsfield__';
// Connector claude.ai ở `-p` kết nối nền; không chờ thì lượt đầu chạy trước khi Higgsfield sẵn sàng (khảo sát 09/11/2026)
export const MCP_ENV = { MCP_CONNECTION_NONBLOCKING: 'false', CLAUDE_CODE_MCP_CONNECTOR_PREWAIT_MS: '8000' };

// "claude.ai Higgsfield: https://mcp.higgsfield.ai/mcp - ✔ Connected" → { name, url, status }
export function parseMcpList(text = '') {
  const out = [];
  for (const line of String(text).split('\n')) {
    const m = /^(.+?):\s+(\S+.*?)\s+-\s+(?:✔|✗|!|⚠)?\s*(.+)$/.exec(line.trim());
    if (!m) continue;
    const label = m[3].trim().toLowerCase();
    const status = label.startsWith('connected') ? 'connected' : label.includes('auth') ? 'needs-auth' : 'failed';
    out.push({ name: m[1].trim(), url: m[2].trim(), status });
  }
  return out;
}

export function higgsfieldStatus(servers) {
  const hf = servers.find((s) => s.name === HIGGSFIELD) ?? servers.find((s) => /higgsfield/i.test(s.name) && !/ AI$/.test(s.name));
  if (!hf) return { connected: false, status: 'missing', server: null };
  return { connected: hf.status === 'connected', status: hf.status, server: hf.name };
}

function defaultList(bin) {
  return new Promise((resolve, reject) => {
    execFile(bin, ['mcp', 'list'], { timeout: LIST_TIMEOUT_MS, env: toolEnv(), maxBuffer: 1 << 20 }, (err, stdout) => {
      if (err && !stdout) return reject(err);
      resolve(String(stdout));
    });
  });
}

export function createConnectors({ bin = 'claude', list = defaultList, now = Date.now } = {}) {
  let cache = null;
  let pending = null;

  async function check() {
    try {
      return { ...higgsfieldStatus(parseMcpList(await list(bin))), checkedAt: new Date(now()).toISOString() };
    } catch (err) {
      return { connected: false, status: err.code === 'ENOENT' ? 'no-claude' : 'error', server: null, checkedAt: new Date(now()).toISOString() };
    }
  }

  // refresh: bỏ cache (nút "Kiểm tra lại"); nhiều request cùng lúc dùng chung một lần gọi
  async function higgsfield({ refresh = false } = {}) {
    if (!refresh && cache && now() - cache.at < CACHE_MS) return cache.value;
    pending ??= check().then((value) => {
      cache = { at: now(), value };
      return value;
    }).finally(() => { pending = null; });
    return pending;
  }

  return { higgsfield };
}
