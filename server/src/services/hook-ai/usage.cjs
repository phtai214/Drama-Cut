// Local read-only usage adapters. Never return account objects or raw CLI responses.
const { spawn, execFile } = require('node:child_process'),
  readline = require('node:readline');
function sessionFirst(rows) {
  const rank = (row) => (row.minutes === 300 || /\b5\s*(?:giờ|h(?:ours?)?\b)/i.test(row.label) ? 0 : 1);
  return rows.sort((a, b) => rank(a) - rank(b) || a.left - b.left);
}
function codexLimits() {
  return new Promise((resolve, reject) => {
    const c = spawn('codex', ['app-server', '--listen', 'stdio://'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const send = (obj) => c.stdin.write(JSON.stringify(obj) + '\n');
    const stop = () => {
      clearTimeout(t);
      c.kill();
    };
    const t = setTimeout(() => {
      stop();
      reject(Error('timeout'));
    }, 13000);
    c.on('error', reject);
    c.on('close', () => {
      clearTimeout(t);
      reject(Error('closed'));
    });
    c.stdin.on('error', () => {});
    readline.createInterface({ input: c.stdout }).on('line', (line) => {
      let x;
      try {
        x = JSON.parse(line);
      } catch {
        return;
      }
      if (x.id === 1) {
        send({ method: 'initialized', params: {} });
        send({ id: 2, method: 'account/rateLimits/read', params: null });
      }
      if (x.id !== 2) return;
      stop();
      const r = x.result?.rateLimits;
      if (!r) return reject(Error('usage unavailable'));
      const groups = x.result.rateLimitsByLimitId || {};
      let rows = [];
      for (const [name, g] of Object.entries({ codex: r, ...groups })) {
        for (const slot of ['primary', 'secondary']) {
          let w = g?.[slot];
          if (!Number.isFinite(w?.usedPercent)) continue;
          let time = w.windowDurationMins;
          rows.push({
            label:
              (g.limitName || name) +
              ' · ' +
              (time === 10080 ? '7 ngày' : time % 60 === 0 ? time / 60 + ' giờ' : time + ' phút'),
            minutes: time,
            left: Math.max(0, 100 - w.usedPercent),
            resets: w.resetsAt * 1000 || null,
          });
        }
      }
      const primary = sessionFirst(rows)[0];
      if (!primary) return reject(Error('no window'));
      resolve({
        rows,
        percent: primary.left,
        credits: r.credits?.hasCredits && r.credits.balance != null ? Number(r.credits.balance) : null,
      });
    });
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'dramacut_hook_ai', version: '1', title: 'DramaCut Hook AI' } },
    });
  });
}
const read = (cmd, args) =>
  new Promise((resolve, reject) =>
    execFile(cmd, [...args, '--json'], { timeout: 10000, maxBuffer: 512000 }, (err, out) => {
      if (err) return reject(err);
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(Error('format'));
      }
    }),
  );
function gemini(data) {
  let rows = [];
  for (const group of data?.command?.data?.groups || []) {
    if (!/gemini/i.test(group.name)) continue;
    for (const b of group.buckets || []) {
      const n = b.remaining_fraction;
      if (!Number.isFinite(n) || n < 0 || n > 1) continue;
      rows.push({
        label: 'Gemini · ' + ({ '5h': '5 giờ', weekly: '7 ngày' }[b.window] || b.name),
        minutes: b.window === '5h' ? 300 : b.window === 'weekly' ? 10080 : null,
        left: Math.round(100 * n),
        resets: Date.parse(b.reset_time) || null,
      });
    }
  }
  if (rows.length) {
    sessionFirst(rows);
    return { percent: rows[0].left, rows };
  }
  function scan(x, label = '') {
    if (!x || typeof x !== 'object') return;
    let name = x.displayName || x.display_name || x.modelGroup || x.model_group || x.name || x.label || x.model || '';
    if (typeof name === 'string' && name) label = [label, name].filter(Boolean).join(' · ');
    const fraction = x.remainingFraction ?? x.remaining_fraction;
    let left = x.remainingPercent ?? x.remaining_percent ?? (Number.isFinite(fraction) ? fraction * 100 : null);
    if (Number.isFinite(left) && left >= 0 && left <= 100 && /gemini/i.test(label))
      rows.push({
        label: label.slice(0, 100),
        left: Math.round(left),
        resets: Date.parse(x.resetTime || x.reset_time) || null,
      });
    Object.entries(x).forEach(([k, v]) => scan(v, /gemini/i.test(k) ? k : label));
  }
  scan(data);
  if (!rows.length) throw Error('no supported quota');
  return { percent: sessionFirst(rows)[0].left, rows };
}
function higgs(x) {
  let credits = x.credits ?? x.balance?.credits ?? x.data?.credits ?? x.balance;
  if (!Number.isFinite(credits)) throw Error('missing credits');
  const grants = Array.isArray(x.free_gens) ? x.free_gens : [];
  const free_gens = grants
    .filter((g) => Array.isArray(g?.job_set_types) && Number.isFinite(g.remaining) && g.remaining > 0)
    .map(({ job_set_types, remaining, max_duration, parameters }) => ({
      job_set_types,
      remaining,
      max_duration,
      parameters,
    }));
  return { credits, rows: [], free_gens };
}
async function usage() {
  let results = await Promise.allSettled([
    codexLimits(),
    read('agy', ['usage']).then(gemini),
    read(require('./higgs.cjs').cli, ['account', 'status']).then(higgs),
  ]);
  return results.map((r) => (r.status === 'fulfilled' ? { ...r.value, at: Date.now() } : null));
}
module.exports = { sessionFirst, usage, gemini, higgs, read };
if (require.main === module) usage().then((x) => console.log(JSON.stringify(x)));
