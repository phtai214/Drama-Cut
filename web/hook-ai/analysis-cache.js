'use strict';
// Keep JPEGs out of the project snapshot. A separate record holds each video's samples.
async function analysisKey(kind, data) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  return 'film-v4-' + kind + '-' + Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
}
const cacheRead = (key) => imgDB(key).catch(() => null);
async function cacheWrite(key, value) {
  try {
    await imgDB(key, value);
    return true;
  } catch {
    return false;
  }
}
async function scanSamples(f, count) {
  const file = f.file;
  if (file.size && file.lastModified) {
    try {
      const probes = [];
      if (file.url) probes.push(file.url);
      else
        for (const pos of [0, Math.floor(file.size / 2), Math.max(0, file.size - 4096)]) {
          probes.push(Array.from(new Uint8Array(await file.slice(pos, pos + 4096).arrayBuffer())));
        }
      f.sampleKey = await analysisKey('samples', [
        file.webkitRelativePath || f.name,
        file.size,
        file.lastModified,
        count,
        probes,
      ]);
      const data = await cacheRead(f.sampleKey);
      if (data?.seconds && data.samples?.length === count) {
        Object.assign(f, data, { preview: data.samples[0].jpeg, reused: true });
        return;
      }
    } catch {
      /* Fall through to decoding. */
    }
  }
  await sampleMedia(f, count);
  if (!f.samples.length) return;
  f.sampleKey ||= await analysisKey('samples', [f.name, f.seconds, f.samples]);
  if (!(await cacheWrite(f.sampleKey, { seconds: f.seconds, samples: f.samples }))) delete f.sampleKey;
}
const pauseAnalysis = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function stopAnalysisJob(job, handle) {
  await cacheWrite(handle, { job: null });
  await fetch('/api/hook-ai/analyze/' + encodeURIComponent(job) + '/stop', {
    method: 'POST',
    headers: { 'X-Hook-Lab': 'studio', 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => {});
}
// "run" is optional. Setting run.stopped ends the wait and the AI process behind it.
async function analyzePacket(data, run) {
  const done = aiStart(data.writer),
    reply = {};
  try {
    return await waitPacket(data, run, reply);
  } finally {
    done(reply.response);
  }
}
async function waitPacket(data, run, reply) {
  const headers = { 'X-Hook-Lab': 'studio' },
    label = data.byClip ? [data.clips[0].name, data.clips.at(-1).name].join(' → ') : data.focus,
    about = taskHeader(analyzing ? sourcePath : state.film?.name, label);
  // Keep a job handle through tab reloads and lost connections. Remove it when consumed.
  const handle = await analysisKey('pending', data);
  const saved = await cacheRead(handle);
  let job = saved?.at > Date.now() - 20 * 60000 ? saved.job : null;
  let response;
  const until = Date.now() + 760000;
  let failures = 0;
  while (true) {
    if (run?.stopped) {
      if (job) await stopAnalysisJob(job, handle);
      throw Error('stopped');
    }
    if (Date.now() > until) throw Error('timeout');
    if (job) {
      try {
        response = await fetch('/api/hook-ai/analyze/' + encodeURIComponent(job), {
          headers,
          cache: 'no-store',
          signal: AbortSignal.timeout(15000),
        });
        if (response.status >= 500 && response.status !== 504) throw Error();
        failures = 0;
      } catch {
        if (++failures >= 6) throw Error('network');
        await pauseAnalysis(1500);
        continue;
      }
      if (response.status === 404 && job === saved?.job) {
        job = null;
        continue;
      }
      if (response.status !== 202) {
        await cacheWrite(handle, { job: null });
        break;
      }
    } else {
      try {
        response = await fetch('/api/hook-ai/analyze', {
          method: 'POST',
          headers: { ...headers, ...about, 'Content-Type': 'application/json', Prefer: 'respond-async' },
          body: JSON.stringify(data),
        });
      } catch {
        throw Error('network');
      }
      if (response.status !== 202) break;
      job = (await response.json()).job;
      if (!job) throw Error('format');
      await cacheWrite(handle, { job, at: Date.now() });
    }
    await pauseAnalysis(['pitches', 'expand'].includes(data.task) ? 600 : 1500);
  }
  reply.response = response;
  if (response.status === 409) throw Error('busy');
  if (response.status === 413) throw Error('size');
  if (response.status === 404) throw Error('expired');
  const value = await response.json();
  if (!response.ok) throw Error(value.error);
  return value;
}
let partialReport;
function savePartial() {
  if (partialReport?.rows.length)
    exportReport('Ghi chú tạm · ' + partialReport.name + '\n\n' + reportText(partialReport.rows));
}
async function analysisPlan(packet, force = false) {
  const base = { writer: packet.writer, effort: packet.effort, note: packet.note, count: 1, summaryOnly: true };
  const episodeSettings = packet.quickScan ? { ...base, effort: 'low' } : base;
  const entries = pairSources(packet).entries;
  const lookup = new Map();
  for (let i = 0; i < entries.length; i += 8) {
    const chunk = await Promise.all(
      entries.slice(i, i + 8).map(async (entry) => {
        const key = await analysisKey('episode', [episodeSettings, entry]);
        const saved = !force && (await cacheRead(key));
        const hit = Array.isArray(saved) && saved.length && saved.every((r) => r.name === entry.name && hasSummary(r));
        return [entry.name, { key, hit, rows: hit ? saved : [], outstanding: 0 }];
      }),
    );
    for (const [name, item] of chunk) lookup.set(name, item);
  }
  const missing = entries.filter((e) => !lookup.get(e.name).hit);
  const parts = [],
    positions = [];
  const groups = analysisParts(packet, missing);
  const offsets = new Map();
  for (const group of groups) for (const c of group.clips) lookup.get(c.name).outstanding++;
  for (const group of groups) {
    const indices = group.clips.map((c) => {
      const n = offsets.get(c.name) || 0;
      offsets.set(c.name, n + 1);
      return n;
    });
    // Very long subtitles span requests. Recover successful fragments in their original order.
    if (!force && group.clips.length === 1) {
      const target = lookup.get(group.clips[0].name);
      if (target.outstanding > 1 || indices[0] > 0) {
        const row = await cacheRead(target.key + '-part-' + indices[0]);
        if (row?.name === group.clips[0].name && hasSummary(row)) {
          target.rows[indices[0]] = row;
          if (--target.outstanding === 0) target.hit = true;
          continue;
        }
      }
    }
    positions.push(indices);
    parts.push(group);
  }
  const summaryKey = () =>
    analysisKey(
      packet.quickScan ? 'overview-' + packet.effort : 'overview',
      Array.from(lookup.values(), (v) => [v.key, v.rows]),
    );
  const summary = !parts.length && !force && (await cacheRead(await summaryKey()));
  const signature = await analysisKey(packet.quickScan ? 'project-' + packet.effort : 'project', [
    sourcePath,
    libraryInfo?.id,
    Array.from(lookup.values(), (v) => v.key),
  ]);
  // Older projects predate signatures. Only reconnect when every cached episode and its source settings agree.
  let previous = !force && state.projects?.find((p) => p.signature === signature);
  if (!force && !packet.quickScan && !previous && summary && !parts.length) {
    const savedRows = JSON.stringify(Array.from(lookup.values()).flatMap((item) => item.rows));
    previous = state.projects?.find(
      (p) =>
        !p.signature &&
        p.name === sourcePath &&
        p.libraryId === libraryInfo?.id &&
        p.writer === base.writer &&
        p.effort === base.effort &&
        p.note === base.note &&
        JSON.stringify(p.rows) === savedRows,
    );
  }
  return {
    signature,
    previous,
    episodeSettings,
    base,
    lookup,
    parts,
    positions,
    summaryKey,
    summary: hasSummary(summary) ? summary : null,
  };
}
async function analyzeAll(packet, view, plan, run) {
  const { base, lookup, parts, positions, summaryKey, summary } = plan;
  const reused = Array.from(lookup.values()).filter((x) => x.hit).length;
  const rows = () => Array.from(lookup.values()).flatMap((x) => x.rows.filter(Boolean));
  partialReport = { name: sourcePath, rows: rows() };
  let cursor = 0,
    done = 0,
    fail,
    writeFailed = false;
  const active = new Set();
  function progress() {
    view.stage(
      'Đang phân tích · ' + done + ' / ' + parts.length + ' nhóm',
      'Dùng lại ' +
        reused +
        ' tập · ' +
        [...active]
          .map((i) => 'Nhóm ' + (i + 1) + ' · ' + parts[i].clips[0].name + ' → ' + parts[i].clips.at(-1).name)
          .join('  /  '),
      done,
      parts.length,
    );
  }
  async function worker() {
    while (!fail && cursor < parts.length) {
      const i = cursor++,
        part = parts[i];
      active.add(i);
      progress();
      try {
        const response = await analyzePacket({ ...plan.episodeSettings, ...part, byClip: true }, run);
        if (!part.clips.every((_, j) => hasSummary(response['clip' + (j + 1)]))) throw Error('format');
        for (const [j, c] of part.clips.entries()) {
          const target = lookup.get(c.name);
          target.rows[positions[i][j]] = {
            name: c.name,
            subtitles: c.subtitles,
            frames: part.frames.filter((f) => f.name === c.name).length,
            ...response['clip' + (j + 1)],
          };
          const index = positions[i][j];
          if (
            (target.outstanding > 1 || target.rows.length > 1) &&
            !(await cacheWrite(target.key + '-part-' + index, target.rows[index]))
          )
            writeFailed = true;
          if (--target.outstanding === 0 && !(await cacheWrite(target.key, target.rows))) writeFailed = true;
        }
        done++;
        partialReport.rows = rows();
      } catch (error) {
        fail ||= { error, i };
      } finally {
        active.delete(i);
        progress();
      }
    }
  }
  if (parts.length) await Promise.all([worker(), worker()]);
  if (fail) {
    view.currentStage = 'Đang phân tích nhóm ' + (fail.i + 1) + ' / ' + parts.length;
    throw fail.error;
  }
  if ([...lookup.values()].some((x) => x.outstanding || !x.rows.length)) throw Error('format');
  let story = summary;
  if (!story) {
    view.stage('Đang tổng hợp mạch phim', 'Đã đối chiếu ' + lookup.size + ' video · Dùng lại ' + reused + ' tập');
    const report = rows(),
      all = reportText(report);
    const frames = packet.frames.filter(
      (_, i, a) =>
        a.length <= 8 || i === 0 || Math.floor((i * 7) / (a.length - 1)) !== Math.floor(((i - 1) * 7) / (a.length - 1)),
    );
    story = await analyzePacket(
      {
        ...base,
        frames,
        clips: [{ name: 'Đối chiếu các tập' }],
        subs: [{ name: 'Ghi chú theo tập', text: all.length <= 24000 ? all : episodeDigest(report, 24000) }],
      },
      run,
    );
    if (!hasSummary(story)) throw Error('format');
    if (!(await cacheWrite(await summaryKey(), story))) writeFailed = true;
  }
  const samples = films.filter((f) => f.sampleKey).map((f) => ({ name: f.name, key: f.sampleKey }));
  return {
    story: story.story,
    evidence: story.evidence,
    limits: story.limits,
    rows: rows(),
    hooks: [],
    pitches: [],
    samples,
    reused,
    cacheIssue: writeFailed || films.some((f) => f.samples.length && !f.sampleKey),
  };
}
