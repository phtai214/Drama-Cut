'use strict';
const framed = (v) => v.mode === 'frames';
const canPair = (m) => m.medias.some((x) => x.roles?.includes('start_image') && x.roles.includes('end_image'));
const modeOK = (v) => (framed(v) ? canPair : canRef)(lookupModel(v.id, 'video'));
const slotIds = (v) => v.photoRefs || (framed(v) ? ['start', 'end'] : v.order);
const pendingImages = new Map();
function imgDB(id, image) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('hooklab-refs', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('images');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction('images', image ? 'readwrite' : 'readonly'),
        s = tx.objectStore('images');
      const op = image ? s.put(image, id) : s.get(id);
      tx.oncomplete = () => {
        resolve(op.result);
        db.close();
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}

function tileUrl(t) {
  if (t.url) return t.url;
  if (t.file) return pendingImages.get(t.file) || '';
  return '';
}
function hydrateTiles() {
  for (const img of document.querySelectorAll('img[data-thumb]:not([src])'))
    imgDB('poster-' + img.dataset.thumb)
      .then((data) => {
        if (data && img.isConnected) img.src = data;
      })
      .catch(() => {});
  for (const el of document.querySelectorAll('[data-photo]')) {
    const id = el.dataset.photo;
    if (pendingImages.has(id)) {
      if (!el.hasAttribute('src')) el.src = pendingImages.get(id);
      continue;
    }
    imgDB(id)
      .then((data) => {
        if (data) {
          pendingImages.set(id, data);
          el.src = data;
          if (el.isConnected) paintTokens();
        }
      })
      .catch(() => {});
  }
}
function rack(v) {
  currentVideoDraft = v;
  currentVideoKey = setKey('video');
  const m = lookupModel(v.id, 'video'),
    pair = framed(v),
    keys = slotIds(v),
    limit = refLimit(m);
  const tabs = [
    ['refs', 'Ảnh ref', 'images', canRef(m)],
    ['frames', 'Start / End', 'gallery-horizontal-end', canPair(m)],
  ];
  const labels = keys
    .map((a, i) => {
      const t = tile(v, a),
        label = pair ? (i ? 'Khung cuối' : 'Khung đầu') : refLabel(v, a);
      const caption = t.link == null ? 'Ảnh riêng' : 'Hook ' + num(state.h) + ' · V' + t.version;
      return (
        '<div class="tileWrap"><button type="button" class="slot" data-slot="' +
        i +
        '" aria-label="' +
        esc(i + 1 + ' · ' + label) +
        '" title="' +
        esc(label + ' · ' + caption + ' · Kéo hoặc dùng phím ← →') +
        '">' +
        imageTag(t) +
        '<b>' +
        (pair ? (i ? 'END' : 'START') : i + 1) +
        '</b><span>' +
        esc(label) +
        '</span></button>' +
        (hasPhoto(t)
          ? '<button class="removeTile" data-act="removeRef:' +
            i +
            '" aria-label="Gỡ ' +
            esc(label) +
            '" title="Gỡ khỏi video">' +
            ico('x') +
            '</button>'
          : '') +
        '</div>'
      );
    })
    .join('');
  return (
    '<section class="rack"><div class="segments">' +
    tabs
      .map(
        ([key, label, sym, ok]) =>
          '<button ' +
          (!ok ? 'disabled title="Model chưa hỗ trợ chế độ này"' : '') +
          ' aria-pressed="' +
          ((v.mode || 'refs') === key) +
          '" data-act="mode:' +
          key +
          '">' +
          ico(sym) +
          label +
          '</button>',
      )
      .join('') +
    '</div>' +
    (!modeOK(v)
      ? '<small class="gold">Chọn model hỗ trợ ảnh ref hoặc cặp khung đầu và cuối.</small>'
      : '<div class="bar refMeta">' +
        (pair
          ? '<small>Khung đầu và cuối</small>'
          : '<div class="row">' +
            btn('Ảnh Hook ' + num(state.h), 'openHookImages', 'link-2', 'mini') +
            btn('Kho ref', 'reuseAssets', 'gallery-vertical-end', 'mini', 'Chọn ảnh hoặc clip đã có trong phim này') +
            '</div>') +
        '<div class="row"><small>' +
        (pair ? 'Kéo để đảo khung' : keys.length + ' / ' + limit + ' ảnh') +
        '</small>' +
        clearIcon(keys.some((k) => hasPhoto(tile(v, k)))) +
        '</div></div>' +
        '<div class="rail ' +
        (pair ? 'paired' : '') +
        '">' +
        labels +
        '</div>' +
        (pair ? (v.videoRefs?.length ? '<small>Video ref được giữ ở chế độ Ảnh ref.</small>' : '') : clipRack(v)) +
        (pair && !keys.every((k) => hasPhoto(tile(v, k)))
          ? '<small>Chọn hoặc thả ảnh vào khung còn trống.</small>'
          : !pair && keys.length > limit
            ? '<small class="gold">Gỡ bớt ' + (keys.length - limit) + ' ảnh để dùng model này.</small>'
            : '')) +
    '</section>'
  );
}
function moveSlot(from, to) {
  if (from === to) return;
  if (step === 3) {
    const refs = draft.photoRefs.slice();
    refs.splice(to, 0, refs.splice(from, 1)[0]);
    changePhotos(refs, to);
    return;
  }
  const v = draft;
  if (framed(v)) {
    const start = v.tiles?.start || { link: 3 },
      end = v.tiles?.end || tile(v, 'end');
    v.tiles = { ...v.tiles, start: end, end: start };
  } else {
    const order = v.order.slice();
    order.splice(to, 0, order.splice(from, 1)[0]);
    reorderRefs(v, order);
  }
  rememberRail(to);
}
document.addEventListener('pointerdown', (e) => {
  const slot = e.target.closest('.slot');
  if (!slot || !e.isPrimary || e.button !== 0) return;
  const wrap = slot.parentElement,
    nodes = [...wrap.parentElement.children],
    from = +slot.dataset.slot;
  let to = from,
    moved = false;
  const v = draft;
  const rect = nodes.map((n) => n.getBoundingClientRect());
  slot.setPointerCapture(e.pointerId);
  slot.onpointermove = (ev) => {
    const dx = ev.clientX - e.clientX,
      dy = ev.clientY - e.clientY;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    moved = true;
    wrap.classList.add('dragged');
    let best = Infinity;
    rect.forEach((r, i) => {
      const dist = Math.hypot(r.x - rect[from].x - dx, r.y - rect[from].y - dy);
      if (dist < best) {
        to = i;
        best = dist;
      }
    });
    nodes.forEach((el, i) => {
      const dest = i === from ? to : i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i;
      el.style.transform =
        'translate(' +
        (i === from ? dx : rect[dest].x - rect[i].x) +
        'px,' +
        (i === from ? dy : rect[dest].y - rect[i].y) +
        'px)';
      el.querySelector('b').textContent = framed(v) ? (dest ? 'END' : 'START') : dest + 1;
    });
  };
  const end = (ev) => {
    slot.onpointerup = slot.onpointercancel = slot.onlostpointercapture = slot.onpointermove = null;
    if (v !== draft) return;
    wrap.classList.remove('dragged');
    nodes.forEach((el, i) => {
      el.style.transform = '';
      el.querySelector('b').textContent = framed(v) ? (i ? 'END' : 'START') : i + 1;
    });
    if (ev.type === 'pointerup' && moved) moveSlot(from, to);
    if (ev.type === 'pointerup' && !moved) slotDialog(from);
  };
  slot.onpointerup = slot.onpointercancel = slot.onlostpointercapture = end;
});

function slotDialog(i) {
  if (step === 3) {
    inspectPhoto(i);
    return;
  }
  const v = draft,
    keys = slotIds(v),
    key = keys[i];
  const label = framed(v) ? (i ? 'Khung cuối' : 'Khung đầu') : refLabel(v, key);

  modal(
    label + ' · ' + (i + 1) + ' / ' + keys.length,
    '<div class="stack"><div class="bar"><div class="row">' +
      (i ? btn('Sang trái', 'moveSlot:' + i + ':-1', 'arrow-left', 'mini') : '') +
      (i < keys.length - 1 ? btn('Sang phải', 'moveSlot:' + i + ':1', 'arrow-right', 'mini') : '') +
      '</div>' +
      btn('Chọn ảnh trên máy', 'localTile:' + key, 'upload') +
      '</div><input hidden type="file" id="inputTile" accept="image/jpeg,image/png,image/webp">' +
      '<small role="status" id="tileStatus">JPG, PNG hoặc WebP · Tối đa 8 MB. Ảnh lưu trên trình duyệt này.</small><div class="bar">' +
      (String(key).startsWith('ext-') ? '' : btn('Đặt lại', 'resetTile:' + key, 'rotate-ccw', 'ghost')) +
      (typeof key === 'number' && !state.film ? btn('Mở bản gốc', 'asset:' + key, 'arrow-up-right') : '') +
      '</div></div>',
  );
  $('#inputTile').onchange = async (e) => {
    const f = e.target.files[0],
      msg = $('#tileStatus');
    if (!f) return;
    try {
      const t = await localImage(f);
      if (dialog.open && msg.isConnected && v === draft) putTile(key, t);
    } catch {
      msg.textContent = 'Không lưu được ảnh. Kiểm tra định dạng và dung lượng.';
    }
  };
}
function putTile(key, t) {
  draft.tiles ??= {};
  if (t) draft.tiles[key] = t;
  else delete draft.tiles[key];
  rememberRail();
}
function setInputMode(v, mode) {
  if ((v.mode || 'refs') === mode) return;
  const snapshot = { prompt: v.prompt, parallel: v.parallel, signature: [v.id, v.script, v.duration, v.ratio].join() };
  v.savedModes ??= {};
  v.savedModes[v.mode || 'refs'] = snapshot;
  v.mode = mode;
  const old = v.savedModes[mode];
  if (old?.signature === snapshot.signature) {
    v.prompt = old.prompt;
    v.parallel = old.parallel;
  } else {
    delete v.parallel;
    rebuild(v, 'video');
  }
}
document.addEventListener('keydown', (e) => {
  const el = e.target.closest('.slot');
  if (!el) return;
  const i = +el.dataset.slot;
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    moveSlot(i, Math.max(0, Math.min(slotIds(draft).length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1))));
  }
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('.slot');
  if (el && e.detail === 0) slotDialog(+el.dataset.slot);
});
function workAction(a, s, z) {
  switch (a) {
    case 'mode':
      setInputMode(draft, s);
      rememberRail();
      break;
    case 'moveSlot':
      moveSlot(+s, +s + Number(z));
      break;

    case 'resetTile':
      putTile(s);
      break;
    case 'localTile':
      $('#inputTile').click();
      break;
    case 'peekJob':
      viewOutput(+s);
      break;
    case 'updateBill':
      quoteSet.clear();
      updatePrices();
      readUsage();
      refresh();
      break;
    default:
      return false;
  }
  return true;
}

function freeSummary(m) {
  return (
    (m?.free_gens || [])
      .map(
        (x) =>
          '<br>' +
          esc(
            x.remaining +
              ' lượt · ' +
              (x.job_set_types.includes('hf_mult_motion_control')
                ? 'Genjutsu / Isekai'
                : x.job_set_types.includes('ai_influencer_sheet')
                  ? 'AI Influencer Sheet'
                  : x.job_set_types.join(', ')) +
              ' · ' +
              freeRules(x),
          ),
      )
      .join('') + (m?.freeAt ? '<br>Ghi nhận trên Higgsfield · ' + clock(m.freeAt) : '')
  );
}
function freeRules(x) {
  return [
    x.max_duration ? '≤ ' + x.max_duration + 's' : '',
    ...Object.values(x.parameters || {}).map((v) => [v].flat().join(' / ')),
  ]
    .filter(Boolean)
    .join(' · ');
}
const freeFor = (id) => currentMeters()[2]?.free_gens?.find((x) => x.job_set_types.includes(id));
function offerChip(m) {
  const f = freeFor(m.id);
  return f
    ? '<span class="samplePrice" title="' +
        esc(freeRules(f)) +
        '">' +
        f.remaining +
        ' lượt<small>Có điều kiện</small></span>'
    : '';
}
function inFlight() {
  return state.jobs.some((j) => j.h === state.h && j.k === activeKey() && busy(j));
}
const postHF = (path, data) =>
  fetch('/api/hook-ai/hf/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hook-Lab': 'studio' },
    body: JSON.stringify(data),
  }).then((r) => r.json());
async function loadRefs(refs) {
  await Promise.all(
    refs.map(async (t) => {
      if (t?.file && !pendingImages.has(t.file)) {
        const data = await imgDB(t.file);
        if (data) pendingImages.set(t.file, data);
      }
    }),
  );
}
function inputIssue(v, k) {
  if (['im0', 'im1'].includes(k)) {
    if (!v.photoRefs?.length) return 'Thiếu ref cho sheet. Bấm Trích khung để tìm ảnh.';
    // A reused version keeps the script, prompt and refs it was made with.
    const script = (v.fixedRefs && set('script').items[v.script - 1]) || sel('script');
    if (v.script !== script.n) return 'Prompt này giữ kịch bản cũ. Bấm Dùng kịch bản mới trước khi tạo.';
    if (
      v.photoRefs.some(
        (t) =>
          t.fromFilm && t.subject && !script.cast[+k[2]].some((s) => s.toLowerCase().includes(t.subject.toLowerCase())),
      )
    )
      return 'Nhân vật đã đổi. Hãy ghép lại ảnh tham chiếu.';
  }
  if (promptBehind(v)) return 'Bản Việt vừa sửa chưa sang tiếng Anh. Chờ dịch xong hoặc bấm Dịch lại.';
  if (v.prompt.length > 24000) return 'Prompt vượt quá 24.000 ký tự.';
  if (!v.prompt.trim() || v.id === 'auto' || !catalog[kind(k)].some((m) => m.id === v.id))
    return 'Chọn model và nhập prompt.';
  if (k === 'video') {
    if (!modeOK(v) || !supported(v, +v.duration)) return 'Kiểm tra chế độ và thời lượng.';
    const issue = clipIssue(v);
    if (issue) return issue;
    if (!mappedTiles(v).length && !activeClips(v).length) return 'Thêm ảnh hoặc video ref.';
  }
  if (!mappingOK(v)) return 'Kiểm tra ảnh, giới hạn ref và các thẻ @image.';
  if (v.photoRefs?.some((t) => !t.approved)) return 'Duyệt các ảnh tham chiếu trước khi gửi.';
  return '';
}
async function quoteInputs(v, k, parts, requestId) {
  const endpoint = requestId ? 'generate' : 'prepare';
  const type = kind(k),
    images = parts.map((t) => (t.job ? { job: t.job } : tileUrl(t)));
  const localIssue = (message) => Object.assign(Error(message), { localIssue: message });
  if (images.some((u) => !u || (!u.job && !u.startsWith('data:')))) throw localIssue('Thiếu ảnh tham chiếu.');
  if (images.reduce((n, x) => n + (x.length || 0), 0) > 44900000) throw localIssue('Bộ ảnh vượt quá 32 MB.');
  const settings = {
    type,
    id: v.id,
    mode: v.mode || 'refs',
    ratio: v.ratio,
    res: v.res,
    duration: v.duration,
    prompt: v.prompt,
    images,
    requestId,
    sheet: k === 'im0' || k === 'im1',
    film: state.film?.name || '',
    name: 'Hook ' + num(state.h) + ' · ' + kindName(k),
  };
  const clips = type === 'video' ? activeClips(v) : [];
  let form;
  if (clips.length) {
    form = new FormData();
    form.append('settings', JSON.stringify(settings));
    for (const [i, t] of clips.entries()) {
      const file = await imgDB(t.file);
      if (!file || file.size !== t.size) throw localIssue('Cần thêm lại video ' + (i + 1));
      form.append('clip', file, 'ref-' + (i + 1));
    }
  }
  const b = form
    ? await fetch('/api/hook-ai/hf/' + endpoint, {
        method: 'POST',
        headers: { 'X-Hook-Lab': 'studio' },
        body: form,
      }).then((r) => r.json())
    : await postHF(endpoint, settings);
  if (requestId) return b;
  if (!b.token || !Number.isFinite(b.cost))
    throw Error('Chưa lấy được giá. Kiểm tra model, tệp và kết nối Higgsfield. Chưa gen.');
  return b;
}
function newJob(live, cost) {
  if (dirty()) commit();
  const j = {
    h: state.h,
    k: activeKey(),
    single: true,
    live,
    base: draft.n,
    snapshot: structuredClone(draft),
    price: cost,
    status: 'wait',
    since: Date.now(),
  };
  state.jobs.push(j);
  dialog.close();
  render(false);
  return j;
}
const validatingMedia = new WeakSet();
async function generateMedia() {
  if (validatingMedia.has(draft) || inFlight() || ![3, 4].includes(step)) return;
  const k = activeKey(),
    v = draft;
  const parts = mediaTiles(v);
  validatingMedia.add(v);
  const b = $('[data-act=regen]');
  b.disabled = true;
  b.textContent = 'Đang kiểm tra ref…';
  try {
    await loadRefs(parts);
    if (v !== draft || !b.isConnected || inFlight()) return;
    const issue = inputIssue(v, k);
    if (issue) return toast(issue);
    const job = newJob(true, null);
    job.requestId = crypto.randomUUID();
    job.held = spendCredit(knownCost(v, k));
    let result;
    try {
      result = await quoteInputs(job.snapshot, k, parts, job.requestId);
    } catch (error) {
      result = { error: 'unknown', localIssue: error.localIssue };
    }
    job.price = result.cost ?? null;
    receiveSubmission(job, result);
  } catch {
    toast('Không đọc được ảnh tham chiếu. Kiểm tra lại bộ ảnh.');
  } finally {
    validatingMedia.delete(v);
    if (b.isConnected) {
      b.textContent = k === 'video' ? 'Tạo video' : 'Tạo ảnh';
      paintJob();
    }
  }
}
async function submitJob(j, { token, cost }) {
  let x;
  try {
    x = await postHF('run', { token, approved: cost });
  } catch {
    x = { error: 'unknown' };
  }
  receiveSubmission(j, x);
}
function receiveSubmission(j, x) {
  settleSpend(j, !!x.id);
  if (!x.id) {
    setFail(j, x.localIssue ? 'local' : x.error === 'unavailable' ? x.why : x.error, x);
    jobUpdate(j);
    return;
  }
  j.id = x.id;
  jobUpdate(j);
  readUsage();
  follow(j);
}
async function follow(j) {
  if (!busy(j) || !j.id) return;
  const gap = Date.now() - (j.seen || j.since);
  j.seen = Date.now();
  try {
    const x = await postHF('status', { id: j.id });
    if (!x.state) throw Error();
    j.errors = 0;
    if (x.state === 'done' && x.url) {
      j.actual = x.cost;
      noteTook(j, gap);
      return finishJob(j, x.url);
    }
    j.status = x.state;
    if (j.status === 'failed') {
      setFail(j, x.reason === 'nsfw' ? 'nsfw' : 'failed', x);
      j.raw = x.reason;
      j.refunded = x.refunded;
      if (x.refunded > 0) creditReturned();
      else watchRefund(j);
    }
  } catch {
    j.errors = (j.errors || 0) + 1;
    if (j.errors >= 6) {
      setFail(j, 'network');
    }
  }
  jobUpdate(j);
  if (busy(j)) setTimeout(() => follow(j), 4000);
}
function finishJob(j, url) {
  if (j.k !== 'video') return finishImageJob(j, url);
  within(j.h, () => {
    const d = set('video'),
      v = j.snapshot;
    j.initial = d.pending && structuredClone(v);
    v.outputUrl = url;
    v.jobID = j.id;
    v.actual = j.actual;
    v.quoted = j.price;
    v.parent = j.base;
    v.n = d.items.length + 1;
    v.stamp = 'Higgsfield' + ' · ' + clock(Date.now());
    d.items.push(v);
    j.output = v.n;
    delete j.snapshot;
    j.status = 'done';
  });
  const d = within(j.h, () => set('video'));
  if (
    (!d.pending || JSON.stringify(d.pending) === JSON.stringify(j.initial)) &&
    d.items[d.pos].n === j.base &&
    !(step === 4 && state.h === j.h && dirty())
  ) {
    delete d.pending;
    d.pos = j.output - 1;
    if (step === 4 && state.h === j.h) render();
  } else j.status = 'hold';
  delete j.initial;
  jobUpdate(j);
  if (url) readUsage();
}
function jobUpdate(j) {
  save();
  flowHeader();
  paintJob();
  if (step === 5) refreshJobs(j);
  refresh();
  pump();
}
function paintJob() {
  if (step === 3) return paintImageJob();
  if (step !== 4 || !$('.stage .view')) return;
  const view = $('.stage .view'),
    v = sel('video'),
    j = jobFor(state.h, 'video');
  if (!j || !busy(j)) view.querySelector('.jobShade')?.remove();
  $('.jobInfo')?.remove();
  const gen = $('[data-act=regen]');
  if (gen)
    gen.disabled =
      inFlight() ||
      !modeOK(draft) ||
      (!framed(draft) &&
        (!!clipError(lookupModel(draft.id, 'video'), activeClips(draft)) ||
          (clipRules(lookupModel(draft.id, 'video')).motion && (!activeClips(draft).length || !draft.order.length)) ||
          (!draft.order.length && !activeClips(draft).length) ||
          draft.order.length > refLimit(lookupModel(draft.id, 'video')))) ||
      slotIds(draft).some((a) => !hasPhoto(tile(draft, a)));
  if (v.outputUrl && !view.querySelector('.realResult')) {
    view.classList.remove('emptyVideo');
    view.innerHTML = '<video class="realResult" controls playsinline src="' + esc(v.outputUrl) + '"></video>';

    view.insertAdjacentHTML(
      'afterend',
      '<div class="bar liveMeta">' +
        tag('Higgsfield · V' + v.n, 'check', 'green') +
        '<small>' +
        (v.actual == null ? 'Báo giá ' + money(v.quoted) : 'Đã dùng ' + money(v.actual)) +
        ' cr</small><a href="' +
        esc(v.outputUrl) +
        '" target="_blank" rel="noopener noreferrer">Mở video</a></div>',
    );
  }
  if (!j) return;
  if (busy(j)) {
    view.querySelector('video')?.pause();
    showRenderProgress(view, j, 'video');
  } else if (j.reason) {
    if (!j.dismissed) view.insertAdjacentHTML('beforebegin', failCard(j));
  } else if (j.status === 'hold')
    view.insertAdjacentHTML(
      'afterend',
      '<div class="jobInfo">' + btn('Xem kết quả V' + j.output, 'peekJob:' + j.output, 'play') + '</div>',
    );
}
function viewOutput(n) {
  act('pick:' + n);
}
function tickElapsed() {
  const el = $('#elapsed');
  if (!el) return;
  const t = Math.max(0, Math.floor((Date.now() - (jobFor(state.h, activeKey())?.since || Date.now())) / 1000));
  el.textContent = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
setInterval(tickElapsed, 1000);
