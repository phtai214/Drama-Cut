// Kiểm tra công cụ ngoài: có cài không, phiên bản, model Whisper, Claude đã đăng nhập chưa.
// Mỗi lệnh có timeout ngắn; thiếu/treo chỉ đánh dấu ok:false kèm lệnh cài, không bao giờ ném lỗi ra route.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { toolEnv } from '../config.js';

const TIMEOUT_MS = 5_000;
const CACHE_MS = 60_000;

export const INSTALL_HINTS = {
  ffmpeg: 'brew install ffmpeg',
  ffprobe: 'brew install ffmpeg',
  whisper: 'brew install whisper-cpp',
  whisperModel: 'bash scripts/setup.sh --model',
  claude: 'npm i -g @anthropic-ai/claude-code',
  claudeLogin: 'claude auth login',
};

function defaultRun(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: TIMEOUT_MS, env: toolEnv(), maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      // whisper-cli --version thoát mã khác 0 nhưng vẫn in phiên bản: chỉ coi là lỗi khi không có output
      if (err && (err.code === 'ENOENT' || err.killed || !(stdout || stderr))) return reject(err);
      resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

async function defaultWhich(cmd) {
  for (const dir of toolEnv().PATH.split(':')) {
    const p = path.join(dir, cmd);
    try {
      await fs.access(p, fs.constants.X_OK);
      return p;
    } catch {
      // thử thư mục tiếp theo
    }
  }
  return null;
}

async function defaultFileSize(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() ? st.size : null;
  } catch {
    return null;
  }
}

const firstMatch = (text, re) => text.match(re)?.[1] ?? null;
const reason = (err) => (err?.killed ? 'timeout' : err?.code === 'ENOENT' ? 'missing' : 'error');

export function createEnvCheck({ run = defaultRun, which = defaultWhich, fileSize = defaultFileSize, now = Date.now } = {}) {
  let cached = null;

  async function binary(name, cmd, args, versionRe) {
    const bin = await which(cmd);
    if (!bin) return { ok: false, reason: 'missing', hint: INSTALL_HINTS[name] };
    try {
      const { stdout, stderr } = await run(bin, args);
      return { ok: true, path: bin, version: firstMatch(`${stdout}\n${stderr}`, versionRe) };
    } catch (err) {
      return { ok: false, path: bin, reason: reason(err), hint: INSTALL_HINTS[name] };
    }
  }

  async function claude() {
    const base = await binary('claude', 'claude', ['--version'], /^\s*(\d+\.\d+\.\d+)/m);
    if (!base.ok) return base;
    // Lệnh chính thức, không tốn token; output JSON có loggedIn
    try {
      const { stdout } = await run(base.path, ['auth', 'status', '--json']);
      const status = JSON.parse(stdout);
      const loggedIn = status.loggedIn === true;
      return { ...base, loggedIn, plan: loggedIn ? status.subscriptionType ?? null : null, hint: loggedIn ? undefined : INSTALL_HINTS.claudeLogin };
    } catch (err) {
      return { ...base, loggedIn: false, authReason: reason(err), hint: INSTALL_HINTS.claudeLogin };
    }
  }

  async function model(modelPath) {
    if (!modelPath) return { ok: false, reason: 'missing', hint: INSTALL_HINTS.whisperModel };
    const size = await fileSize(modelPath);
    return size == null
      ? { ok: false, path: modelPath, reason: 'missing', hint: INSTALL_HINTS.whisperModel }
      : { ok: true, path: modelPath, size, version: path.basename(modelPath) };
  }

  async function check({ whisperModel, refresh = false } = {}) {
    if (!refresh && cached && cached.whisperModel === whisperModel && now() - cached.at < CACHE_MS) return cached.result;
    const [ffmpeg, ffprobe, whisper, whisperModelRes, claudeRes] = await Promise.all([
      binary('ffmpeg', 'ffmpeg', ['-version'], /version\s+(\S+)/),
      binary('ffprobe', 'ffprobe', ['-version'], /version\s+(\S+)/),
      binary('whisper', 'whisper-cli', ['--version'], /version:?\s*(\S+)/i),
      model(whisperModel),
      claude(),
    ]);
    const result = {
      tools: { ffmpeg, ffprobe, whisper, whisperModel: whisperModelRes, claude: claudeRes },
      checkedAt: new Date(now()).toISOString(),
    };
    cached = { at: now(), whisperModel, result };
    return result;
  }

  return { check };
}
