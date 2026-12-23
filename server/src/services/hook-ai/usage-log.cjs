'use strict';
// One line per AI run, kept on this machine. It holds names, models and token counts, never prompts or replies.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
let file = null,
  listener = null;
function configure(dir, onRecord) {
  file = path.join(dir, 'usage.jsonl');
  listener = onRecord;
}
const short = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 160) : '');
// The page names the film and hook in a header, so the text sent to the AI stays the same.
function labels(header) {
  try {
    const x = JSON.parse(decodeURIComponent(header));
    return { film: short(x.film), name: short(x.name) };
  } catch {
    return { film: '', name: '' };
  }
}
// Codex prints events, one per line. Antigravity prints one object.
function tokens(out, gpt) {
  try {
    if (!gpt) {
      const u = JSON.parse(out).usage;
      return count(u.input_tokens, u.output_tokens, u.cache_read_tokens, u.total_tokens);
    }
    const turns = out
      .split('\n')
      .filter((line) => line.includes('"turn.completed"'))
      .map((line) => JSON.parse(line).usage);
    const sum = (k) => turns.reduce((n, u) => n + (u[k] || 0), 0);
    return turns.length ? count(sum('input_tokens'), sum('output_tokens'), sum('cached_input_tokens')) : null;
  } catch {
    return null;
  }
}
const count = (input, output, cached, total) =>
  Number.isFinite(input) && Number.isFinite(output)
    ? { input, output, cached: cached || 0, total: Math.max(total || 0, input + output) }
    : null;
function record(entry) {
  if (!file) return;
  const line = JSON.stringify({ id: crypto.randomUUID(), at: Date.now(), ...entry }) + '\n';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    fs.appendFileSync(file, line, { mode: 0o600 });
  } catch {
    /* A full disk must not fail the AI run itself. */
  }
  listener?.();
}
function read(limit = 5000) {
  if (!file || !fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .slice(-limit - 1)
    .flatMap((line) => {
      try {
        return line ? [JSON.parse(line)] : [];
      } catch {
        return [];
      }
    });
}
module.exports = { configure, labels, tokens, record, read };
