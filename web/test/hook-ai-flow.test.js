import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';
import catalog from '../../server/src/services/hook-ai/catalog.json' with { type: 'json' };

const read = (file) => readFileSync(new URL('../hook-ai/' + file, import.meta.url), 'utf8');
const html = read('index.html');
const scripts = Array.from(html.matchAll(/src="([^"]+\.js)"/g), (m) => m[1])
  .slice(1)
  .map(read)
  .join('\n');
const summary = { story: 'Truyện', evidence: '00:15', limits: 'Ảnh mẫu' };
function idea(title, anchor = 'EP50.mp4') {
  const pair = ['English', 'Tiếng Việt'];
  const beat = {
    title,
    action: pair,
    dialogue: pair,
    camera: pair,
    sound: pair,
    match: pair,
  };
  return {
    ...summary,
    hooks: [
      {
        title,
        anchor,
        genre: 'Combat',
        logline: pair,
        opening: pair,
        cast: [
          ['Haruto', 'Haruto'],
          ['Rio', 'Rio'],
        ],
        light: pair,
        place: pair,
        beats: Array(4).fill(beat),
      },
    ],
  };
}
let win;
afterEach(() => win.close());
async function studio(count = 50, samples = 3) {
  win = new JSDOM(html, {
    url: 'http://localhost/hook-ai/',
    runScripts: 'outside-only',
  }).window;
  Object.assign(win, {
    structuredClone,
    TextEncoder,
    scrollTo() {},
    lucide: { createIcons() {} },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  });
  win.document.fonts = { ready: Promise.resolve() };
  Object.defineProperty(win.crypto, 'subtle', { value: crypto.subtle });
  win.requestAnimationFrame = (fn) => fn();
  win.HTMLElement.prototype.scrollIntoView = () => {};
  win.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  win.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const calls = [];
  const errors = [];
  win.fetch = async (url, opts) => {
    if (url.endsWith('/catalog')) return Response.json(catalog);
    if (url.endsWith('/usage')) return Response.json([null, null, null]);
    if (url.includes('/quote?')) return Response.json({ cost: 1 });
    if (url.endsWith('/rewrite-hook')) {
      const body = JSON.parse(opts.body);
      calls.push(body);
      const text = Object.fromEntries(body.keys.map((k) => [k, ['New ' + k, 'Mới ' + k]]));
      return Response.json({ beats: Object.fromEntries(body.scope.map((i) => [i, { title: 'Viết ' + i, ...text }])) });
    }
    if (!url.endsWith('/analyze')) throw Error(url);
    const body = JSON.parse(opts.body);
    calls.push(body);
    if (body.summaryOnly && !body.byClip) return Response.json(summary);
    if (body.byClip)
      return Response.json(
        Object.fromEntries(body.clips.map((c, i) => ['clip' + (i + 1), { ...summary, story: 'Nguồn ' + c.name }])),
      );
    if (errors.shift()) return Response.json({ error: 'timeout' }, { status: 504 });
    if (body.task === 'pitches')
      return Response.json({
        pitches: Array.from({ length: body.count }, (_, i) => ({
          title: 'Pitch ' + calls.length + '-' + i,
          source: body.focus || 'EP1.mp4',
          time: '—',
          cast: 'Haruto & Rio',
          opening: 'Action',
          turn: 'Turn',
          cut: 'Cut',
        })),
      });
    if (body.task === 'isolate') {
      const seen = (framing, view, more) => ({
        subject: '0,0,1000,1000',
        others: 'NONE',
        framing,
        view,
        outfit: 'same',
        ...more,
      });
      return Response.json({
        boxes: [
          seen('face', 'front'),
          seen('bust', 'side', { subject: '0,300,1000,700', others: '0,500,1000,1000' }),
          seen('bust', 'side', { subject: '100,600,1000,900', others: '0,0,1000,485' }),
          seen('bust', 'front'),
          seen('knee', 'front'),
          seen('NONE', 'NONE', { subject: 'NONE', others: '0,200,1000,800;0,200,1000,790' }),
        ],
      });
    }
    if (body.task === 'angles') {
      const none = { face: 'NONE', side: 'NONE', body: 'NONE', outfit: 'NONE' };
      return Response.json({
        style: ['2D anime', 'Hoạt hình'],
        roles: [
          {
            ...none,
            name: 'Haruto',
            face: '1',
            side: '2,3',
            visual: ['Black hair', 'Tóc đen'],
          },
          {
            ...none,
            name: 'Rio',
            face: '2',
            body: '3',
            visual: ['Red hair', 'Tóc đỏ'],
          },
        ],
        scene: { match: 'near', wide: '4', stage: 'NONE', reverse: 'NONE', texture: 'NONE', missing: 'cửa trượt' },
      });
    }
    return Response.json({
      ...idea('Hook ' + calls.length, body.focus || 'EP1.mp4'),
      casting: {
        style: ['2D anime', 'Hoạt hình'],
        roles: ['Haruto', 'Rio'].map((name, i) => ({
          name,
          frame: 'frame-' + (i + 1) + '.jpg',
          detail: 'NONE',
          visual: ['Black hair', 'Tóc đen'],
        })),
        environment: 'frame-3.jpg',
      },
    });
  };
  const app = win.eval(
    scripts.replace(/boot\(\);\s*$/, '') +
      `
    const db = new Map();
    imgDB = async (k, v) => { if (v) db.set(k, structuredClone(v)); return db.get(k); };
    sampleMedia = async (f, n) => {
      f.seconds = 90;
      f.samples = Array.from({ length: n }, (_, i) => ({ time: fmtClock(i), jpeg: 'data:image/jpeg;base64,' + btoa(f.name+'-'+i) }));
    };
    URL.createObjectURL = () => 'blob:frame';
    URL.revokeObjectURL = () => {};
    openMovie = async () => ({ video: { videoWidth: 1080, videoHeight: 1920, duration: 90 }, close() {} });
    let at = 0;
    seekStill = async (_, t) => { at = t; };
    frameCanvas = (_, w) => ({ at, width: w, height: w * 2 });
    // Every sampled moment looks different; neighbours of one moment look alike.
    frameLook = (c) => ({ bits: Array.from({ length: 64 }, (_, i) => i < Math.floor(c.at / 10) * 7), tone: [c.at * 5], mean: 90, spread: 30 });
    clarity = () => 1;
    stillJpeg = () => 'data:image/jpeg;base64,';
    cropShot = async (shot, [, left, , right]) => ({ ...shot, w: shot.w * (right - left) });
    contactSheets = () => [{ name: 'Bảng 1', time: '', jpeg: 'data:image/jpeg;base64,' }];
    nativeCapture = async () => ({ blob: new Blob(['x'], { type: 'image/png' }), w: 1080, h: 1920 });
    ({ boot, scanFolder, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, expandPitch, attachCasting, inputIssue, analyzePacket, episodeWarnings, ideaContext,
      flushTranslations, validIdea, filmPacket, analysisParts, anchorSource, generatePlan, planBatch, prepareBatch, startBatch, sel, set, keep, commit, workingCopy, openBeats, beatAction, applyBeats, beatLens, beatCues, fitBeats, resizeBeats, emptyPlace, episodeGuide, spanEpisodes, autoEpisodes, mediaBank, current: () => draft, state, $, dialog, db })
  `,
  );
  await app.boot();
  app.state.sampleCount = samples;
  const files = Array.from({ length: count }, (_, i) => [
    { name: 'EP' + (i + 1) + '.mp4', url: '/video' },
    { name: 'EP' + (i + 1) + '_EN.srt', text: 'Dialogue ' + (i + 1) },
  ]).flat();
  await app.scanFolder(files.reverse());
  return { ...app, calls, errors, files };
}

it('reviews all frames and sends every episode even after filtering the preview to the last one', async () => {
  const { $, calls, reviewAnalysis, runAnalysis, state } = await studio();
  state.askCount = 3;
  reviewAnalysis();
  expect($('.contact').children).toHaveLength(150);
  expect($('.contact').lastElementChild.textContent).toContain('EP50.mp4');
  $('#reviewEpisode').value = '49';
  $('#reviewEpisode').onchange();
  expect($('.contact').children).toHaveLength(3);
  expect($('#sampleInfo').textContent).toContain('Nhóm 7 · 3 ảnh · EP50_EN.srt');
  expect(calls).toHaveLength(0);
  await runAnalysis();
  const groups = calls.filter((c) => c.byClip);
  expect(groups.map((c) => c.frames.length)).toEqual([24, 24, 24, 24, 24, 24, 6]);
  expect(groups.flatMap((c) => c.subs)).toHaveLength(50);
  expect(state.film.rows).toHaveLength(50);
  expect(state.film.hooks).toHaveLength(0);
  expect(calls).toHaveLength(8);
  expect(calls.at(-1).frames).toHaveLength(8);
  expect(calls.at(-1).subs[0].text).toContain('Nguồn EP50.mp4');
  $('#episodeSearch').value = 'ep50';
  $('#episodeSearch').oninput();
  $('.episodeNav button:not([hidden])').click();
  expect($('dialog .episodeView').textContent).toContain('Nguồn EP50.mp4');
  $('dialog [data-act^="pitchFrom:"]').click();
  expect($('#ideasEpisode').value).toBe('EP50.mp4');
});

it('reuses all episode notes, refreshes a changed subtitle only and supports explicit refresh', async () => {
  const { $, state, calls, reviewAnalysis, runAnalysis, go, scanFolder, files } = await studio(10);
  const analyze = async (force = false) => {
    reviewAnalysis();
    $('#freshAnalysis').checked = force;
    await runAnalysis();
  };
  await analyze();
  expect(calls).toHaveLength(3);
  go(0);
  await analyze();
  expect(state.film.reused).toBe(10);
  expect(calls).toHaveLength(3);
  go(0);
  files.find((f) => f.name === 'EP9_EN.srt').text = 'new line';
  await scanFolder(files);
  await analyze();
  expect(state.film.reused).toBe(9);
  expect(calls).toHaveLength(5);
  expect(calls[3].clips.map((c) => c.name)).toEqual(['EP9.mp4']);
  go(0);
  await analyze(true);
  expect(calls).toHaveLength(8);
});

it('reviews ideas first, preserves edits through retry and matches distinct source images before a sheet', async () => {
  const {
    $,
    state,
    calls,
    errors,
    reviewAnalysis,
    runAnalysis,
    go,
    newIdeas,
    sendIdeas,
    expandPitch,
    sel,
    inputIssue,
    attachCasting,
  } = await studio(2);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas('EP2.mp4');
  $('#ideasOpening').value = 'Đếm ngược';
  $('#ideasType').value = 'Combat';
  $('#ideasCount').value = '2';
  await sendIdeas();
  expect(state.film.hooks).toHaveLength(0);
  expect(state.film.pitches).toHaveLength(2);
  expect(calls.at(-1)).toMatchObject({
    task: 'pitches',
    focus: 'EP2.mp4',
    priority: 'Combat',
    openingStyle: 'Đếm ngược',
  });
  const turn = $('[data-pitch=turn]');
  turn.value = 'Cú lật đã sửa';
  turn.oninput();
  errors.push(true);
  await expandPitch();
  expect(state.film.hooks).toHaveLength(0);
  await expandPitch();
  expect(state.film.hooks).toHaveLength(1);
  expect(calls.at(-1).subs.at(-1).text).toContain(turn.value);
  expect(calls.at(-1).frames[0].name).toBe('EP2.mp4');
  go(3);
  const v = sel('im0');
  expect(v.photoRefs[0]).toMatchObject({ fromFilm: true, subject: 'Haruto' });
  expect(v.prompt).toContain('2D anime');
  expect(sel('im1').photoRefs[0].file).not.toBe(v.photoRefs[0].file);
  expect(inputIssue({ ...v, photoRefs: [] }, 'im0')).toMatch(/Thiếu ref/);
  const h = idea('foo').hooks[0];
  await attachCasting(
    h,
    {
      roles: ['Haruto', 'Rio'].map((name) => ({ name, frame: 'frame-1.jpg' })),
    },
    calls.at(-1).frames,
  );
  expect(h.filmRefs).toEqual([[], [], []]);
  $('[data-act=remix]').click();
  expect(sel('im0').n).toBe(2);
  expect(sel('im0').photoRefs).toEqual(v.photoRefs);
  $('[data-act=reuseAssets]').click();
  expect($('[data-reuse]')).toBeTruthy();
});

it('flags gaps and duplicates, bounds deep scans and balances long episode notes', async () => {
  const { episodeWarnings, analysisParts, filmPacket, ideaContext, validIdea } = await studio(50, 8);
  const packet = filmPacket();
  expect(episodeWarnings(packet.clips)).toEqual([]);
  expect(episodeWarnings([{ name: 'EP1.mp4' }, { name: 'EP4.mp4' }, { name: 'EP04.mov' }]).join(' ')).toMatch(
    /2–3.*Trùng số tập · 4/,
  );
  const parts = analysisParts(packet);
  expect(parts).toHaveLength(17);
  expect(parts.every((p) => p.frames.length <= 24)).toBe(true);
  const rows = packet.clips.map(({ name }) => ({
    ...summary,
    name,
    frames: 8,
    subtitles: [],
    story: 'Dài '.repeat(500),
  }));
  const notes = ideaContext(summary, rows, '', idea('Tên').hooks);
  expect(notes.reduce((n, r) => n + r.text.length, 0)).toBeLessThanOrEqual(24000);
  for (const row of rows) expect(notes.at(-1).text).toContain(row.name);
  expect(() => validIdea(idea('TÊN!'), idea('Tên').hooks)).toThrow('duplicate');
  expect(() => validIdea(idea('Tên'), [], 'EP1.mp4', rows)).toThrow('anchor');
});

it('keeps single-episode notes, source timecodes and the other three shots in an A/B edit', async () => {
  const {
    state,
    $,
    reviewAnalysis,
    runAnalysis,
    go,
    newIdeas,
    sendIdeas,
    expandPitch,
    generatePlan,
    sel,
    anchorSource,
    dialog,
  } = await studio(1);
  state.askCount = 1;
  reviewAnalysis();
  await runAnalysis();
  expect(state.film.rows).toHaveLength(1);
  const list = [{ name: 'EP1.mp4' }, { name: 'EP50.mp4' }];
  expect(anchorSource('EP50.mp4 · 01:11, nối về EP1.mp4', list)).toEqual({
    item: list[1],
    time: 71,
  });
  expect(anchorSource('EP1.mp4 @ 01:00:03', list).time).toBe(3603);
  expect(anchorSource('EP11.mp4', [{ name: '1.mp4' }])).toBeUndefined();
  go(2);
  newIdeas();
  await sendIdeas();
  await expandPitch();
  const original = structuredClone(sel('script'));
  $('[data-act=alternateOpening]').click();
  expect($('#scope').value).toBe('0');
  expect($('#brief').value).toContain('shot 2–4');
  let edit;
  const fetch = win.fetch;
  win.fetch = async (url, opts) => {
    if (!url.endsWith('/rewrite-hook')) return fetch(url, opts);
    edit = JSON.parse(opts.body);
    const shot = { ...edit.context.beats[0], action: ['Reach', 'Với tay'] };
    return Response.json({ beats: { 0: shot } });
  };
  await generatePlan();
  expect(edit.scope).toEqual([0]);
  expect(edit.context.anchor).toEqual(original.anchor);
  expect($('#applyRedo').disabled).toBe(false);
  $('#applyRedo').click();
  expect(dialog.open).toBe(false);
  expect(sel('script').n).toBe(2);
  expect(sel('script').beats[0].action[1]).toBe('Với tay');
  expect(sel('script').beats.slice(1)).toEqual(original.beats.slice(1));
});

it('preserves evidence after summary compression and resumes at the unfinished overview', async () => {
  const { $, calls, reviewAnalysis, runAnalysis, state } = await studio(50);
  let fail = true;
  const fetch = win.fetch;
  win.fetch = async (url, opts) => {
    const response = await fetch(url, opts);
    if (!url.endsWith('/analyze')) return response;
    if (!JSON.parse(opts.body).byClip) {
      if (fail) {
        fail = false;
        return Response.json({ error: 'timeout' }, { status: 504 });
      }
      return response;
    }
    const clips = await response.json();
    for (const clip of Object.values(clips)) clip.story += ' Chi tiết.'.repeat(70);
    return Response.json(clips);
  };

  reviewAnalysis();
  await runAnalysis();
  expect($('.analysisFailure').textContent).toContain('Hết thời gian');
  expect(calls.some((c) => c.summaryOnly && !c.byClip)).toBe(true);
  const length = calls.length;
  reviewAnalysis();
  await runAnalysis();
  expect(calls).toHaveLength(length + 1);
  expect(state.film.reused).toBe(50);
  const context = calls
    .at(-1)
    .subs.map((s) => s.text)
    .join('\n');
  expect(context).toContain('Nguồn EP1.mp4');
  expect(context).toContain('Nguồn EP50.mp4');
});

it('links image jobs to the right video and waits for separate approval of each batch', async () => {
  const {
    state,
    $,
    reviewAnalysis,
    runAnalysis,
    go,
    newIdeas,
    sendIdeas,
    expandPitch,
    planBatch,
    prepareBatch,
    startBatch,
  } = await studio(2);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  $('#ideasCount').value = '2';
  await sendIdeas();
  await expandPitch();
  $('[data-act=pitchTab]').click();
  $('[data-act="pitch:1"]').click();
  await expandPitch();
  const fetch = win.fetch,
    prepared = [],
    submitted = [];
  win.fetch = async (url, opts) => {
    if (!url.includes('/hf/')) return fetch(url, opts);
    const body = JSON.parse(opts.body);
    if (url.endsWith('/prepare')) {
      prepared.push(body);
      return Response.json({
        token: 'job' + prepared.length,
        cost: 2,
        at: Date.now(),
      });
    }
    if (url.endsWith('/run')) {
      submitted.push(body);
      return Response.json({ id: body.token });
    }
    if (url.endsWith('/status')) {
      const ext = prepared[Number(body.id.slice(3)) - 1].type === 'image' ? '.png' : '.mp4';
      return Response.json({
        state: 'done',
        cost: 2,
        url: '/api/hook-ai/assets/' + body.id + ext,
      });
    }
    throw Error(url);
  };
  state.parallel = 1;
  for (const [i, tab] of ['im0', 'video'].entries()) {
    state.tab = tab;
    go(5);
    await planBatch(state.group);
    await prepareBatch();
    expect($('#batchBill').textContent).toContain('4 cr');
    expect(submitted).toHaveLength(i * 2);
    startBatch();
    await expect.poll(() => state.jobs.filter((j) => j.status === 'done').length).toBe((i + 1) * 2);
  }
  expect(prepared.slice(2).map((p) => p.images)).toEqual([[{ job: 'job1' }], [{ job: 'job2' }]]);
  expect(submitted.map((b) => b.approved)).toEqual([2, 2, 2, 2]);
  expect(win.document.querySelectorAll('.boardCard video')).toHaveLength(2);
});

it('runs two groups concurrently and retries just the missing fragment of a long episode', async () => {
  const { files, scanFolder, reviewAnalysis, runAnalysis, state, calls, $ } = await studio(1);
  files.find((f) => f.name.endsWith('.srt')).text = 'A'.repeat(16000) + 'B'.repeat(14000);
  await scanFolder(files);
  const original = win.fetch;
  let release;
  const failed = new Promise((resolve) => {
    release = resolve;
  });
  win.fetch = async (url, opts) => {
    if (!url.endsWith('/analyze')) return original(url, opts);
    const body = JSON.parse(opts.body);
    if (body.subs[0].text.startsWith('A')) return failed;
    return original(url, opts);
  };
  reviewAnalysis();
  const run = runAnalysis();
  await expect.poll(() => calls.length).toBe(1);
  release(Response.json({ error: 'timeout' }, { status: 504 }));
  await run;
  expect($('.analysisFailure').textContent).toContain('Hết thời gian');
  win.fetch = original;
  reviewAnalysis();
  await runAnalysis();
  expect(calls).toHaveLength(3);
  expect(calls[1].subs[0].text[0]).toBe('A');
  expect(state.film.rows.map((r) => r.frames)).toEqual([8, 0]);
});

it('submits once with a single click, shows progress on both canvases and lets the user recreate without spending', async () => {
  const { $, state, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, expandPitch, sel } = await studio(1);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  await sendIdeas();
  await expandPitch();
  $('[data-act=handoff]').click();
  expect($('.castPreview img')).toBeTruthy();
  $('[data-act="transfer:3"]').click();
  const original = win.fetch,
    prepared = [],
    submitted = [];
  let release;
  win.fetch = async (url, opts) => {
    if (!url.includes('/hf/')) return original(url, opts);
    const body = JSON.parse(opts.body);
    if (url.endsWith('/generate')) {
      expect(body.requestId).toBeTruthy();
      prepared.push(body);
      submitted.push(body);
      return new Promise((resolve) => {
        release = () => resolve(Response.json({ id: 'test' + submitted.length }));
      });
    }
    if (url.endsWith('/status'))
      return Response.json({
        state: 'done',
        cost: 1,
        url: '/api/hook-ai/assets/test.' + (submitted.length === 1 ? 'png' : 'mp4'),
      });
    throw Error(url);
  };
  for (const [i, type] of ['image', 'video'].entries()) {
    if (i) go(4);
    expect($('[data-act=regen]').disabled).toBe(false);
    $('[data-act=regen]').click();
    await expect.poll(() => submitted.length).toBe(i + 1);
    expect($('[data-act=sendVideo]')).toBeNull();
    expect($('.filterBar').compareDocumentPosition($('.stage .view')) & 4).toBe(4);
    expect(prepared[i].type).toBe(type);
    expect(prepared[i].images).toHaveLength(1);
    expect(prepared[i].sheet).toBe(!i);
    expect(submitted).toHaveLength(i + 1);
    expect($('.stage .view .renderGlow h2')).toBeTruthy();
    release();
    await expect.poll(() => state.jobs[i].status).toBe('done');
    expect($('.renderGlow')).toBeNull();
  }
  const prev = sel('video');
  expect(prev.outputUrl).toContain('mp4');
  $('[data-act=remix]').click();
  expect(sel('video').outputUrl).toBeUndefined();
  expect(sel('video').prompt).toBe(prev.prompt);
  expect(submitted).toHaveLength(2);
});

it('polls a detached job through a dropped response without posting the film twice', async () => {
  const { analyzePacket } = await studio(1);
  const trace = [];
  const timeout = win.setTimeout.bind(win);
  win.setTimeout = (fn, ms) => timeout(fn, ms === 1500 ? 1 : ms);
  win.fetch = async (url, options) => {
    trace.push(url);
    if (url.endsWith('/analyze')) {
      expect(options.headers.Prefer).toBe('respond-async');
      return Response.json({ job: 'local' }, { status: 202 });
    }
    if (trace.length === 2) throw Error('disconnected');
    return Response.json(summary);
  };
  expect(await analyzePacket({ test: true })).toEqual(summary);
  expect(trace).toEqual(['/api/hook-ai/analyze', '/api/hook-ai/analyze/local', '/api/hook-ai/analyze/local']);
});

it('retains edited story and pitch versions separately, including the selected frame and writer', async () => {
  const { $, state, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, sel, calls } = await studio(2);
  reviewAnalysis();
  await runAnalysis();
  $('[data-act="editAnalysis:story"]').click();
  $('#analysisEdit').value = 'Sửa phân tích';
  $('[data-act="updateAnalysis:story"]').click();
  expect(sel('story').n).toBe(2);
  go(2);
  $('[data-act=ideaWriter]').click();
  $('[data-act="level:high"]').click();
  $('[data-act=useWriter]').click();
  newIdeas('EP2.mp4');
  await sendIdeas();
  expect(calls.at(-1).effort).toBe('high');
  expect(calls.at(-1).subs[0].text).toContain('Sửa phân tích');
  $('[data-act=copyPitch]').click();
  await expect.poll(() => !!$('[data-act="stillView:2"]')).toBe(true);
  $('[data-act="stillView:2"]').click();
  $('[data-act="useStill:2"]').click();
  expect(state.film.pitches.at(-1).time).toBe('00:00:02');
  expect(state.film.pitches[0].time).toBe('—');
  expect(sel('story').n).toBe(2);
});

it('blocks a sheet with no references and fills it with automatic frames', async () => {
  const { $, state, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, expandPitch, sel, calls, dialog } =
    await studio(1);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  await sendIdeas();
  await expandPitch();
  go(3);
  $('[data-act="dropPhoto:0"]').click();
  expect($('[data-act=regen]').disabled).toBe(true);
  const rio = sel('im1').photoRefs.map((t) => t.id);
  expect(rio.length).toBeGreaterThan(0);
  $('[data-act=refs]').click();
  $('[data-act=autoStart]').click();
  await expect.poll(() => $('[data-act=autoUse]')?.textContent).toBe('Dùng 5 khung');
  expect(calls.slice(-2).map((c) => c.task)).toEqual(['angles', 'isolate']);
  // Everything is proposed at once, and a setting with people in it is still offered.
  expect($('[data-group="0"]').checked).toBe(true);
  expect($('[data-group="2"]').checked).toBe(true);
  expect($('[data-act="autoPick:8"]').textContent).toContain('có người');
  expect($('.autoFoot small').textContent).toContain('cửa trượt');
  expect(JSON.parse(calls.at(-2).subs[0].text).action).toBeTruthy();
  expect($('[data-act="autoPick:6"]').textContent).toBe('Gần toàn thân');
  $('[data-group="1"]').click();
  $('[data-act="autoPick:1"]').click();
  expect($('[data-act=autoUse]').textContent).toBe('Dùng 2 khung');
  $('[data-act="autoPick:1"]').click();
  $('[data-act=autoUse]').click();
  await expect.poll(() => dialog.open).toBe(false);
  expect(sel('im0').photoRefs.map((t) => [t.subject, t.role])).toEqual([
    ['Haruto', 'face'],
    ['Haruto', 'extra'],
  ]);
  // Someone overlaps Haruto in the first side view, so the second one is used and cut to Haruto's half.
  expect(sel('im0').photoRefs[1].w).toBe(540);
  expect(sel('im2').photoRefs).toHaveLength(1);
  expect(sel('im0').prompt).toMatch(/@image 2/);
  expect(sel('im1').photoRefs.map((t) => t.id)).toEqual(rio);
  expect($('[data-act=regen]').disabled).toBe(false);
  expect(state.jobs).toHaveLength(0);
});

it('saves ideas after minimizing and resumes the same edit with cached frames', async () => {
  const { $, calls, state, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, dialog, scanFolder, files } =
    await studio(2);
  reviewAnalysis();
  await runAnalysis();
  const id = state.film.id;
  go(2);
  newIdeas();
  const pending = sendIdeas();
  expect($('.ideaLoading').getAttribute('aria-busy')).toBe('true');
  expect($('#ideaClock').textContent).toBe('00:00');
  dialog.close();
  await pending;
  expect(state.film.pitches).toHaveLength(3);
  expect(calls.at(-1).effort).toBe('medium');
  const count = calls.length;
  go(0);
  await expect.poll(() => !!$('.recentCard img')).toBe(true);
  $('.recentCard').click();
  expect($('.pitchEdit')).toBeTruthy();
  go(0);
  await scanFolder(files);
  reviewAnalysis();
  await runAnalysis();
  expect(state.film.id).toBe(id);
  expect(state.projects).toHaveLength(1);
  expect(state.film.pitches).toHaveLength(3);
  expect(calls).toHaveLength(count);
});
it('translates both directions, rejects a stale reply and retries without losing text', async () => {
  const { $, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, expandPitch, flushTranslations } = await studio(1);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  await sendIdeas();
  await expandPitch();
  $('[data-act="layout:1"]').click();
  const field = (lang) => $('[data-fieldname=action][lang=' + lang + ']');
  const type = (lang, value) => {
    field(lang).value = value;
    field(lang).dispatchEvent(new win.Event('input', { bubbles: true }));
  };
  let release;
  win.fetch = async (url, opts) => {
    if (!url.endsWith('/rewrite-hook')) return Response.json([]);
    expect(JSON.parse(opts.body).task).toBe('translate');
    return new Promise((resolve) => {
      release = (text) => resolve(Response.json({ translations: [text] }));
    });
  };
  type('vi', 'Quay lại');
  const first = flushTranslations();
  type('en', 'Turn now');
  release('Turn around');
  await first;
  expect(field('en').value).toBe('Turn now');
  const second = flushTranslations();
  release('Quay lại ngay');
  await second;
  expect(field('vi').value).toBe('Quay lại ngay');
  type('vi', 'Đứng lại');
  const third = flushTranslations();
  release('Stop');
  await third;
  expect(field('en').value).toBe('Stop');
  type('vi', 'Dừng');
  const failed = flushTranslations();
  release('');
  await failed;
  expect(field('vi').value).toBe('Dừng');
  expect($('#syncNotice').textContent).toMatch(/Chưa khớp/);
  $('[data-act=retrySync]').click();
  const retry = flushTranslations();
  release('Halt');
  await retry;
  expect(field('en').value).toBe('Halt');
});

it('can accelerate the episode pass while preserving evidence and the selected overview effort', async () => {
  const { state, $, reviewAnalysis, runAnalysis, calls, go, filmPacket } = await studio(10);
  const effort = filmPacket().effort;
  $('#quickScan').click();
  reviewAnalysis();
  await runAnalysis();
  expect(calls.slice(0, -1).map((c) => c.effort)).toEqual(['low', 'low']);
  expect(calls.at(-1).effort).toBe(effort);
  expect(calls.slice(0, -1).flatMap((c) => c.frames)).toHaveLength(30);
  expect(state.film.rows).toHaveLength(10);
  go(0);
  reviewAnalysis();
  await runAnalysis();
  expect(calls).toHaveLength(3);
});

it('syncs only edited lines in the large prompt and rewrite dialog', async () => {
  const { $, reviewAnalysis, runAnalysis, go, newIdeas, sendIdeas, expandPitch, flushTranslations } = await studio(1);
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  await sendIdeas();
  await expandPitch();
  go(3);
  const orig = win.fetch,
    calls = [];
  win.fetch = async (url, opts) => {
    if (!url.endsWith('/rewrite-hook')) return orig(url, opts);
    const data = JSON.parse(opts.body);
    calls.push(data.rows);
    return Response.json({
      translations: data.rows.map((r) => (r.from === 'vi' ? 'Key' : 'Lăng kính')),
    });
  };
  $('[data-act=expand]').click();
  const vi = $('.readRow [data-col=vi]');
  vi.value = 'Chìa khóa';
  vi.dispatchEvent(new win.Event('input', { bubbles: true }));
  await flushTranslations();
  expect($('.readRow [data-col=en]').value).toBe('Key');
  $('[data-act=applyPair]').click();
  $('[data-act=rewrite]').click();
  const field = $('#preview');
  field.value = field.value.replace(/^Key/, 'Prism');
  field.oninput();
  await flushTranslations();
  $('#langVI').click();
  expect(field.value).toMatch(/^Lăng kính/);
  expect(calls).toEqual([[{ from: 'vi', text: 'Chìa khóa' }], [{ from: 'en', text: 'Prism' }]]);
});

async function scripted() {
  const app = await studio(1);
  app.reviewAnalysis();
  await app.runAnalysis();
  app.go(2);
  app.newIdeas();
  await app.sendIdeas();
  await app.expandPitch();
  return app;
}
function translateWith(reply) {
  const orig = win.fetch,
    calls = [];
  win.fetch = async (url, opts) => {
    if (!url.endsWith('/rewrite-hook')) return orig(url, opts);
    const { rows } = JSON.parse(opts.body);
    calls.push(rows);
    return Response.json({ translations: rows.map(reply) });
  };
  return calls;
}
function typeIn(el, value) {
  el.value = value;
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
}

it('edits the prompt in Vietnamese or English on the panel and sends only the touched line for translation', async () => {
  const { $, go, inputIssue, set, flushTranslations, keep, sel, current } = await scripted();
  go(3);
  const calls = translateWith((r) => (r.from === 'vi' ? 'A red coat' : 'Áo khoác xanh'));
  $('[data-act="promptLang:vi"]').click();
  const vi = $('main .prompt').value;
  typeIn($('main .prompt'), 'Áo khoác đỏ\n' + vi.split('\n').slice(1).join('\n'));
  expect($('.pairStatus').textContent).toMatch(/Đang dịch/);
  // The English side is what gets sent, so it must catch up first.
  const waiting = structuredClone(current());
  waiting.photoRefs = [{ approved: true }];
  expect(inputIssue(waiting, 'im2')).toMatch(/chưa sang tiếng Anh/);
  await flushTranslations();
  expect(calls).toEqual([[{ from: 'vi', text: 'Áo khoác đỏ' }]]);
  expect($('.pairStatus').textContent).toMatch(/Đã khớp/);
  $('[data-act="promptLang:en"]').click();
  expect($('main .prompt').value).toMatch(/^A red coat\n/);
  typeIn($('main .prompt'), $('main .prompt').value.replace('A red coat', 'A blue coat'));
  await flushTranslations();
  $('[data-act="promptLang:vi"]').click();
  expect($('main .prompt').value).toMatch(/^Áo khoác xanh\n/);
  keep();
  expect(sel('im0').prompt).toMatch(/^A blue coat\n/);
  expect(set('im0').items).toHaveLength(2);
});

it('keeps both texts when a prompt translation fails and recovers with one click', async () => {
  const { $, go, flushTranslations } = await scripted();
  go(3);
  let ok = false;
  translateWith(() => (ok ? 'Áo khoác xanh' : ''));
  typeIn($('main .prompt'), $('main .prompt').value.replace(/^.*/, 'A blue coat'));
  await flushTranslations();
  expect($('.pairStatus').textContent).toMatch(/Dịch lỗi/);
  expect($('main .prompt').value).toMatch(/^A blue coat/);
  ok = true;
  $('[data-act=retranslate]').click();
  await flushTranslations();
  await new Promise((done) => setTimeout(done, 0));
  expect($('.pairStatus').textContent).toMatch(/Đã khớp/);
  $('[data-act="promptLang:vi"]').click();
  expect($('main .prompt').value).toMatch(/^Áo khoác xanh/);
});

it('carries a script edit into every media prompt without a dialog and can undo it', async () => {
  const { $, go, sel, set, workingCopy, commit, current, flushTranslations } = await scripted();
  translateWith(() => 'Giữ dòng riêng.');
  current().beats[0].camera = ['Slow push toward the gate.', 'Máy tiến chậm về phía cổng.'];
  commit();
  go(3);
  go(4);
  go(3);
  $('[data-act="asset:3"]').click();
  // A hand-written line and a finished picture both have to survive.
  typeIn($('main .prompt'), $('main .prompt').value + '\nKeep my own line.');
  // Leaving waits for the running translation, then continues without another click.
  go(2);
  expect($('main').dataset.phase).toBe('3');
  await flushTranslations();
  await new Promise((done) => setTimeout(done, 0));
  expect($('main').dataset.phase).toBe('2');
  const image = sel('im3');
  image.imageAsset = { url: '/done.png' };
  const cast = sel('im0').prompt;
  const old = sel('script').beats[0].camera[0];
  current().beats[0].camera = ['Crane down past the gate.', 'Cẩu máy hạ qua cổng.'];
  commit();
  go(3);
  $('[data-act="asset:3"]').click();
  const prompt = $('main .prompt').value;
  expect(prompt).toContain('Crane down past the gate.');
  expect(prompt).not.toContain(old);
  expect(prompt).toContain('Keep my own line.');
  expect($('main').textContent).not.toMatch(/Nguồn đã đổi/);
  expect($('main').textContent).toMatch(/Đã theo kịch bản mới/);
  expect(sel('im0').prompt).toBe(cast);
  expect(sel('im0').script).toBe(sel('script').n);
  go(4);
  expect($('main .prompt').value).toContain('Crane down past the gate.');
  // Only visiting must not replace the finished picture.
  expect(sel('im3').imageAsset).toEqual({ url: '/done.png' });
  expect(set('im3').items.at(-1).n).toBe(sel('im3').n);
  expect(workingCopy('im3').script).toBe(sel('script').n);
});

it('restores the previous prompts from the notice and returns to the new script with one click', async () => {
  const { $, go, commit, current } = await scripted();
  go(4);
  const before = $('main .prompt').value;
  go(2);
  current().beats[0].camera = ['Crane down past the gate.', 'Cẩu máy hạ qua cổng.'];
  commit();
  go(4);
  expect($('main .prompt').value).toContain('Crane down past the gate.');
  $('#toast button').click();
  expect($('main .prompt').value).toBe(before);
  $('[data-act=useSource]').click();
  expect($('main .prompt').value).toContain('Crane down past the gate.');
});

it('leaves characters out of the empty setting prompt', async () => {
  const { emptyPlace } = await studio(1);
  const [en, vi] = emptyPlace({
    cast: [
      ['Haruto, black hair.', 'Haruto, tóc đen.'],
      ['Omega Doom, bulky robot.', 'Omega Doom, robot nặng.'],
    ],
    place: ['Steel arena floor. Omega Doom fills the upper right.', 'Sàn đấu kim loại. Omega Doom chiếm góc phải.'],
  });
  expect([en, vi]).toEqual(['Steel arena floor.', 'Sàn đấu kim loại.']);
});

it('folds the film analysis block by block and remembers it', async () => {
  const { $, go, state, reviewAnalysis, runAnalysis } = await studio(1);
  reviewAnalysis();
  await runAnalysis();
  go(1);
  expect($('#fold-story').hidden).toBe(false);
  expect($('#fold-evidence').hidden).toBe(true);
  $('[data-act="fold:evidence"]').click();
  expect($('#fold-evidence').hidden).toBe(false);
  $('[data-act="fold:story"]').click();
  go(2);
  go(1);
  expect($('#fold-story').hidden).toBe(true);
  expect(state.film.folds.evidence).toBe(true);
  $('[data-act=foldAll]').click();
  expect($('.storyCard [aria-expanded=false]')).toBeNull();
  $('[data-act=foldAll]').click();
  expect($('.storyCard [aria-expanded=true]')).toBeNull();
});

it('points to the episodes that show each character and scans those first', async () => {
  const { state, episodeGuide, spanEpisodes, autoEpisodes, mediaBank } = await studio(1);
  const film = {
    id: 'guide',
    rows: Array.from({ length: 30 }, (_, i) => ({
      name: 'EP' + (i + 1) + '.mp4',
      story: [2, 4, 5].includes(i + 1) ? 'Blaze định thiêu cả hai.' : i > 9 ? 'Haruto vào sàn đấu.' : 'Mở màn.',
      evidence: '',
    })),
  };
  const script = {
    anchor: 'EP18.mp4 · 00:16, đối chiếu EP17',
    cast: [
      ['Haruto, dark suit.', 'Haruto, vest tối.'],
      ['Blaze in a white shirt.', 'Blaze áo trắng.'],
    ],
    place: ['Arena', 'Khán đài thép'],
  };
  const guide = episodeGuide(film, script);
  expect(guide.map((g) => spanEpisodes(g.labels.slice(0, 4)))).toEqual(['EP16–19', 'EP2, EP4–5', 'EP16–19']);
  script.cast[1] = ['Rio, a rival.', 'Rio, đối thủ.'];
  expect(episodeGuide(film, script)[1]).toMatchObject({ named: false });
  script.cast[1] = ['Blaze in a white shirt.', 'Blaze áo trắng.'];
  state.film = film;
  mediaBank.set(
    'guide',
    film.rows.map((r) => ({ name: r.name })),
  );
  const names = autoEpisodes(film, script).map((m) => m.name);
  expect(names[0]).toBe('EP18.mp4');
  expect(names).toEqual(expect.arrayContaining(['EP2.mp4', 'EP4.mp4', 'EP5.mp4', 'EP17.mp4']));
  expect(names).toHaveLength(8);
});

it('shows the references of every hook in the workshop and runs only the complete ones together', async () => {
  const {
    state,
    $,
    reviewAnalysis,
    runAnalysis,
    go,
    newIdeas,
    sendIdeas,
    expandPitch,
    planBatch,
    prepareBatch,
    startBatch,
    set,
    sel,
  } = await studio(2);
  const doc = win.document;
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas();
  $('#ideasCount').value = '2';
  await sendIdeas();
  await expandPitch();
  $('[data-act=pitchTab]').click();
  $('[data-act="pitch:1"]').click();
  await expandPitch();
  state.tab = 'video';
  go(5);
  const card = (h) => $('#job' + h),
    label = (h) => card(h).querySelector('.tag').textContent;
  expect([label(0), label(1)]).toEqual(['Chưa có ref', 'Chưa có ref']);
  expect($('[data-act=pickReady]').disabled).toBe(true);
  // The images of hook 1 are finished after its workshop card already exists.
  state.h = 0;
  for (const a of [0, 1, 2]) {
    state.a = a;
    set('im' + a).items.push({
      ...structuredClone(sel('im' + a)),
      n: 2,
      imageAsset: { url: '/api/hook-ai/assets/r' + a + '.png', job: 'r' + a },
    });
    go(3);
    $('[data-act="pick:2"]').click();
    go(5);
    expect(label(0)).toBe(a < 2 ? 'Thiếu ref' : 'Đủ ref');
  }
  expect(card(0).querySelectorAll('.refCell img')).toHaveLength(3);
  expect(label(1)).toBe('Chưa có ref');
  $('[data-act=pickReady]').click();
  expect(state.group).toEqual([0]);

  // A hook that cannot run is listed, not allowed to stop the rest.
  const fetch = win.fetch,
    prepared = [];
  win.fetch = async (url, opts) => {
    if (!url.includes('/hf/')) return fetch(url, opts);
    if (url.endsWith('/prepare')) {
      prepared.push(JSON.parse(opts.body));
      return Response.json({ token: 't', cost: 3, at: Date.now() });
    }
    return Response.json(
      url.endsWith('/run') ? { id: 't' } : { state: 'done', cost: 3, url: '/api/hook-ai/assets/t.mp4' },
    );
  };
  await planBatch([0, 1]);
  expect($('.heldPlans').textContent).toContain('Hook 02');
  await prepareBatch();
  expect($('#batchBill').textContent).toContain('3 cr · 1 hook');
  startBatch();
  await expect.poll(() => doc.querySelectorAll('.boardCard video').length).toBe(1);
  expect(prepared).toHaveLength(1);
  expect(prepared[0].images).toEqual([{ job: 'r0' }, { job: 'r1' }, { job: 'r2' }]);
  // It already has a result, so choosing the complete hooks again never pays for it twice.
  expect($('[data-act=pickReady]').disabled).toBe(true);
});

it('shares seconds between beats and keeps the total', async () => {
  const { fitBeats, resizeBeats, beatLens, beatCues } = await studio(1);
  expect(fitBeats([1, 1, 1], 10)).toEqual([3.5, 3.5, 3]);
  expect(fitBeats([10, 1, 1], 4)).toEqual([2, 1, 1]);
  expect(fitBeats([1, 1, 1, 1, 1], 4)).toBeNull();
  const beats = [2, 2, 5, 3].map((sec, from) => ({ from, sec, locked: from === 1 }));
  expect(resizeBeats(beats, 5).map((x) => x.from)).toEqual([0, 1, 2, null, 3]);
  expect(resizeBeats(beats, 3).map((x) => [x.from, x.sec])).toEqual([
    [0, 2],
    [1, 7],
    [3, 3],
  ]);
  expect(beatLens({ beats: Array(4) }, 20)).toEqual([5, 5, 5, 5]);
  expect(beatCues({ beats: Array(3), lens: [1, 2, 3], seconds: 12 })).toEqual([0, 2, 6, 12]);
});
it('changes the time and beats of a hook as a new version, by AI or by hand', async () => {
  const app = await studio(1);
  const {
    $,
    calls,
    reviewAnalysis,
    runAnalysis,
    go,
    newIdeas,
    sendIdeas,
    expandPitch,
    sel,
    set,
    beatAction,
    applyBeats,
  } = app;
  reviewAnalysis();
  await runAnalysis();
  go(2);
  newIdeas('EP1.mp4');
  $('#ideasCount').value = '1';
  await sendIdeas();
  await expandPitch();
  expect(calls.at(-1)).toMatchObject({ task: 'expand', seconds: 12, beats: 4 });
  go(4);
  go(2);

  beatAction('length');
  beatAction('beatSet', '20');
  expect($('#beatRows').children).toHaveLength(7);
  expect($('[data-act=beatApply]').textContent).toContain('Viết 7 beat');
  await applyBeats();
  const sent = calls.at(-1);
  expect(sent.scope).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(sent.context.cues.at(-1)).toBe(20);
  expect(sent.context.beats.filter((b) => b.isNew)).toHaveLength(3);
  const long = sel('script');
  expect(long).toMatchObject({ n: 2, seconds: 20, parent: 1 });
  expect(long.beats).toHaveLength(7);
  expect(long.shots).toHaveLength(7);
  expect(long.lens.reduce((a, b) => a + b)).toBe(20);
  expect(set('script').items[0].beats).toHaveLength(4);
  go(4);
  expect(app.current().prompt).toMatch(/Seven (hard-linked )?shots/);
  expect(app.current().duration).toBe(20);
  go(2);

  const before = calls.length;
  beatAction('length');
  beatAction('beatSec', '0', '1');
  beatAction('beatMode', 'none');
  await applyBeats();
  expect(calls).toHaveLength(before);
  expect(sel('script')).toMatchObject({ n: 3, seconds: 21 });
  expect(sel('script').beats).toEqual(long.beats);
  expect(sel('video').prompt).toContain('0–' + sel('script').lens[0] + 's');
});
