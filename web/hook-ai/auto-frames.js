'use strict';
// One pass finds sharp frames of both characters and the setting: scan the episodes on this Mac, let the AI
// read numbered contact sheets, then reopen the chosen moments at full size and keep the sharpest neighbour.
const autoRuns = new Map();
const autoLimit = { episodes: 8, frames: 400, sheets: 18, lead: 3, checks: 24 };
const autoPhases = ['scan', 'match', 'sharpen', 'isolate'];
const autoParts = {
  person: [
    ['face', 'face', 'Cận mặt'],
    ['side', 'extra', 'Nghiêng'],
    ['body', 'body', 'Toàn thân'],
    ['outfit', 'outfit', 'Trang phục'],
  ],
  scene: [
    ['wide', 'scene', 'Toàn cảnh'],
    ['stage', 'stage', 'Chỗ diễn'],
    ['reverse', 'extra', 'Góc khác'],
    ['texture', 'texture', 'Đồ vật'],
  ],
};
const autoKey = () => state.film.id + ':' + state.h;
const autoPhase = (run) =>
  run.phase === 'scan'
    ? 'Đang quét video ' + run.done + ' / ' + run.total + ' khung'
    : run.phase === 'match'
      ? 'AI đang nhận diện nhân vật và bối cảnh'
      : run.phase === 'sharpen'
        ? 'Đang lấy khung nét ' + run.done + ' / ' + run.total
        : 'AI đang tách riêng từng nhân vật và bối cảnh';

// Small fingerprint of a frame: enough to spot repeats, black frames and a cut between neighbours.
function frameLook(canvas) {
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  c.getContext('2d').drawImage(canvas, 0, 0, 9, 8);
  const d = c.getContext('2d').getImageData(0, 0, 9, 8).data,
    grey = Array.from({ length: 72 }, (_, i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11),
    mean = grey.reduce((a, b) => a + b, 0) / 72,
    bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(grey[y * 9 + x] > grey[y * 9 + x + 1]);
  return {
    bits,
    tone: Array.from(d).filter((_, i) => i % 4 < 3),
    mean,
    spread: Math.sqrt(grey.reduce((a, b) => a + (b - mean) ** 2, 0) / 72),
  };
}
const lookGap = (a, b) => a.bits.reduce((n, bit, i) => n + (bit !== b.bits[i]), 0) + Math.abs(a.mean - b.mean) / 8;
// Variety matters more than raw sharpness: every episode gets its share of cells, filled by the frames that differ
// most from those already chosen. Otherwise one well-lit talking head would push a whole character out.
function pickFrames(list, max) {
  const usable = list.filter((f) => f.look.mean >= 20 && f.look.mean <= 242 && f.look.spread >= 7),
    names = [...new Set(usable.map((f) => f.name))],
    share = max / (names.length + autoLimit.lead - 1),
    kept = names.flatMap((name, n) =>
      varied(
        usable.filter((f) => f.name === name),
        Math.floor(share * (n ? 1 : autoLimit.lead)),
      ),
    );
  return list.filter((f) => kept.includes(f));
}
const toneGap = (a, b) => a.tone.reduce((n, x, i) => n + Math.abs(x - b.tone[i]), 0) / a.tone.length;
const sameShot = 12;
function varied(frames, room) {
  const middle = frames.map((f) => f.sharp).sort((a, b) => a - b)[Math.floor(frames.length / 2)],
    clear = frames.filter((f) => f.sharp > middle * 0.2),
    kept = [];
  let left = clear.map((f) => ({ f, gap: Infinity }));
  while (left.length && kept.length < room) {
    const next = left.reduce((a, b) => (b.gap > a.gap || (b.gap === a.gap && b.f.sharp > a.f.sharp) ? b : a));
    if (next.gap < sameShot) break;
    // The sharpest frame of that shot stands for it.
    const shot = left.filter((x) => toneGap(x.f.look, next.f.look) < sameShot).map((x) => x.f),
      best = shot.reduce((a, b) => (b.sharp > a.sharp ? b : a));
    kept.push(best);
    left = left
      .filter((x) => !shot.includes(x.f))
      .map((x) => ({ f: x.f, gap: Math.min(x.gap, toneGap(x.f.look, best.look)) }));
  }
  return kept;
}
async function scanEpisodes(run, sources) {
  const list = [];
  // The cited episode comes first and gets a larger share: the hook continues from there.
  const share = autoLimit.frames / (sources.length + autoLimit.lead - 1);
  run.total = autoLimit.frames;
  for (const [n, source] of sources.entries()) {
    const count = Math.round(share * (n ? 1 : autoLimit.lead));
    let movie;
    try {
      movie = await openMovie(source);
      const { video } = movie,
        width = Math.round(video.videoWidth * Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight)));
      for (let i = 0; i < count; i++) {
        if (run.stopped) return [];
        const at = (video.duration * (i + 0.5)) / count;
        await seekStill(video, at);
        const canvas = frameCanvas(video, width),
          look = frameLook(canvas);
        list.push({ name: source.name, source, at, canvas, look, sharp: clarity(canvas) / (look.spread ** 2 + 60) });
        run.done++;
        paintAuto(run);
      }
    } catch {
      run.skipped.push(source.name);
    } finally {
      movie?.close();
    }
  }
  return list;
}
function contactSheets(frames) {
  const tall = frames[0].canvas.height > frames[0].canvas.width,
    [cols, rows, w, h] = tall ? [4, 2, 270, 480] : [3, 3, 426, 240],
    sheets = [];
  for (let start = 0; start < frames.length; start += cols * rows) {
    const c = document.createElement('canvas'),
      g = c.getContext('2d'),
      cells = frames.slice(start, start + cols * rows);
    c.width = cols * w;
    c.height = Math.ceil(cells.length / cols) * h;
    g.font = 'bold 26px sans-serif';
    cells.forEach(({ canvas }, i) => {
      const x = (i % cols) * w,
        y = Math.floor(i / cols) * h,
        fit = Math.min((w - 4) / canvas.width, (h - 4) / canvas.height);
      g.drawImage(canvas, x + 2, y + 2, canvas.width * fit, canvas.height * fit);
      g.fillStyle = '#000';
      g.fillRect(x + 2, y + 2, 48, 36);
      g.fillStyle = '#fff';
      g.fillText(String(start + i + 1), x + 10, y + 30);
    });
    let q = 0.84,
      jpeg = c.toDataURL('image/jpeg', q);
    while (jpeg.length > 335000 && q > 0.3) jpeg = c.toDataURL('image/jpeg', (q -= 0.08));
    sheets.push({
      name: 'Bảng ' + (sheets.length + 1),
      time: 'Khung ' + (start + 1) + '–' + (start + cells.length),
      jpeg,
    });
  }
  return sheets;
}
function autoGroups(data, frames, script) {
  // Each role keeps several candidates, because the best looking frame may not separate from a neighbour.
  const read = (parts, answer) =>
    parts.map(([key, role, label]) => ({
      role,
      label,
      options: (String(answer[key] || '').match(/\d+/g) || [])
        .slice(0, 4)
        .map((n) => frames[n - 1])
        .filter(Boolean),
    }));
  const people = data.roles.map((r, a) => {
    const known = script.cast[a].some((s) => s.toLowerCase().includes(r.name.toLowerCase()));
    return {
      a,
      subject: r.name,
      identity: r.visual[0] !== 'NONE' ? { name: r.name, visual: r.visual } : null,
      picks: read(autoParts.person, known ? r : {}),
    };
  });
  return [
    ...people,
    {
      a: 2,
      subject: '',
      near: data.scene.match === 'near',
      missing: noneText(data.scene.missing),
      picks: read(autoParts.scene, data.scene),
    },
  ];
}
const noneText = (s) => (/^\W*none\W*$/i.test(s || '') ? '' : shortText(s || '', 60));
const optionsOf = (groups) => groups.flatMap((g) => g.picks.flatMap((p) => p.options));
async function sharpen(run, groups) {
  const frames = [...new Set(optionsOf(groups))];
  run.phase = 'sharpen';
  run.done = 0;
  run.total = frames.length;
  paintAuto(run);
  for (const source of new Set(frames.map((f) => f.source))) {
    const movie = await openMovie(source);
    try {
      const { video } = movie;
      for (const f of frames.filter((x) => x.source === source)) {
        if (run.stopped) return;
        let best = { at: f.at, score: -1 };
        for (let d = -4; d <= 4; d++) {
          const at = Math.max(0, Math.min(video.duration - 0.05, f.at + d * 0.06));
          await seekStill(video, at);
          const c = frameCanvas(video, f.canvas.width),
            score = clarity(c);
          // A neighbour across a cut shows something else, so it never replaces the frame the AI chose.
          if (score > best.score && lookGap(frameLook(c), f.look) < 12) best = { at, score };
        }
        await seekStill(video, best.at);
        f.shot = { ...(await nativeCapture(video)), at: best.at, name: source.name };
        f.jpeg = stillJpeg(video);
        run.done++;
        paintAuto(run);
      }
    } finally {
      movie.close();
    }
  }
}
function stillJpeg(video) {
  const c = frameCanvas(
    video,
    Math.round(video.videoWidth * Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight))),
  );
  let q = 0.86,
    jpeg = c.toDataURL('image/jpeg', q);
  while (jpeg.length > 335000 && q > 0.3) jpeg = c.toDataURL('image/jpeg', (q -= 0.08));
  return jpeg;
}
// Where the characters are and what they touch decides which view of the place is useful.
const hookAction = (script) =>
  [script.opening?.[1], ...(script.beats || []).flatMap((b) => [b.action?.[1], b.camera?.[1]])]
    .filter(Boolean)
    .join(' ')
    .slice(0, 2400);
// A second look at each candidate marks where everyone stands and how much of the subject shows,
// so nobody else reaches the reference and every angle is what its label says.
async function isolate(run, groups, writer, script) {
  const asks = groups.flatMap((g) => [...new Set(g.picks.flatMap((p) => p.options))].map((frame) => ({ g, frame })));
  run.phase = 'isolate';
  paintAuto(run);
  paintTasks();
  const batches = Array.from({ length: Math.ceil(asks.length / autoLimit.checks) }, (_, i) =>
    asks.slice(i * autoLimit.checks, (i + 1) * autoLimit.checks),
  );
  // The server reads two packets at a time, so later groups wait for a free lane.
  await Promise.all(
    [0, 1].map(async (lane) => {
      for (let i = lane; i < batches.length && !run.stopped; i += 2) await checkFrames(run, batches[i], writer, script);
    }),
  );
  if (run.stopped) return;
  for (const g of groups)
    await (g.a === 2 ? placeScene : placePerson)(
      run,
      g,
      asks.filter((x) => x.g === g),
    );
  for (const g of groups) for (const p of g.picks) delete p.options;
}
// Another analysis may be using the server; this one waits for its turn instead of losing the whole scan.
async function patientPacket(run, packet) {
  for (let tries = 0; ; tries++)
    try {
      return await analyzePacket(packet, run);
    } catch (e) {
      if (e.message !== 'busy' || tries > 40 || run.stopped) throw e;
      await pauseAnalysis(3000);
    }
}
async function checkFrames(run, asks, writer, script) {
  const { boxes } = await patientPacket(run, {
    writer,
    effort: 'low',
    count: 1,
    task: 'isolate',
    note: '',
    clips: [...new Set(asks.map((x) => x.frame.name))].map((name) => ({ name })),
    frames: asks.map(({ frame }, i) => ({ name: 'Ảnh ' + (i + 1), time: timecode(frame.shot.at), jpeg: frame.jpeg })),
    subs: [
      {
        name: 'targets',
        text: JSON.stringify(
          asks.map(({ g }, i) =>
            g.a === 2
              ? { image: i + 1, target: 'scene' }
              : { image: i + 1, target: 'person', name: g.subject, look: g.identity?.visual || script.cast[g.a] },
          ),
        ),
      },
    ],
  });
  asks.forEach((ask, i) => {
    const b = boxes[i];
    ask.framing = framings.indexOf(String(b.framing).trim().toLowerCase());
    ask.view = String(b.view).trim().toLowerCase();
    ask.other = /other/i.test(b.outfit);
    ask.box = cleanArea(b, ask.g.a === 2);
    ask.crowd = coveredArea(readBoxes(b.others));
  });
}
async function placePick(run, p, frame, box) {
  if (run.stopped) return;
  const shot = await cropShot(frame.shot, box);
  Object.assign(p, shot, { url: URL.createObjectURL(shot.blob), on: true });
}
const framings = ['face', 'bust', 'waist', 'knee', 'full'];
// How well a checked frame serves each angle. Zero means it cannot carry that label.
const angleScore = {
  face: ({ framing: f, view }) =>
    f > 2 || !['front', 'three-quarter'].includes(view) ? 0 : (view === 'front' ? 5 : 3) - f,
  side: ({ framing: f, view }) => (view === 'side' ? 8 - f : view === 'three-quarter' ? 5 - f : 0),
  body: ({ framing: f }) => (f < 2 ? 0 : f * 3),
  outfit: ({ framing: f, view }) => (f < 1 || view === 'back' ? 0 : [0, 2, 6, 5, 4][f] + (view === 'front' ? 1 : 0)),
};
const bodyLabels = { 2: 'Nửa người', 3: 'Gần toàn thân', 4: 'Toàn thân' };
async function placePerson(run, g, asks) {
  const free = asks.filter((x) => x.box && x.framing >= 0),
    keys = autoParts.person.map(([key]) => key),
    // The angle with the fewest usable frames chooses first, so one frame is not spent where others would do.
    order = keys
      .map((key, i) => ({ key, p: g.picks[i], count: free.filter((x) => angleScore[key](x)).length }))
      .sort((a, b) => a.count - b.count);
  for (const { key, p } of order) {
    // Mixed costumes confuse the character sheet, so another outfit only fills a gap.
    const rank = (x) =>
        angleScore[key](x) * 10 -
        (x.other ? 100 : 0) +
        (p.options.includes(x.frame) ? 4 - p.options.indexOf(x.frame) : 0),
      best = free.filter((x) => angleScore[key](x)).sort((a, b) => rank(b) - rank(a))[0];
    if (!best) continue;
    free.splice(free.indexOf(best), 1);
    if (key === 'body') p.label = bodyLabels[best.framing];
    await placePick(run, p, best.frame, best.box);
  }
  // Another clear view of the same person is still worth more to the sheet than an empty cell.
  for (const p of g.picks.filter((x) => !x.url)) {
    const spare = free.shift();
    if (!spare) break;
    p.wanted = p.label;
    p.label = 'Góc thêm';
    p.role = 'extra';
    await placePick(run, p, spare.frame, spare.box);
  }
}
const boxArea = ([t, l, b, r]) => (b - t) * (r - l);
// People who touch have overlapping boxes, so the picture is sampled instead of adding their sizes.
function coveredArea(boxes) {
  let n = 0;
  for (let y = 0.025; y < 1; y += 0.05)
    for (let x = 0.025; x < 1; x += 0.05) if (boxes.some(([t, l, b, r]) => y > t && y < b && x > l && x < r)) n++;
  return n / 400;
}
// The layout needs the whole width: cutting people away once left only a ceiling or a corner. The three views
// of the room therefore stay uncut, and only the detail is cropped.
// The setting picture is generated empty, and its prompt leaves them out.
async function placeScene(run, g, asks) {
  const used = new Set();
  for (const [i, p] of g.picks.entries()) {
    const layout = i < 3,
      list = p.options
        .filter((f) => !used.has(f))
        .map((frame, n) => {
          const { box, crowd } = asks.find((x) => x.frame === frame),
            clean = !!box && boxArea(box) >= (layout ? 0.75 : 0.35),
            repeat = [...used].some((f) => toneGap(f.look, frame.look) < sameShot * 1.5);
          return {
            frame,
            box,
            crowd,
            clean,
            score: (clean ? 1 : 0.6 - crowd) - n * (layout ? 0.25 : 0.1) - (repeat ? 1 : 0),
          };
        })
        .filter((x) => layout || x.clean || x.crowd < 0.6)
        .sort((a, b) => b.score - a.score);
    const best = list[0];
    if (!best) continue;
    used.add(best.frame);
    await placePick(run, p, best.frame, best.clean ? best.box : [0, 0, 1, 1]);
    p.crowd = !best.clean;
    p.on = best.clean || i < 2 || best.crowd < 0.6;
  }
}
function readBoxes(text) {
  return String(text)
    .split(';')
    .map((part) => (part.match(/\d+(?:\.\d+)?/g) || []).map((x) => Math.min(1, x / 1000)))
    .filter((b) => b.length === 4 && b[2] > b[0] && b[3] > b[1]);
}
// The largest rectangle without anybody else. For a person it must also keep the head and most of the body.
function cleanArea({ subject, others }, scene) {
  const [who] = readBoxes(subject),
    gap = 0.015,
    rest = readBoxes(others).map(([t, l, b, r]) => [t - gap, l - gap, b + gap, r + gap]);
  if (!scene && !who) return null;
  const edges = (near, far) => [
    [0, ...rest.map((b) => b[far])].filter((x) => x < 1),
    [1, ...rest.map((b) => b[near])].filter((x) => x > 0),
  ];
  const [tops, bottoms] = edges(0, 2),
    [lefts, rights] = edges(1, 3),
    size = ([t, l, b, r]) => Math.max(0, b - t) * Math.max(0, r - l),
    shared = (a, b) => size([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  let best = null;
  for (const t of tops)
    for (const l of lefts)
      for (const b of bottoms)
        for (const r of rights) {
          const box = [t, l, b, r];
          if (b - t < 0.2 || r - l < 0.2 || rest.some((o) => shared(box, o) > 0.0001)) continue;
          if (scene ? size(box) < 0.35 : t > who[0] + 0.01 || shared(box, who) < size(who) * 0.85) continue;
          if (!best || size(box) > size(best)) best = box;
        }
  return best;
}
async function cropShot(shot, [top, left, bottom, right]) {
  if (bottom - top > 0.97 && right - left > 0.97) return { ...shot };
  const image = await createImageBitmap(shot.blob),
    c = document.createElement('canvas'),
    x = Math.round(left * shot.w),
    y = Math.round(top * shot.h);
  c.width = Math.round((right - left) * shot.w);
  c.height = Math.round((bottom - top) * shot.h);
  c.getContext('2d').drawImage(image, -x, -y);
  image.close();
  const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  return { ...shot, blob, w: c.width, h: c.height };
}
function dropAuto(key) {
  const run = autoRuns.get(key);
  if (!run) return;
  run.stopped = true;
  run.groups?.forEach((g) => g.picks.forEach((p) => p.url && URL.revokeObjectURL(p.url)));
  autoRuns.delete(key);
}
async function startAuto(wanted = []) {
  const film = state.film,
    script = structuredClone(sel('script')),
    key = autoKey(),
    sources = autoEpisodes(film, script, wanted),
    writer = translator(draft.writer);
  // Full size frames are heavy, so only the newest finished set stays in memory.
  for (const [k, old] of autoRuns) if (k === key || !old.phase) dropAuto(k);
  const run = {
    key,
    film,
    h: state.h,
    script: script.n,
    scriptData: script,
    scanned: sources.map((s) => episodeLabel(s.name)),
    start: Date.now(),
    phase: 'scan',
    done: 0,
    total: 0,
    skipped: [],
  };
  autoRuns.set(key, run);
  paintTasks();
  openAuto();
  try {
    const all = await scanEpisodes(run, sources);
    if (run.stopped) return;
    if (!all.length) throw Error('decode');
    const tall = all[0].canvas.height > all[0].canvas.width,
      frames = pickFrames(all, autoLimit.sheets * (tall ? 8 : 9));
    if (!frames.length) throw Error('empty');
    run.phase = 'match';
    paintAuto(run);
    paintTasks();
    const data = await analyzePacket(
      {
        writer,
        effort: 'low',
        count: 1,
        task: 'angles',
        note: '',
        clips: [...new Set(frames.map((f) => f.name))].map((name) => ({ name })),
        frames: contactSheets(frames),
        subs: [
          {
            name: 'subjects',
            text: JSON.stringify({
              cast: script.cast,
              place: script.place,
              light: script.light,
              action: hookAction(script),
              episodes: scannedNotes(film, frames),
            }),
          },
        ],
      },
      run,
    );
    if (run.stopped) return;
    const groups = autoGroups(data, frames, script);
    if (!groups.some((g) => g.picks.some((p) => p.options.length))) throw Error('empty');
    await sharpen(run, groups);
    if (run.stopped) return;
    await isolate(run, groups, writer, script);
    if (run.stopped) return;
    if (!groups.some((g) => g.picks.some((p) => p.url))) throw Error('empty');
    run.style = data.style;
    run.groups = groups;
  } catch (e) {
    if (run.stopped) return;
    run.error =
      e.message === 'decode'
        ? 'Trình duyệt không đọc được video này. Mở tệp MP4 khác.'
        : e.message === 'empty'
          ? 'Chưa tìm thấy khung đủ rõ. Mở thêm tập có nhân vật này hoặc tự chọn khung.'
          : analysisError(e.message);
  }
  run.phase = '';
  paintTasks();
  if (run.groups) readyAuto(run);
  if (showing(run)) openAuto();
  else if (run.film === state.film)
    toast(run.error || 'Đã trích khung cho Hook ' + num(run.h), 'Xem', () => reopenAuto(run));
}
// Everything the hook needs is proposed at once. Previous references stay in each item's history.
function readyAuto(run) {
  within(run.h, () => {
    for (const g of run.groups) {
      const v = set('im' + g.a).pending || sel('im' + g.a);
      g.has = !!v.photoRefs?.length;
      // A finished picture may have cost credits, so it is only replaced on purpose.
      g.made = !!v.imageAsset;
      g.on = g.picks.some((p) => p.url) && (!g.made || g.a === state.a);
    }
  });
}
const showing = (run) =>
  dialog.open && dialog.classList.contains('autoDialog') && run.film === state.film && run.key === autoKey();
function reopenAuto(run) {
  if (!leaveForTask()) return;
  state.h = run.h;
  if (state.a > 2) state.a = 0;
  showStep(3);
  openAuto();
}
function frameTabs(auto) {
  if (state.a > 2 || !state.film) return '';
  return (
    '<div class="langPick frameTabs" role="group" aria-label="Cách trích khung"><button data-act="autoFrames" aria-pressed="' +
    auto +
    '">' +
    ico('scan-face') +
    'Tự động</button><button data-act="manualFrames" aria-pressed="' +
    !auto +
    '">' +
    ico('film') +
    'Tự chọn</button></div>'
  );
}
function openAuto() {
  closeFrames?.();
  const run = autoRuns.get(autoKey());
  modal(
    'Trích khung · Hook ' + num(state.h),
    frameTabs(true) +
      '<input id="autoMovies" type="file" accept="video/*,.mkv,.mov,.m4v" hidden multiple><section class="autoDesk"></section>',
    true,
  );
  dialog.classList.add('frameDialog', 'autoDialog');
  const desk = $('.autoDesk');
  if (run?.phase) desk.innerHTML = autoProgress(run);
  else if (run?.groups) {
    desk.innerHTML = autoResult(run);
    countAuto(run);
  } else desk.innerHTML = autoStart(run?.error);
  const pick = $('#autoMovies');
  if (pick)
    pick.onchange = () => {
      const entries = [...pick.files].map((file) => ({ name: file.name, file }));
      if (!entries.length) return;
      const key = state.film.id;
      mediaBank.set(key, [...entries, ...(mediaBank.get(key) || [])]);
      // A few files were picked on purpose; a whole folder is sorted by the guide instead.
      startAuto(entries.length <= 4 ? entries.map((e) => episodeLabel(e.name)) : []);
    };
  refresh();
}
function autoStart(error) {
  const script = sel('script'),
    sources = autoEpisodes(state.film, script),
    guide = guideList(state.film, script);
  return (
    '<div class="autoStart">' +
    (guide
      ? '<section class="guideBlock"><header>' +
        ico('clapperboard') +
        '<div><h3>Tập nên mở cho hook này</h3><p>' +
        guideTotal(state.film, script) +
        '</p></div></header>' +
        guide
      : ico('scan-face') + '<h3>Tìm khung nét, đủ góc</h3>') +
    (error ? '<p class="gold" role="alert">' + esc(error) + '</p>' : '') +
    '<div class="row">' +
    (sources.length
      ? btn('Bắt đầu', 'autoStart', 'sparkles', 'primary') + btn('Mở thêm tập', 'autoOpen', 'folder-open')
      : btn('Mở video các tập', 'autoOpen', 'folder-open', 'primary')) +
    '</div>' +
    (guide ? '</section>' : '') +
    '<small>' +
    (sources.length
      ? 'Sẽ quét ' + esc(spanEpisodes(sources.map((s) => episodeLabel(s.name))))
      : 'Chọn cả thư mục cũng được, Studio tự lấy đúng tập') +
    ' · Không tốn credit Higgsfield</small></div>'
  );
}
function autoProgress(run) {
  const at = autoPhases.indexOf(run.phase);
  return (
    '<div class="autoStart" aria-busy="true"><span class="taskSpin"></span><h3 role="status">' +
    autoPhase(run) +
    '</h3><div class="autoSteps">' +
    ['Quét video', 'Nhận diện', 'Lấy nét', 'Tách riêng']
      .map((s, i) => '<span class="' + (i < at ? 'done' : i === at ? 'now' : '') + '">' + s + '</span>')
      .join('') +
    '</div><div class="row">' +
    btn('Dừng', 'autoStop', 'x', 'mini') +
    '</div><small>Có thể đóng bảng này và làm việc khác</small></div>'
  );
}
function paintAuto(run) {
  if (!showing(run) || !run.phase) return;
  const title = $('.autoStart h3'),
    now = autoPhases.indexOf(run.phase);
  if (!title) return;
  title.textContent = autoPhase(run);
  document
    .querySelectorAll('.autoSteps span')
    .forEach((s, i) => (s.className = i < now ? 'done' : i === now ? 'now' : ''));
}
function autoResult(run) {
  const names = guideNames(run.scriptData);
  return (
    '<div class="autoGroups">' +
    run.groups
      .map((g, n) => {
        const found = g.picks.filter((p) => p.url).length;
        return (
          '<section class="autoGroup ' +
          (g.on ? '' : 'off') +
          '"><label><input type="checkbox" data-group="' +
          n +
          '" ' +
          (g.on ? 'checked' : '') +
          (found ? '' : ' disabled') +
          '><b>' +
          esc(g.subject || names[g.a]) +
          '</b><small>' +
          (!found
            ? 'Chưa thấy'
            : [found + ' khung', g.made ? 'đã có ảnh tạo' : g.near ? 'gần giống' : g.has ? 'thay ref cũ' : '']
                .filter(Boolean)
                .join(' · ')) +
          '</small></label>' +
          (found ? '<div>' : autoMissing(run, g, names[g.a]) + '<div hidden>') +
          g.picks
            .map((p, i) =>
              p.url
                ? '<button data-act="autoPick:' +
                  (n * 4 + i) +
                  '" aria-pressed="' +
                  p.on +
                  '" title="' +
                  esc(p.name + ' · ' + timecode(p.at) + ' · ' + p.w + ' × ' + p.h) +
                  '"><img src="' +
                  p.url +
                  '" alt="">' +
                  ico('check') +
                  '<span>' +
                  p.label +
                  (p.crowd ? ' · có người' : '') +
                  '</span></button>'
                : '<span class="none">' + p.label + '<small>Chưa thấy</small></span>',
            )
            .join('') +
          '</div></section>'
        );
      })
      .join('') +
    '</div><div class="bar autoFoot">' +
    btn('Quét lại', 'autoStart', 'refresh-cw', 'mini') +
    btn('Mở thêm tập', 'autoOpen', 'folder-open', 'mini') +
    '<small role="status">' +
    autoAdvice(run, names) +
    '</small>' +
    btn(autoUseLabel(run), 'autoUse', 'check', 'primary') +
    '</div>'
  );
}
// An empty column says where to look next instead of showing four empty boxes.
function autoMissing(run, g, name) {
  const labels = moreEpisodes(run, g.a);
  return (
    '<section class="autoMissing"><p>Không thấy trong ' +
    esc(spanEpisodes(run.scanned)) +
    '</p>' +
    (labels.length
      ? '<b>Nên mở ' + esc(spanEpisodes(labels)) + '</b>' + moreButton(labels, g.a)
      : '<b>Chưa có tập khác để gợi ý</b>' + btn('Tự chọn khung', 'manualFrames', 'film', 'mini')) +
    '<small>' +
    esc(name) +
    (episodeGuide(run.film, run.scriptData)[g.a].named
      ? ' có trong ghi chú phân tích'
      : ' chưa có trong ghi chú phân tích') +
    '</small></section>'
  );
}
const moreButton = (labels, a) =>
  btn(
    labels.every((l) => sourceVideos().some((m) => episodeLabel(m.name) === l)) ? 'Quét các tập này' : 'Mở các tập này',
    'autoMore:' + a,
    'folder-open',
    'mini enabled',
  );
function autoAdvice(run, names) {
  if (run.skipped.length) return 'Không đọc được ' + esc(spanEpisodes(run.skipped.map(episodeLabel)));
  // Only for columns that did find something but not every angle.
  const tips = run.groups
    .filter((g) => g.picks.some((p) => p.url) && (g.near || g.missing || g.picks.some((p) => !p.url || p.wanted)))
    .map((g) => [names[g.a], moreEpisodes(run, g.a)])
    .filter(([, labels]) => labels.length);
  const absent = run.groups[2]?.missing;
  return absent
    ? 'Phim chưa thấy: <b>' + esc(absent) + '</b> · Khi tạo ảnh sẽ dựng theo kịch bản'
    : tips.length
      ? 'Muốn đủ góc hơn, mở thêm ' + tips.map(([n, l]) => esc(n) + ': <b>' + esc(spanEpisodes(l)) + '</b>').join(' · ')
      : '';
}
const autoChosen = (run) =>
  run.groups.reduce((n, g) => n + (g.on ? g.picks.filter((p) => p.url && p.on).length : 0), 0);
const autoUseLabel = (run) => (autoChosen(run) ? 'Dùng ' + autoChosen(run) + ' khung' : 'Chọn mục cần dùng');
function countAuto(run) {
  const b = $('[data-act=autoUse]'),
    n = autoChosen(run);
  b.innerHTML = ico('check') + autoUseLabel(run);
  b.disabled = !n;
  refresh();
}
document.addEventListener('change', (e) => {
  if (!e.target.matches?.('[data-group]')) return;
  const run = autoRuns.get(autoKey());
  run.groups[+e.target.dataset.group].on = e.target.checked;
  e.target.closest('.autoGroup').classList.toggle('off', !e.target.checked);
  countAuto(run);
});
async function useAuto(run) {
  const b = $('[data-act=autoUse]');
  b.disabled = true;
  try {
    const groups = [];
    for (const g of run.groups.filter((x) => x.on)) {
      const limit = refLimit(lookupModel((set('im' + g.a).pending || sel('im' + g.a)).id, 'image')),
        refs = [];
      for (const p of g.picks.filter((x) => x.url && x.on).slice(0, limit)) {
        const data = await fileAsData(p.blob),
          file = crypto.randomUUID();
        await imgDB(file, data);
        pendingImages.set(file, data);
        refs.push({
          id: file,
          file,
          role: p.role,
          name: p.name + ' · ' + timecode(p.at),
          time: p.at,
          w: p.w,
          h: p.h,
          size: data.length,
          approved: true,
          fromFilm: true,
          subject: g.subject,
        });
      }
      if (refs.length) groups.push({ ...g, refs });
    }
    if (!showing(run) || !groups.length) return;
    dialog.close();
    saveAuto(run, groups);
  } catch {
    if (b.isConnected) b.disabled = false;
    toast('Không lưu được ảnh. Kiểm tra dung lượng trình duyệt.');
  }
}
// Every item gets a new version, so the previous references and pictures stay in its history.
function saveAuto(run, groups) {
  const back = state.a,
    names = items();
  keep();
  try {
    for (const g of groups) {
      state.a = g.a;
      const next = structuredClone(set().pending || sel(activeKey()));
      for (const k of ['imageAsset', 'changes', 'followed', 'excludedPhotos']) delete next[k];
      next.style = run.style;
      if (g.identity) next.identity = g.identity;
      else delete next.identity;
      next.photoRefs = g.refs;
      regeneratePhotoMap(next, g.a);
      commit(next);
    }
  } finally {
    state.a = back;
  }
  render();
  toast('Đã gắn khung cho ' + groups.map((g) => names[g.a]).join(', '));
}
function autoAction(a, i) {
  if (!a.startsWith('auto') || a === 'autoFrames') return false;
  const run = autoRuns.get(autoKey());
  if (a === 'autoStart') startAuto();
  else if (a === 'autoOpen') $('#autoMovies').click();
  else if (a === 'autoMore') {
    const labels = moreEpisodes(run, i),
      open = sourceVideos().map((m) => episodeLabel(m.name));
    if (labels.every((l) => open.includes(l))) startAuto(labels);
    else $('#autoMovies').click();
  } else if (a === 'autoStop') {
    dropAuto(run.key);
    paintTasks();
    openAuto();
  } else if (a === 'autoUse') useAuto(run);
  else if (a === 'autoPick') {
    const p = run.groups[Math.floor(i / 4)].picks[i % 4];
    p.on = !p.on;
    $('[data-act="autoPick:' + i + '"]').setAttribute('aria-pressed', p.on);
    countAuto(run);
  } else return false;
  return true;
}
