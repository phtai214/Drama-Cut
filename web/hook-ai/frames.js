'use strict';
const timecode = (t) => new Date(Math.round(t * 1000)).toISOString().slice(t >= 3600 ? 11 : 14, 23);
const mediaBank = new Map();
const roleOptions = (t) =>
  t.bound == null
    ? '<select aria-label="Vai trò ảnh">' +
      photoRoles(state.a)
        .map(
          (r) => '<option value="' + r + '" ' + (r === t.role ? 'selected' : '') + '>' + refRoles[r][0] + '</option>',
        )
        .join('') +
      '</select>'
    : '<b>' + esc(roleLabel(t)) + '</b>';
function inspectPhoto(i) {
  const t = draft.photoRefs[i];
  modal(
    'Ảnh ' + (i + 1) + ' · ' + roleLabel(t),
    '<div class="stack fullPhoto"><div class="pixelView">' +
      imageTag(t) +
      '</div><div class="bar"><small id="natural"></small><button id="saveOriginal" class="mini">' +
      ico('download') +
      'Tải ảnh gốc</button><button id="pixelZoom">' +
      ico('zoom-in') +
      '100%</button></div><div class="bar">' +
      roleOptions(t) +
      btn('Trích khung khác', 'manualFrames', 'scan-line') +
      btn('Xác nhận', 'approve:' + i, 'check', 'primary') +
      '</div></div>',
    true,
  );
  hydrateTiles();
  const img = $('.pixelView img');
  const dimensions = () =>
    $('#natural') && ($('#natural').textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' · ' + photoNote(t));
  img.onload = dimensions;
  if (img.complete) dimensions();
  $('#saveOriginal').onclick = () => {
    if (!img.naturalWidth) return;
    const a = document.createElement('a');
    a.href = img.src;
    a.download =
      'Hook-' +
      num(state.h) +
      '-ref-' +
      (i + 1) +
      (img.src.startsWith('data:image/png') ? '.png' : img.src.startsWith('data:image/webp') ? '.webp' : '.jpg');
    a.rel = 'noopener';
    a.target = '_blank';
    a.click();
  };
  $('#pixelZoom').onclick = () => {
    $('#pixelZoom').textContent = $('.pixelView').classList.toggle('actual') ? 'Vừa khung' : '100%';
  };
  $('[data-act="approve:' + i + '"]').onclick = (e) => {
    e.stopPropagation();
    const next = draft.photoRefs.slice();
    next[i] = { ...t, role: $('.fullPhoto select')?.value || t.role, approved: true };
    dialog.close();
    changePhotos(next);
    toast('Đã duyệt ảnh ' + (i + 1));
  };
}

function sourceVideos() {
  const saved = mediaBank.get(state.film?.id || 'demo') || [];
  return [...saved, ...(state.film === result ? films : [])];
}
function seekStill(video, at) {
  return new Promise((ok, fail) => {
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener('seeked', ready);
      video.removeEventListener('error', bad);
    };
    const ready = () => {
        cleanup();
        ok();
      },
      bad = () => {
        cleanup();
        fail(Error('Không đọc được khung này.'));
      };
    const timer = setTimeout(bad, 7000);
    video.addEventListener('seeked', ready);
    video.addEventListener('error', bad);
    video.currentTime = Math.min(Math.max(0, at), Math.max(0, video.duration - 0.002));
  });
}
function frameCanvas(v, width = v.videoWidth) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((width * v.videoHeight) / v.videoWidth);
  if (!c.width || !c.height || v.readyState < 2) throw Error('Đợi video tải xong rồi chọn lại.');
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c;
}
function clarity(c) {
  // Relative edge energy, compared only among nearby frames.
  const w = c.width,
    h = c.height,
    d = c.getContext('2d').getImageData(0, 0, w, h).data;
  let sum = 0;
  for (let y = 1; y < h - 1; y += 2)
    for (let x = 1; x < w - 1; x += 2) {
      const i = (y * w + x) * 4 + 1,
        lap = 4 * d[i] - d[i - 4] - d[i + 4] - d[i - w * 4] - d[i + w * 4];
      sum += lap * lap;
    }
  return sum / (w * h);
}
async function nativeCapture(video) {
  const c = frameCanvas(video),
    blob = (type, q) => new Promise((resolve) => c.toBlob(resolve, type, q));
  let f = await blob('image/png');
  if (!f || f.size > 8388608)
    for (const q of [0.98, 0.95, 0.92, 0.88]) {
      f = await blob('image/jpeg', q);
      if (f && f.size <= 8388608) break;
    }
  if (!f || f.size > 8388608) throw Error('Khung quá lớn. Chọn khung dưới 8 MB.');
  return { blob: f, w: c.width, h: c.height };
}
let closeFrames;
function openFrames() {
  closeFrames?.();
  const v = draft,
    limit = refLimit(lookupModel(v.id, 'image')),
    list = sourceVideos(),
    key = state.film?.id || 'demo';
  let chosen = structuredClone(v.photoRefs),
    exclude = new Set(v.excludedPhotos || []),
    source,
    url,
    token = 0,
    paused = false,
    closed = false,
    saving = false;

  modal(
    'Trích khung · ' + items()[state.a],
    frameTabs(false) +
      '<section class="frameDesk"><div class="footage"><div class="bar"><select id="sourceMovie" aria-label="Chọn video"></select><input id="loadMovie" type="file" accept="video/*,.mkv,.mov,.m4v" hidden multiple><button class="mini enabled" id="moreMovies" title="Chọn một hoặc nhiều tập phim trên máy">' +
      ico('folder-open') +
      'Mở video các tập</button></div>' +
      '<div class="filmScreen"><video muted playsinline controls preload="auto"></video><button id="emptyMovie">' +
      ico('folder-open') +
      '<b>Mở video các tập</b><small>' +
      frameHint() +
      '</small></button></div>' +
      '<div class="frameControls"><button class="mini" id="backFrame" title="Lùi 0,04 giây">' +
      ico('step-back') +
      '</button><input id="atSecond" type="number" value="0.000" title="Thời gian (giây)" min="0" step=".04" aria-label="Giây trong video"><button class="mini" id="nextFrame" title="Tiến 0,04 giây">' +
      ico('step-forward') +
      '</button><span class="grow" id="resolution"></span><button id="takeStill" class="mini">' +
      ico('plus') +
      'Lấy khung</button></div>' +
      '<div class="bar sampleTools"><div class="row"><button class="mini" id="overview">Toàn đoạn</button><button class="mini" id="nearby">Soi gần</button>' +
      '</div><select id="howMany" aria-label="Số khung xem trước">' +
      opts([12, 24, 48], 12) +
      '</select></div><div id="frameGrid"></div><small id="sampling" role="status"></small></div>' +
      '<aside class="framePicks"><div class="bar"><b>Ảnh tham chiếu</b><small id="pickCount"></small></div><div id="proofs"></div><div class="bar"><small id="frameMsg" role="status"></small><button id="saveFrames" class="primary" data-act="saveFrames">' +
      ico('check') +
      'Dùng bộ ảnh</button></div></aside></section>',
    true,
  );
  dialog.classList.add('frameDialog');
  const screen = $('.filmScreen video'),
    menu = $('#sourceMovie'),
    grid = $('#frameGrid'),
    msg = $('#frameMsg'),
    info = $('#sampling'),
    take = $('#takeStill'),
    apply = $('#saveFrames'),
    amount = $('#howMany'),
    time = $('#atSecond');
  let sampler;
  const stopSampler = () => {
    token++;
    if (sampler) {
      sampler.removeAttribute('src');
      sampler.load();
      sampler = null;
    }
  };
  function onClose() {
    if (!dialog.open || !screen.isConnected) cleanup();
  }
  function cleanup() {
    if (closed) return;
    closed = true;
    stopSampler();
    screen.pause();
    screen.removeAttribute('src');
    screen.load();
    if (url) URL.revokeObjectURL(url);
    for (const t of chosen) if (t.blob) URL.revokeObjectURL(t.url);
    if (closeFrames === cleanup) closeFrames = null;
    dialog.removeEventListener('close', onClose);
  }
  closeFrames = cleanup;
  dialog.addEventListener('close', onClose);
  function paint() {
    if (closed) return;
    $('#pickCount').textContent = chosen.length + ' / ' + limit;
    apply.disabled = saving || chosen.length > limit || paused;
    take.disabled = paused || !screen.videoWidth || saving || chosen.length >= limit;
    $('#proofs').innerHTML =
      chosen
        .map(
          (t, i) =>
            '<div class="proofRow" draggable="true" title="Kéo để đổi thứ tự"><button class="inspectPick" draggable="true" data-i="' +
            i +
            '" data-act="zoom:' +
            i +
            '" title="Kéo để sắp xếp · Bấm để soi ảnh gốc">' +
            imageTag(t) +
            '<b>' +
            (i + 1) +
            '</b></button><div>' +
            roleOptions(t) +
            '<small>' +
            esc(t.w ? t.w + ' × ' + t.h + ' · ' + timecode(t.time) : photoNote(t)) +
            '</small></div><button class="sq ghost" aria-label="Gỡ ảnh ' +
            (i + 1) +
            '">' +
            ico('x') +
            '</button></div>',
        )
        .join('') || '<p>Chọn khung bên trái rồi bấm Lấy khung hoặc dấu + trên ảnh.</p>';
    for (const [i, row] of [...document.querySelectorAll('.proofRow')].entries()) {
      const reorder = (from) => {
        if (saving || from === i || !Number.isInteger(from) || !chosen[from]) return;
        chosen.splice(i, 0, chosen.splice(from, 1)[0]);
        paint();
        $('#proofs').children[i].firstElementChild.focus({ preventScroll: true });
      };
      row.ondragstart = (e) => {
        e.dataTransfer.setData('application/x-hook-photo', String(i));
        e.dataTransfer.effectAllowed = 'move';
      };
      row.ondragover = (e) => {
        if (e.dataTransfer.types.includes('application/x-hook-photo')) {
          e.preventDefault();
          row.classList.add('over');
        }
      };
      row.ondragleave = () => row.classList.remove('over');
      row.ondrop = (e) => {
        row.classList.remove('over');
        if (e.dataTransfer.types.includes('application/x-hook-photo')) {
          e.preventDefault();
          reorder(+e.dataTransfer.getData('application/x-hook-photo'));
        }
      };
      row.firstElementChild.onkeydown = (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          reorder(i + (e.key === 'ArrowUp' ? -1 : 1));
        }
      };
      row.title = photoNote(chosen[i]) + ' · Kéo để đổi thứ tự';
      const select = row.querySelector('select');
      if (select) select.onchange = () => (chosen[i].role = select.value);
      row.lastElementChild.onclick = () => {
        if (saving) return;
        const [t] = chosen.splice(i, 1);
        if (t.bound != null) exclude.add(t.bound);
        if (t.blob) URL.revokeObjectURL(t.url);
        msg.textContent = '';
        paint();
      };
      row.firstElementChild.onclick = (e) => {
        e.stopPropagation();
        const t = chosen[i];
        const peek = document.createElement('dialog');
        peek.className = 'wide peekStill';
        peek.innerHTML =
          '<div class="bar"><b>' +
          esc(roleLabel(t)) +
          '</b><small></small><button class="sq" aria-label="Đóng">' +
          ico('x') +
          '</button></div><div class="pixelView">' +
          imageTag(t) +
          '</div>';
        document.body.append(peek);
        peek.showModal();
        hydrateTiles();
        refresh();
        const image = peek.querySelector('img'),
          size = () =>
            (peek.querySelector('small').textContent =
              image.naturalWidth + ' × ' + image.naturalHeight + ' · Bấm ảnh để đổi mức zoom');
        image.onload = size;
        if (image.complete) size();
        image.onclick = () => image.parentElement.classList.toggle('actual');
        peek.querySelector('button').onclick = () => peek.close();
        peek.onclose = () => peek.remove();
      };
    }
    for (const b of grid.querySelectorAll('.stillAdd')) {
      const has = chosen.some((t) => t.id === b.dataset.id);
      b.textContent = has ? '✓' : '+';
      b.disabled = has || paused || saving || chosen.length >= limit;
    }
    hydrateTiles();
    refresh();
  }
  function addFrame(t) {
    if (closed || chosen.length >= limit || chosen.some((x) => x.id === t.id)) {
      if (t.blob) URL.revokeObjectURL(t.url);
      msg.textContent = 'Đã có khung này hoặc đã đủ ảnh.';
      return;
    }
    t.role = photoRoles(state.a).find((r) => !chosen.some((x) => x.role === r)) || 'extra';
    chosen.push(t);
    msg.textContent = '';
    paint();
    $('#proofs').scrollTop = $('#proofs').scrollHeight;
  }
  const idAt = (t) => source.key + '-' + Math.round(t * 1000);
  async function capture(at) {
    if (!source || paused || closed || saving) return;
    const ref = source;
    screen.pause();
    paused = true;
    apply.disabled = true;
    take.disabled = true;
    menu.disabled = true;
    try {
      if (at != null) await seekStill(screen, at);
      if (screen.seeking) throw Error('Chờ video dừng ở khung đã chọn.');
      const sec = screen.currentTime,
        id = idAt(sec),
        { blob, w, h } = await nativeCapture(screen);
      if (closed || ref !== source) return;
      addFrame({
        id,
        w,
        h,
        blob,
        url: URL.createObjectURL(blob),
        time: sec,
        name: ref.name + ' · ' + timecode(sec),
        approved: true,
      });
    } catch (e) {
      msg.textContent = e.message;
    } finally {
      paused = false;
      menu.disabled = false;
      paint();
    }
  }
  function thumbGrid(id, preview, title, action, select) {
    const el = document.createElement('div');
    el.className = 'stillChoice';
    el.innerHTML =
      '<button class="seekThumb" title="' +
      esc(title) +
      '"><img alt="" src="' +
      esc(preview) +
      '"><span>' +
      esc(title) +
      '</span></button><button class="stillAdd" aria-label="Thêm ' +
      esc(title) +
      '">+</button>';
    const plus = el.lastElementChild,
      used = chosen.some((t) => t.id === id);
    plus.dataset.id = id;
    plus.disabled = used || chosen.length >= limit || saving;
    plus.textContent = used ? '✓' : '+';
    el.firstElementChild.onclick = () => {
      if (paused) return;
      grid.querySelector('.atTime')?.classList.remove('atTime');
      el.classList.add('atTime');
      select();
    };
    plus.onclick = action;
    grid.append(el);
    return el;
  }
  function mode(active) {
    stopSampler();
    grid.innerHTML = '';
    for (const el of document.querySelectorAll('.sampleTools button'))
      el.setAttribute('aria-pressed', String(el.id === active));
  }
  async function sample(near = false) {
    if (!source || !screen.videoWidth) return;
    mode(near ? 'nearby' : 'overview');
    const serial = token,
      n = +amount.value,
      duration = screen.duration,
      focus = screen.currentTime;
    const sv = (sampler = document.createElement('video'));
    sv.muted = true;
    sv.playsInline = true;
    sv.preload = 'auto';
    sv.src = screen.src;
    info.textContent = 'Đang tìm khung…';
    let best = -1,
      winner;
    try {
      for (let i = 0; i < n; i++) {
        if (serial !== token) return;
        const at = near
          ? Math.min(
              duration - 0.002,
              Math.max(0, Math.min(duration - (n - 1) * 0.04, Math.max(0, focus - (n / 2) * 0.04))) + i * 0.04,
            )
          : (duration * (i + 0.5)) / n;
        if (!i)
          await new Promise((resolve, reject) => {
            sv.onloadeddata = resolve;
            sv.onerror = reject;
            if (sv.readyState >= 2) resolve();
          });
        if (serial !== token) return;
        await seekStill(sv, at);
        if (serial !== token) return;
        const c = frameCanvas(sv, Math.min(420, sv.videoWidth)),
          id = idAt(at);
        const cell = thumbGrid(
          id,
          c.toDataURL('image/jpeg', 0.9),
          timecode(at),
          () => capture(at),
          () => {
            screen.pause();
            screen.currentTime = at;
          },
        );
        if (near) {
          const score = clarity(c);
          if (score > best) {
            winner = cell;
            best = score;
          }
        }
        info.textContent = 'Đang đọc ' + (i + 1) + ' / ' + n + ' khung';
      }
      if (winner) {
        winner.classList.add('sharp');
        grid.scrollTop = winner.offsetTop - grid.firstChild.offsetTop;
      }
      info.textContent = near
        ? 'Gợi ý nét dựa trên độ tương phản cạnh · Các mốc cách nhau 0,04 giây.'
        : 'Bấm khung để tua, dấu + để thêm ảnh ở độ phân giải gốc.';
    } catch {
      if (serial === token) info.textContent = 'Không đọc được một số khung. Anh có thể tua và lấy khung trực tiếp.';
    }
  }
  function load() {
    stopSampler();
    if (url) URL.revokeObjectURL(url);
    url = null;
    source = list[+menu.value];
    grid.innerHTML = '';
    take.disabled = true;
    if (!source) {
      screen.hidden = true;
      menu.disabled = true;
      return;
    }
    source.key =
      source.url ||
      (source.file ? [source.file.name, source.file.size, source.file.lastModified].join('-') : source.url);
    screen.hidden = false;
    $('#emptyMovie').hidden = true;
    screen.onloadeddata = () => {
      if (closed) return;
      $('#resolution').textContent = screen.videoWidth + ' × ' + screen.videoHeight;
      time.value = '0.000';
      time.max = screen.duration;
      paint();
      sample();
      const cited = anchorSource(sel('script').anchor, [source]);
      if (cited?.time != null && cited.time < screen.duration) screen.currentTime = cited.time;
      else if (source.url && screen.currentTime === 0) screen.currentTime = Math.min(screen.duration / 2, 3.5);
    };
    screen.onerror = () => {
      if (!closed) info.textContent = 'Trình duyệt không giải mã được video này. Chọn tệp MP4 khác.';
    };
    screen.src = source.url || (url = URL.createObjectURL(source.file));
  }
  function movies(preferAnchor = false) {
    menu.innerHTML =
      list.map((m, i) => '<option value="' + i + '">' + esc(m.name) + '</option>').join('') ||
      '<option>Chưa có video</option>';
    menu.disabled = !list.length;
    const cited = preferAnchor && anchorSource(sel('script').anchor, list);
    if (cited) menu.value = String(list.indexOf(cited.item));
    load();
  }
  menu.onchange = load;
  screen.ontimeupdate = () => {
    if (document.activeElement !== time) time.value = screen.currentTime.toFixed(3);
  };
  const goTime = (s) => {
    if (!source || paused || !Number.isFinite(screen.duration)) return;
    screen.pause();
    screen.currentTime = Math.max(0, Math.min(screen.duration - 0.002, s));
  };
  time.onchange = () => goTime(+time.value);
  $('#backFrame').onclick = () => goTime(screen.currentTime - 0.04);
  $('#nextFrame').onclick = () => goTime(screen.currentTime + 0.04);
  $('#moreMovies').onclick = $('#emptyMovie').onclick = () => $('#loadMovie').click();
  $('#loadMovie').onchange = (e) => {
    const entries = [...e.target.files].map((file) => ({ name: file.name, file }));
    if (!entries.length) return;
    mediaBank.set(key, [...entries, ...(mediaBank.get(key) || [])]);
    list.unshift(...entries);
    movies();
  };
  take.onclick = () => capture();
  $('#overview').onclick = () => sample();
  $('#nearby').onclick = () => {
    screen.pause();
    sample(true);
  };
  amount.onchange = () => sample($('#nearby').getAttribute('aria-pressed') === 'true');

  apply.onclick = async (e) => {
    e.stopPropagation();
    if (saving || paused || closed || v !== draft) return;
    saving = true;
    paint();
    msg.textContent = 'Đang lưu…';
    try {
      const next = await Promise.all(
        chosen.map(async (t) => {
          const copy = { ...t, approved: true };
          if (t.blob) {
            const data = await fileAsData(t.blob),
              file = crypto.randomUUID();
            await imgDB(file, data);
            pendingImages.set(file, data);
            delete copy.blob;
            delete copy.url;
            copy.file = file;
            copy.size = data.length;
          }
          return copy;
        }),
      );
      if (closed || v !== draft) return;
      draft.excludedPhotos = [...exclude];
      cleanup();
      dialog.close();
      changePhotos(next);
      toast('Đã cập nhật ' + next.length + ' ảnh tham chiếu');
    } catch {
      saving = false;
      msg.textContent = 'Không lưu được. Kiểm tra dung lượng trình duyệt.';
      paint();
    }
  };
  paint();
  movies(true);
}
