// Gọi Claude Code CLI không tương tác cho skill drama-ua-cut (Chế độ JOB). cwd = repo để nạp .claude/skills.
// Quyền: chỉ đọc + ghi trong .dramacut/ của phim (permission-mode default: -p không hỏi được nên mọi ghi ngoài luật
// bị từ chối). Stream thô lưu claude.log.ndjson; sự kiện gọn (claude-stream.js) đẩy qua onEvent.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { toolEnv } from '../config.js';
import { parseLine, eventsOf, isAuthError } from './claude-stream.js';
import { lastLines } from './tool-run.js';

export const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
// Trace chốt 03/11/2026: 120 thay vì 60. Job thật 4 video đã dùng ~49 lượt (stream ghi 98 vì đếm cả lượt trả kết quả
// tool), job 10 video / nhiều tập xem ảnh dễ chạm trần 60 và không ra plan.
export const MAX_TURNS = 120;
// Cờ bắt buộc phải có trong `claude --help`; cờ tùy chọn chỉ thêm khi bản đang cài có.
// --max-turns không hiện trong help (2.1.316) nhưng vẫn nhận (đã thử: result subtype error_max_turns).
const REQUIRED = ['--output-format', '--verbose', '--add-dir', '--permission-mode', '--allowedTools'];
const KILL_GRACE_MS = 5_000;
const HELP_TIMEOUT_MS = 10_000;
const STDERR_KEEP = 64 * 1024;

export class ClaudeError extends Error {
  // code: CLAUDE_MISSING | CLAUDE_LOGIN | CLAUDE_FLAGS | CLAUDE_TIMEOUT | CLAUDE_FAILED | CLAUDE_NO_PLAN
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// Ký tự glob trong đường dẫn (vd. "4. 🟢[실사]…") phải escape thì luật quyền mới khớp đúng chữ.
// ( ) + @ không cần escape: đã thử Claude thật 05/11/2026 với "a+(b)", "a@(b)", "c!(d)", "x (y)" đều ghi được.
export const escapeGlob = (p) => p.replace(/[[\]*?{}!]/g, '\\$&');

// F14 (giảm usage): chỉ Read + ghi trong .dramacut (không Glob/Grep: digest.md đã gom đủ dữ liệu tập), chặn các tool
// làm phình context / chạy dài (Agent, ScheduleWakeup… JEM Batch02 đã mở 2 subagent và hẹn giờ 20 phút).
export const DISALLOWED = ['Bash', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'Glob', 'Grep', 'ScheduleWakeup', 'TodoWrite', 'NotebookEdit'];

// model: 'sonnet' | 'opus' (alias của CLI); effort: low | medium | high; systemPrompt: nội dung JOB.md
// F16 (Hook Lab): resume = session Claude để chat nhiều lượt; allowTools = tool thêm (ToolSearch, tool Higgsfield);
// useMcp = nạp connector của user (bỏ --strict-mcp-config); partial = chữ chạy dần (stream_event).
// F18 (dịch sub): lean = thay hẳn system prompt mặc định của Claude Code bằng systemPrompt ngắn + tắt mọi tool. Lượt
// chỉ đọc/trả chữ nên không cần ~15k token system prompt + định nghĩa tool mỗi lần (đo trên 2 tập Gold Digger).
export function claudeArgs({ prompt, cacheDir, flags, maxTurns = MAX_TURNS, model = null, effort = null, systemPrompt = null, resume = null, allowTools = [], useMcp = false, partial = false, lean = false }) {
  // "//<tuyệt đối>" trong luật quyền Claude Code = đường dẫn tính từ gốc ổ đĩa
  // Tên thư mục chữ Hàn/có dấu trên macOS thường là NFD, còn Claude ghi đường dẫn NFC: luật so từng ký tự nên phải cấp
  // cả hai dạng (cùng một thư mục trên ổ đĩa), thiếu thì mọi lần ghi bị từ chối (Gold Digger 28/12/2026).
  const writeRules = [...new Set([cacheDir, cacheDir.normalize('NFC'), cacheDir.normalize('NFD')])].flatMap((dir) => {
    const scope = `/${escapeGlob(dir)}/**`;
    return [`Write(${scope})`, `Edit(${scope})`];
  });
  // Luật ghi đi qua --settings (JSON) khi CLI có cờ này: --allowedTools tách chuỗi sai khi đường dẫn có ") " (vd.
  // "Video(영상) Batch"), luật không khớp và Claude bị từ chối ghi plan (nợ F07, đã thử thật 05/11/2026).
  // Thiếu cờ (CLI cũ) thì vẫn truyền qua --allowedTools như trước.
  const viaSettings = flags.has('--settings');
  const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--add-dir', cacheDir, '--permission-mode', 'default',
    '--allowedTools', 'Read', ...allowTools, ...(viaSettings ? [] : writeRules)];
  if (viaSettings) args.push('--settings', JSON.stringify({ permissions: { allow: writeRules } }));
  if (flags.has('--disallowedTools')) args.push('--disallowedTools', ...DISALLOWED);
  if (model && flags.has('--model')) args.push('--model', model);
  if (effort && flags.has('--effort')) args.push('--effort', effort);
  if (lean && systemPrompt && flags.has('--system-prompt')) args.push('--system-prompt', systemPrompt);
  else if (systemPrompt && flags.has('--append-system-prompt')) args.push('--append-system-prompt', systemPrompt);
  if (lean && flags.has('--tools')) args.push('--tools', '');
  if (resume && flags.has('--resume')) args.push('--resume', resume);
  if (partial && flags.has('--include-partial-messages')) args.push('--include-partial-messages');
  // Không nạp MCP server của user (job phân tích): nhanh hơn, ít token hơn, skill không cần
  if (!useMcp && flags.has('--strict-mcp-config')) args.push('--strict-mcp-config');
  args.push('--max-turns', String(maxTurns));
  return args;
}

function defaultHelp(bin) {
  return new Promise((resolve, reject) => {
    execFile(bin, ['--help'], { timeout: HELP_TIMEOUT_MS, env: toolEnv(), maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      if (err && !stdout) return reject(err);
      resolve(`${stdout}\n${stderr}`);
    });
  });
}

const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' });

export function createClaudeRunner({ bin = 'claude', cwd = REPO_ROOT, help = defaultHelp, killGraceMs = KILL_GRACE_MS } = {}) {
  let flagCache = null;

  async function flags() {
    if (flagCache) return flagCache;
    let text;
    try {
      text = await help(bin);
    } catch (err) {
      throw new ClaudeError(err.code === 'ENOENT' ? 'CLAUDE_MISSING' : 'CLAUDE_FAILED', `claude --help: ${err.message}`);
    }
    const found = new Set(text.match(/--[a-zA-Z][\w-]*/g) ?? []);
    const missing = REQUIRED.filter((f) => !found.has(f));
    if (missing.length) throw new ClaudeError('CLAUDE_FLAGS', `Claude Code không có cờ: ${missing.join(', ')}`);
    flagCache = found;
    return found;
  }

  // → { result, sessionId } (sự kiện result cuối, có thể ok:false), ném ClaudeError khi không có result.
  // onMessage nhận message thô (Hook Lab đọc tool_result của Higgsfield); env thêm biến môi trường cho lần chạy.
  async function run({ prompt, cacheDir, logFile, timeoutMs, maxTurns, model, effort, systemPrompt, resume, allowTools, useMcp, partial, lean, env = {}, signal, onEvent = () => {}, onMessage = () => {} }) {
    const args = claudeArgs({ prompt, cacheDir, flags: await flags(), maxTurns, model, effort, systemPrompt, resume, allowTools, useMcp, partial, lean });
    if (signal?.aborted) throw abortError();
    const log = logFile ? await fs.open(logFile, 'a') : null;
    // Ghi nối tiếp theo thứ tự dòng; đóng file sau khi dòng cuối đã ghi
    let pending = Promise.resolve();
    const write = (line) => { if (log) pending = pending.then(() => log.write(`${line}\n`)).catch(() => {}); };
    write(JSON.stringify({ type: 'dramacut', at: new Date().toISOString(), prompt, model, effort }));

    try {
      return await new Promise((resolve, reject) => {
        const child = spawn(bin, args, { cwd, env: { ...toolEnv(), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
        // Giải mã UTF-8 theo dòng chảy: ký tự Việt/Hàn/emoji nằm vắt hai chunk không bị vỡ
        child.stdout.setEncoding('utf8');
        child.stderr.setEncoding('utf8');
        let buf = '';
        let stderr = '';
        let result = null;
        let sessionId = null;
        let timedOut = false;
        let killTimer = null;

        const stop = () => {
          child.kill('SIGTERM');
          killTimer = setTimeout(() => child.kill('SIGKILL'), killGraceMs);
          killTimer.unref?.();
        };
        const timer = timeoutMs ? setTimeout(() => { timedOut = true; stop(); }, timeoutMs) : null;
        signal?.addEventListener('abort', stop, { once: true });
        // Bấm Tạm dừng/Hủy lúc đang mở file log: listener gắn sau khi abort sẽ không bao giờ chạy
        if (signal?.aborted) stop();

        const handle = (line) => {
          if (!line.trim()) return;
          write(line);
          const msg = parseLine(line);
          if (msg?.session_id) sessionId = msg.session_id;
          if (msg) onMessage(msg);
          for (const ev of eventsOf(msg)) {
            if (ev.kind === 'result') result = ev;
            onEvent(ev);
          }
        };
        child.stdout.on('data', (chunk) => {
          buf += chunk;
          const lines = buf.split('\n');
          buf = lines.pop();
          lines.forEach(handle);
        });
        child.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-STDERR_KEEP); });

        const done = () => {
          clearTimeout(timer);
          clearTimeout(killTimer);
          signal?.removeEventListener('abort', stop);
        };
        child.on('error', (err) => {
          done();
          reject(err.code === 'ENOENT' ? new ClaudeError('CLAUDE_MISSING', `Không tìm thấy ${bin}`) : err);
        });
        child.on('close', (code) => {
          done();
          handle(buf);
          if (signal?.aborted) return reject(abortError());
          if (timedOut) return reject(new ClaudeError('CLAUDE_TIMEOUT', `Claude chạy quá ${Math.round(timeoutMs / 60000)} phút`));
          if (result) return resolve({ result, sessionId });
          if (isAuthError(stderr)) return reject(new ClaudeError('CLAUDE_LOGIN', lastLines(stderr, 2)));
          reject(new ClaudeError('CLAUDE_FAILED', `claude thoát mã ${code}: ${lastLines(stderr, 3) || 'không có kết quả'}`));
        });
      });
    } finally {
      await pending;
      await log?.close();
    }
  }

  return { run, flags };
}
