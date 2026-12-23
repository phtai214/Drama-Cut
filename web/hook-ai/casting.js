'use strict';
async function samplesFor(film, name) {
  const live = film === result && films.find((f) => f.name === name);
  if (live?.samples?.length) return live.samples;
  const saved = film.samples?.find((f) => f.name === name);
  return saved ? (await cacheRead(saved.key))?.samples || [] : [];
}
async function openMovie(source) {
  const video = document.createElement('video'),
    url = source.url || URL.createObjectURL(source.file),
    close = () => {
      video.removeAttribute('src');
      video.load();
      if (!source.url) URL.revokeObjectURL(url);
    };
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(reject, 6000);
      video.onloadeddata = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        reject(Error('decode'));
      };
      video.src = url;
    });
  } catch {
    close();
    throw Error('decode');
  }
  return { video, close };
}
async function readMovieFrames(film, name, times, large = false) {
  if (film !== state.film) return [];
  const source = sourceVideos().find((m) => m.name === name);
  if (!source || !times.length) return [];
  const frames = [];
  let movie;
  try {
    movie = await openMovie(source);
    const { video } = movie;
    for (const at of times) {
      if (!Number.isFinite(at) || at < 0 || at >= video.duration) continue;
      if (at !== video.currentTime) await seekStill(video, at);
      const width = Math.max(
        1,
        Math.round(
          video.videoWidth * Math.min(1, (large ? 1920 : 480) / Math.max(video.videoWidth, video.videoHeight)),
        ),
      );
      const jpeg = frameCanvas(video, width).toDataURL('image/jpeg', large ? 0.96 : 0.78);
      if (jpeg.length <= (large ? 10500000 : 340000)) frames.push({ name, time: fmtClock(at), jpeg, at });
    }
  } catch {
    /* A saved sample remains usable when the original video is offline. */
  } finally {
    movie?.close();
  }
  return frames;
}
async function castingFrames(film, name, time, cast) {
  const selected = [],
    seen = new Set();
  function add(frame) {
    if (!frame.jpeg || seen.has(frame.jpeg) || selected.length >= 18) return;
    seen.add(frame.jpeg);
    selected.push(frame);
  }
  const at = anchorSource(name + ' · ' + time, [{ name }])?.time;
  if (at != null) (await readMovieFrames(film, name, [at, at - 1.5, at + 1.5, at - 4, at + 4])).forEach(add);
  const words = cast.toLowerCase().match(/[\p{L}]{3,}/gu) || [];
  const candidates = (film.rows || [])
    .map((row) => {
      const text = (row.story + ' ' + row.evidence).toLowerCase();
      return { name: row.name, score: words.filter((w) => text.includes(w)).length };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score);
  const names = episodesOf(film),
    index = names.indexOf(name);
  for (const n of new Set([name, ...candidates.map((c) => c.name), names[index - 1], names[index + 1]])) {
    if (!n || selected.length >= 18) continue;
    let samples = await samplesFor(film, n);
    if (!samples.length && n === name && film === state.film) {
      const source = sourceVideos().find((m) => m.name === name);
      if (source) {
        const temp = { name, file: source.file || source, samples: [] };
        await scanSamples(temp, 8);
        samples = temp.samples;
      }
    }
    samples.slice(0, n === name ? 8 : 3).forEach((s) => add({ ...s, name: n }));
  }
  return selected;
}
async function attachCasting(h, casting, frames, film = state.film) {
  if (!casting?.roles || casting.roles.length !== 2) return;
  const resolve = (id) => {
    const m = /^frame-([1-9]\d*)\.jpg$/.exec(id);
    return m ? frames[+m[1] - 1] : null;
  };
  const distinct = casting.roles[0].name?.trim().toLowerCase() !== casting.roles[1].name?.trim().toLowerCase();
  const ids = casting.roles.map((r) => [r.frame, r.detail]);
  const refs = [[], [], []];
  async function storeFrame(frame, role, subject) {
    const large = frame.at != null ? (await readMovieFrames(film, frame.name, [frame.at], true))[0] : null;
    const data = large?.jpeg || frame.jpeg;
    const file = await analysisKey('reference', data);
    if (!(await cacheWrite(file, data))) throw Error('storage');
    return { id: file, file, role, name: frame.name + ' · ' + frame.time, approved: true, fromFilm: true, subject };
  }
  for (const [i, r] of casting.roles.entries()) {
    const main = resolve(r.frame);
    if (!distinct || !main || ids[1 - i].includes(r.frame) || !r.name || r.name === 'NONE') continue;
    if (!h.cast[i].some((s) => s.toLowerCase().includes(r.name.toLowerCase()))) continue;
    refs[i].push(await storeFrame(main, 'face', r.name));
    const detail = resolve(r.detail);
    if (detail && detail.jpeg !== main.jpeg && !ids[1 - i].includes(r.detail))
      refs[i].push(await storeFrame(detail, 'outfit', r.name));
  }
  const env = resolve(casting.environment);
  if (env) refs[2].push(await storeFrame(env, 'scene', ''));
  h.identities = casting.roles.map((r, i) => (refs[i].length ? { name: r.name, visual: r.visual } : null));
  h.style = casting.style;
  h.filmRefs = refs;
  h.poster = refs[0][0]?.file || refs[1][0]?.file || refs[2][0]?.file;
}
function projectAssets() {
  const unique = new Map();
  const add = (t, label, clip = false) => {
    const key = t?.file || t?.job;
    if (key && !unique.has(key)) unique.set(key, { t, label, clip });
  };
  for (const i of visibleIds()) {
    const h = state.film.hooks[i],
      label = 'Hook ' + num(i) + ' · ';
    h.filmRefs?.flat().forEach((t) => add(t, label + t.name));
    for (const k of ['im0', 'im1', 'im2', 'im3', 'video']) {
      const versions = within(i, () => state.sets[setKey(k)]);
      if (!versions) continue;
      for (const v of [versions.pending, ...versions.items.slice().reverse()].filter(Boolean)) {
        if(versions.removed?.includes(v.n)) continue;
        add(v.imageAsset, label + within(i, () => titleOf(k)) + ' · V' + v.n);
        v.photoRefs?.forEach((t) => add(t, label + photoNote(t)));
        Object.values(v.tiles || {}).forEach((t) => add(t, label + (t.name || 'Ảnh ref')));
        if (step === 4) v.videoRefs?.forEach((t) => add(t, label + t.name, true));
      }
    }
  }
  return [...unique.values()];
}
function reusePanel() {
  const choices = projectAssets(),
    target = draft;
  modal(
    'Dùng lại từ phim này',
    '<div class="reuseGrid">' +
      (choices
        .map(
          ({ t, label, clip }, i) =>
            '<button data-reuse="' +
            i +
            '">' +
            (clip ? '<img data-thumb="' + esc(t.file) + '" alt="">' : imageTag(t)) +
            '<small>' +
            esc((clip ? 'Video · ' : '') + label) +
            '</small></button>',
        )
        .join('') || '<p>Chưa có ref hoặc ảnh đã tạo. Hãy trích khung từ phim.</p>') +
      '</div>',
    true,
  );
  hydrateTiles();
  for (const button of dialog.querySelectorAll('[data-reuse]'))
    button.onclick = () => {
      if (draft !== target) return;
      const { t, clip } = choices[+button.dataset.reuse],
        id = t.file || t.job;
      const model = lookupModel(draft.id, kind(activeKey()));
      if (clip) {
        const clips = [...activeClips(draft), structuredClone(t)];
        if (framed(draft) || activeClips(draft).some((v) => v.file === t.file))
          return toast('Dùng chế độ Ảnh ref và chọn clip chưa có.');
        const issue = clipError(model, clips);
        if (issue) return toast(issue);
        clipRows(draft, clips);
        rememberRail();
        return;
      }
      if (mappedTiles(draft).some((x) => x && (x.file || x.job) === id)) return toast('Ảnh này đã có trong bộ ref.');
      if (!framed(draft) && mappedTiles(draft).length >= refLimit(model)) return toast('Đã đủ ảnh cho model này.');
      if (
        step === 3 &&
        state.a < 2 &&
        t.subject &&
        !sel('script').cast[state.a].some((s) => s.toLowerCase().includes(t.subject.toLowerCase()))
      )
        return toast('Ảnh đã gắn với ' + t.subject + '. Chọn đúng nhân vật hoặc dùng Trích khung.');
      const image = {
        file: t.file,
        url: t.url,
        job: t.job,
        name: t.name || 'Ảnh của phim',
        id,
        approved: true,
        fromFilm: t.fromFilm,
        subject: t.subject,
      };
      if (step === 3) {
        const role = photoRoles(state.a).find((r) => !draft.photoRefs.some((x) => x.role === r)) || 'extra';
        dialog.close();
        changePhotos([...draft.photoRefs, { ...image, role }]);
        return;
      }
      draft.tiles ??= {};
      if (framed(draft)) {
        const slot = ['start', 'end'].find((k) => !hasPhoto(tile(draft, k)));
        if (!slot) return toast('Gỡ khung muốn thay trước.');
        draft.tiles[slot] = image;
      } else {
        const slot = 'ext-' + id;
        draft.tiles[slot] = image;
        reorderRefs(draft, [...draft.order, slot]);
      }
      rememberRail();
    };
}
function bindMediaShortcuts() {
  $('.stage .meta .row')?.insertAdjacentHTML(
    'afterbegin',
    (draft.outputUrl || draft.imageAsset
        ? btn('Tạo lại', 'remix', 'rotate-ccw', 'mini reuseVersion', 'Lấy lại prompt, model và ref của V' + draft.n + ' để chỉnh rồi tạo tiếp')
        : btn('Tạo biến thể', 'remix', 'copy-plus', 'mini')),
  );
  if (step === 3 && state.a < 2 && !draft.photoRefs.length)
    $('.controls .setup').insertAdjacentHTML(
      'afterend',
      '<div class="castStatus"><small class="gold">Thiếu ảnh nhân vật · Chưa thể tạo</small></div>',
    );
}
function focusPrompt() {
  const prompt = $('.controls .prompt');
  prompt?.focus();
  prompt?.setSelectionRange(0, 0);
}
function mediaShortcut(a, n) {
  if (step !== 3 && step !== 4) return false;
  if (a === 'reuseAssets') reusePanel();
  else if (a === 'autoFrames') openAuto();
  else if (a === 'remix' || a === 'recreate') {
    const source=a==='recreate'?set().items[n-1]:draft;
    if(!source)return true;
    // Nothing was generated from this version, so continue editing it instead of cloning it.
    if (a === 'recreate' && !source.outputUrl && !source.imageAsset) {
      if (source.n !== draft.n) act('pick:' + source.n);
      focusPrompt();
      return true;
    }
    keep();
    const next = structuredClone(source);
    for (const k of ['outputUrl', 'jobID', 'imageAsset', 'actual', 'quoted']) delete next[k];
    next.parent = source.n;
    next.fixedRefs = true;
    commit(next);
    render();
    focusPrompt();
    toast('Đã lấy lại prompt, model và ref của V' + source.n + '. Chỉnh rồi bấm ' + (step === 4 ? 'Tạo video.' : 'Tạo ảnh.'));
  } else return false;
  return true;
}
function showRenderProgress(view, j, type) {
  let shade = view.querySelector('.jobShade');
  if (!shade) {
    shade = document.createElement('div');
    shade.className = 'jobShade renderGlow';
    shade.setAttribute('role', 'status');
    shade.innerHTML =
      '<div class="renderOrbit">' +
      ico(type === 'image' ? 'image' : 'clapperboard') +
      '</div><h2></h2><p>' +
      esc(asName(lookupModel(j.snapshot.id, type))) +
      ' · <span id="elapsed"></span></p><div class="loadingLine"></div><small>Higgsfield</small>';
    view.append(shade);
  }
  shade.querySelector('h2').textContent = j.errors
    ? 'Đang kết nối lại'
    : j.status === 'wait'
      ? 'Đang xếp hàng'
      : type === 'image'
        ? 'Đang tạo ảnh'
        : 'Đang tạo video';
  tickElapsed();
}
