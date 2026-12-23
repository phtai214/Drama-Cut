'use strict';
// File blobs live in IndexedDB, not in hook versions or the JSON export.
const activeClips = (v) => (framed(v) ? [] : v.videoRefs || []);
const clipPattern = /@video[ \t]*(\d+)\b/gi;
const clipHints = [
  [
    'Chuyển động',
    'Follow the timing and weight of the movement. Keep the scripted action, cast and setting.',
    'Lấy nhịp và trọng lực chuyển động. Giữ hành động, nhân vật và bối cảnh theo kịch bản.',
  ],
  [
    'Máy quay',
    'Match camera trajectory and acceleration only. Preserve the established eyelines and screen direction.',
    'Chỉ lấy quỹ đạo và gia tốc máy quay. Giữ hướng nhìn và hướng chuyển động đã xác lập.',
  ],
  [
    'Nhịp dựng',
    'Use the pace of the cuts as a guide within the written shot times. Do not copy subjects or audio.',
    'Lấy nhịp cắt làm mẫu trong thời lượng từng shot. Không sao chép nhân vật hay âm thanh.',
  ],
];
function clipRows(v, next, reset = false) {
  const prev = reset ? [] : activeClips(v),
    rows = pairedRows(v, 'video');
  const remap = (str, vi) =>
    str?.replace(clipPattern, (_, n) => {
      const j = next.findIndex((t) => t.file === prev[n - 1]?.file);
      return j < 0 ? (vi ? 'chuyển động đã mô tả' : 'the described movement') : '@video ' + (j + 1);
    });
  const saved = new Map(),
    out = [];
  for (const row of rows) {
    const m = row.en.match(/^@video\s*(\d+)\s*[—–:-]/i);
    const item = m && prev[+m[1] - 1];
    const r = { ...row, en: remap(row.en, false), vi: remap(row.vi, true) };
    if (item && !saved.has(item.file)) saved.set(item.file, r);
    else out.push(r);
  }
  const at = out.findLastIndex((r) => r.type === 'ref' || r.en === 'ACTIVE REFERENCES');
  const lines = next.map((t, i) => {
    const old = prev.find((x) => x.file === t.file),
      p = '@video ' + (i + 1) + ' — ';
    if (old?.role === t.role && saved.has(t.file)) return saved.get(t.file);
    return { type: 'clip', en: p + clipHints[t.role][1], vi: p + clipHints[t.role][2] };
  });
  out.splice(at < 0 ? Math.min(1, out.length) : at + 1, 0, ...lines);
  v.videoRefs = next;
  v.parallel = out;
  v.prompt = out.map((r) => r.en).join('\n');
}
function clipIssue(v) {
  const clips = activeClips(v),
    m = lookupModel(v.id, 'video');
  if (!clips.length && clipRules(m).motion) return 'Thêm một clip chuyển động cho model này.';
  const err = clipError(m, clips);
  if (err) return err;
  const set = new Set([...v.prompt.matchAll(clipPattern)].map((x) => +x[1]));
  if (set.size !== clips.length || clips.some((_, i) => !set.has(i + 1)))
    return 'Kiểm tra số thứ tự @video trong prompt.';
  return '';
}
function clipRack(v) {
  const clips = activeClips(v),
    { max } = clipRules(lookupModel(v.id, 'video'));
  const err = clipIssue(v);
  return (
    '<div class="refAdds">' +
    '<input id="morePhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>' +
    (v.order.length >= refLimit(lookupModel(v.id, 'video'))
      ? '<button class="dropAdd" disabled>Đã đủ ảnh</button>'
      : btn('Thêm ảnh', 'addPhotos', 'image-plus', 'dropAdd', 'Thêm hoặc thả ảnh vào đây')) +
    '<input id="clipFiles" type="file" multiple hidden accept="video/mp4,video/quicktime,video/webm,.mov,.mp4,.webm">' +
    '<button class="dropAdd" data-act="addClips" ' +
    (clips.length >= max ? 'disabled' : '') +
    ' title="' +
    (max
      ? 'Thả MP4, MOV hoặc WebM · ' + clips.length + ' / ' + max + ' video · Tổng tối đa 128 MB'
      : 'Model không hỗ trợ video tham chiếu') +
    '">' +
    ico('video') +
    'Video ref' +
    (clips.length ? ' · ' + clips.length + '/' + max : '') +
    '</button></div>' +
    (!max && !clips.length ? '<small>Model này không nhận video ref.</small>' : '') +
    clips
      .map(
        (t, i) =>
          '<div class="clipRow"><button class="clipThumb" data-act="watchClip:' +
          i +
          '" aria-label="Xem video ' +
          (i + 1) +
          '"><img alt="" data-thumb="' +
          t.file +
          '">' +
          ico('play') +
          '</button><div><b>@video ' +
          (i + 1) +
          ' <small>· ' +
          Number(t.duration.toFixed(2)) +
          's</small></b><small title="' +
          esc(t.name) +
          '">' +
          esc(t.name) +
          '</small></div><select aria-label="Vai trò video ' +
          (i + 1) +
          '" data-roleclip="' +
          i +
          '">' +
          clipHints
            .map(([s], j) => '<option value="' + j + '" ' + (j === t.role ? 'selected' : '') + '>' + s + '</option>')
            .join('') +
          '</select>' +
          sq('x', 'delClip:' + i, 'Gỡ video ' + (i + 1)) +
          '</div>',
      )
      .join('') +
    (err ? '<small class="gold">' + esc(err) + '</small>' : '')
  );
}
function clipSummary(v) {
  return activeClips(v)
    .map(
      (t, i) =>
        '<div class="clipRow summary"><span class="clipThumb"><img alt="" data-thumb="' +
        t.file +
        '"></span><div><b>@video ' +
        (i + 1) +
        ' · ' +
        clipHints[t.role][0] +
        '</b><small>' +
        esc(t.name) +
        '</small></div><small>' +
        t.duration.toFixed(2) +
        's</small></div>',
    )
    .join('');
}
async function readClip(file) {
  if (!/\.(mp4|mov|webm)$/i.test(file.name) || !file.size) throw Error('Chọn video MP4, MOV hoặc WebM.');
  const video = document.createElement('video'),
    url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    await new Promise((ok, fail) => {
      const end = (e) => {
        clearTimeout(timer);
        video.onloadeddata = video.onerror = null;
        e ? fail(Error('Không đọc được video. Thử MP4 H.264.')) : ok();
      };
      const timer = setTimeout(() => end(true), 15000);
      video.onloadeddata = () => end(false);
      video.onerror = () => end(true);
      video.src = url;
    });
    if (!video.videoWidth || !Number.isFinite(video.duration)) throw Error('Video thiếu hình hoặc thời lượng.');
    const thumb = frameCanvas(video, Math.min(240, video.videoWidth)).toDataURL('image/jpeg', 0.85);
    return {
      thumb,
      file: crypto.randomUUID(),
      size: file.size,
      duration: video.duration,
      name: file.name.slice(0, 100),
      role: 0,
    };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
let readingClips = false;
async function importClips(files) {
  const v = draft,
    m = lookupModel(v.id, 'video'),
    old = activeClips(v);
  if (!files.length || step !== 4 || readingClips) return;
  if (framed(v)) return toast('Chuyển sang Ảnh ref để thêm video.');
  const { max } = clipRules(m);
  if (!max || old.length + files.length > max)
    return toast(max ? 'Model nhận tối đa ' + max + ' video ref.' : 'Chọn model hỗ trợ video ref.');
  if ([...files, ...old].reduce((n, t) => n + t.size, 0) > maxClipBytes) return toast('Tổng video ref tối đa 128 MB.');
  const b = $('[data-act=addClips]'),
    label = b.innerHTML;
  readingClips = true;
  b.disabled = true;
  b.textContent = 'Đang đọc…';
  try {
    const added = [];
    for (const f of files) added.push(await readClip(f));
    const err = clipError(m, [...old, ...added]);
    if (err) throw Error(err);
    for (const [i, t] of added.entries()) {
      await imgDB(t.file, files[i]);
      await imgDB('poster-' + t.file, t.thumb);
      delete t.thumb;
    }
    if (draft !== v || step !== 4 || m.id !== v.id || framed(v) || old.length !== activeClips(v).length || dialog.open)
      return toast('Cấu hình đã đổi. Hãy thêm lại clip.');
    clipRows(v, [...activeClips(v), ...added]);
    rememberRail();
    toast('Đã thêm ' + added.length + ' video ref');
  } catch (e) {
    toast(e.name === 'Error' ? e.message : 'Không lưu được video. Kiểm tra dung lượng trình duyệt.');
  } finally {
    readingClips = false;
    if (b.isConnected) {
      b.disabled = false;
      b.innerHTML = label;
    }
  }
}
async function watchClip(i) {
  const v = draft,
    t = activeClips(v)[i],
    file = await imgDB(t.file).catch(() => null);
  if (v !== draft) return;
  if (!file) return toast('Không tìm thấy clip. Vui lòng thêm lại.');
  const url = URL.createObjectURL(file);
  modal(
    'Video ref · ' + (i + 1),
    '<video controls playsinline style="width:100%;max-height:55vh" src="' +
      url +
      '"></video><div class="bar"><small>' +
      esc(t.name) +
      '</small>' +
      btn('Xong', 'close', 'check', 'primary') +
      '</div>',
    true,
  );
  dialog.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
}
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'clipFiles') {
    importClips([...el.files]);
    el.value = '';
  }
  if (el.dataset.roleclip != null) {
    const next = activeClips(draft).map((t, i) => (i === +el.dataset.roleclip ? { ...t, role: +el.value } : t));
    clipRows(draft, next);
    rememberRail();
  }
});
function clearIcon(has) {
  return has
    ? '<button class="clearRefs sq ghost" title="Gỡ tất cả ảnh ref" aria-label="Gỡ tất cả ảnh ref" data-act="clearPhotos">' +
        ico('trash-2') +
        '</button>'
    : '';
}
function clearPhotos() {
  const v = draft,
    snapshot = structuredClone(v),
    a = step,
    h = state.h;
  if (a === 3) {
    v.excludedPhotos = [0, 1, 2];
    changePhotos([]);
  } else {
    if (framed(v)) {
      v.tiles = { ...v.tiles, start: { empty: true }, end: { empty: true } };
    } else {
      v.excluded = hookSlots.slice();
      for (const k of v.order) if (v.tiles) delete v.tiles[k];
      reorderRefs(v, []);
    }
    rememberRail();
  }
  const post = JSON.stringify(v);
  toast('Đã gỡ tất cả ảnh ref');
  const undo = document.createElement('button');
  undo.textContent = 'Hoàn tác';
  undo.onclick = () => {
    if (v !== draft || step !== a || state.h !== h || JSON.stringify(v) !== post) return toast('Bộ ảnh đã thay đổi.');
    draft = snapshot;
    set().pending = structuredClone(draft);
    render(false);
  };
  $('#toast').append(undo);
  clearTimeout(timer);
  timer = setTimeout(() => ($('#toast').textContent = ''), 6500);
}
function referenceAction(a, s) {
  switch (a) {
    case 'clearPhotos':
      clearPhotos();
      break;
    case 'watchClip':
      watchClip(+s);
      break;
    case 'addClips':
      $('#clipFiles').click();
      break;
    case 'delClip':
      clipRows(
        draft,
        activeClips(draft).filter((_, i) => i !== +s),
      );
      rememberRail();
      break;
    default:
      return false;
  }
  return true;
}

// Hit-test the painted tokens, keeping the native textarea and its text selection.
let refPop = null;
function closeRefPop() {
  if (!refPop) return;
  refPop.node.remove();
  refPop.mark.classList.remove('hot');
  refPop = null;
}
function refHit(e) {
  const el = e.target;
  if (!el._ink) return;
  for (const mark of el._ink.querySelectorAll('mark')) {
    for (const rect of mark.getClientRects()) {
      if (rect.left <= e.clientX && e.clientX <= rect.right && rect.top <= e.clientY && e.clientY <= rect.bottom)
        return mark;
    }
  }
}
function placeRef(node, mark) {
  const rect = mark.getBoundingClientRect(),
    pad = 10,
    w = node.offsetWidth,
    h = node.offsetHeight;
  const left = Math.min(innerWidth - w - pad, Math.max(pad, rect.left + rect.width / 2 - w / 2));
  const top = rect.top > h + pad + 8 ? rect.top - h - 7 : Math.min(innerHeight - h - pad, rect.bottom + 7);
  node.style.left = left + 'px';
  node.style.top = Math.max(pad, top) + 'px';
}
function refName(i) {
  return step === 3
    ? roleLabel(draft.photoRefs[i])
    : framed(draft)
      ? i
        ? 'Khung cuối'
        : 'Khung đầu'
      : refLabel(draft, slotIds(draft)[i]);
}
function refThumb(t, video) {
  return video ? '<img alt="" data-thumb="' + t.file + '">' : imageTag(t);
}
function showRef(el, mark, menu = false) {
  if (refPop?.mark === mark && refPop.menu === menu) return;
  closeRefPop();
  const index = +mark.dataset.ref,
    start = +mark.dataset.start,
    video = mark.dataset.kind === 'video';
  const v = draft,
    list = video ? activeClips(v) : mappedTiles(v),
    item = list[index];
  const label = (i) => (video ? list[i].name : refName(i)),
    tag = (i) => (video ? '@video ' : '@image ') + (i + 1);
  const writable = !el.readOnly && !el.disabled;
  if (menu && !writable) menu = false;
  if (!menu && !item) return;
  const node = document.createElement('div');
  node.className = 'refPopup ' + (menu ? 'refPicker' : 'refPreview');
  node.setAttribute('popover', 'manual');
  node.setAttribute('role', menu ? 'dialog' : 'tooltip');
  node.setAttribute('aria-label', menu ? 'Thay ' + mark.textContent : tag(index));
  (el.closest('dialog') || document.body).append(node);
  refPop = { node, el, mark, menu };
  mark.classList.add('hot');
  if (!menu) {
    node.innerHTML =
      '<div>' + refThumb(item, video) + '<b>' + tag(index) + '</b></div><small>' + esc(label(index)) + '</small>';
  } else {
    const original = el.value,
      restore = () => {
        closeRefPop();
        el.focus({ preventScroll: true });
      };
    node.innerHTML =
      '<div class="bar"><b>Thay <em>' +
      esc(mark.textContent) +
      '</em> bằng</b><button class="sq ghost" aria-label="Đóng danh sách">' +
      ico('x') +
      '</button></div>' +
      '<label>' +
      ico('search') +
      '<input type="search" aria-label="Tìm tham chiếu" placeholder="Tìm theo tên hoặc số…"></label><div class="refOptions"></div>';
    node.querySelector('button').onclick = restore;
    const input = node.querySelector('input'),
      box = node.querySelector('.refOptions');
    const choose = (i) => {
      if (v !== draft || !el.isConnected || el.value !== original) {
        closeRefPop();
        return;
      }
      restore();
      if (i === index) return;
      const scroll = el.scrollTop;
      el.setRangeText(tag(i), start, start + mark.textContent.length, 'end');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.scrollTop = scroll;
      if (el.matches('main textarea')) {
        set().pending = structuredClone(draft);
        save();
      }
    };
    const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace('đ', 'd');
    const filter = () => {
      const q = normalize(input.value.trim());
      box.replaceChildren();
      list.forEach((t, i) => {
        if ((!video && !hasPhoto(t)) || !normalize(tag(i) + ' ' + label(i)).includes(q)) return;
        const row = document.createElement('button');
        row.type = 'button';
        row.setAttribute('aria-pressed', String(index === i));
        row.innerHTML =
          refThumb(t, video) +
          '<span><b>' +
          tag(i) +
          '</b><small>' +
          esc(label(i)) +
          '</small></span>' +
          (index === i ? ico('check') : '');
        row.onclick = () => choose(i);
        box.append(row);
      });
      if (!box.children.length) box.innerHTML = '<small>Không tìm thấy tham chiếu.</small>';
      hydrateTiles();
      lucide.createIcons({ root: node });
    };
    filter();
    input.oninput = filter;
    if (!video && item && el.matches('main textarea')) {
      const upload = document.createElement('input');
      upload.type = 'file';
      upload.hidden = true;
      upload.accept = 'image/jpeg,image/png,image/webp';
      const btn = document.createElement('button');
      btn.className = 'replaceFile';
      btn.innerHTML = ico('upload') + 'Thay ảnh ' + (index + 1) + ' từ máy';
      btn.title = 'Đổi ảnh ở mọi chỗ dùng ' + tag(index);
      btn.onclick = () => upload.click();
      upload.onchange = async () => {
        if (!upload.files[0]) return;
        btn.disabled = true;
        try {
          const t = await localImage(upload.files[0]);
          if (v !== draft || refPop?.node !== node || el.value !== original) return;
          closeRefPop();
          if (step === 4) putTile(slotIds(v)[index], t);
          else {
            if (item.bound != null) (v.excludedPhotos ??= []).push(item.bound);
            const next = v.photoRefs.slice();
            next[index] = { ...t, id: t.file, approved: true, role: item.role };
            if (item.bound == null) {
              v.photoRefs = next;
              set().pending = structuredClone(v);
              render(false);
            } else changePhotos(next);
          }
        } catch {
          btn.disabled = false;
          btn.textContent = 'Thử lại · JPG, PNG, WebP ≤ 8 MB';
        }
      };
      node.append(upload, btn);
    }
    node.onkeydown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        restore();
        return;
      }
      const choices = [...box.querySelectorAll('button')],
        i = choices.indexOf(e.target);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        (choices[i + (e.key === 'ArrowDown' ? 1 : -1)] || input).focus();
      } else if (e.key === 'Enter' && e.target === input) {
        e.preventDefault();
        choices[0]?.click();
      }
    };
  }
  node.showPopover();
  placeRef(node, mark);
  hydrateTiles();
  lucide.createIcons({ root: node });
  if (menu) node.querySelector('input').focus({ preventScroll: true });
}
document.addEventListener('pointermove', (e) => {
  if (refPop?.menu || e.pointerType === 'touch' || e.buttons) return;
  const mark = refHit(e);
  if (e.target._ink) e.target.style.cursor = mark ? 'pointer' : 'text';
  if (mark) showRef(e.target, mark);
  else closeRefPop();
});
document.addEventListener('focusin', (e) => {
  if (refPop?.menu && !refPop.node.contains(e.target)) closeRefPop();
});
document.addEventListener(
  'pointerdown',
  (e) => {
    if (refPop && !refPop.node.contains(e.target)) closeRefPop();
  },
  true,
);
document.addEventListener('click', (e) => {
  if (e.target.selectionStart !== e.target.selectionEnd) return;
  const mark = refHit(e);
  if (mark) showRef(e.target, mark, true);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && refPop && !refPop.menu) {
    closeRefPop();
    return;
  }
  if (!e.target._ink || e.key !== 'Enter' || !e.altKey) return;
  const pos = e.target.selectionStart;
  const mark = [...e.target._ink.querySelectorAll('mark')].find(
    (m) => +m.dataset.start <= pos && +m.dataset.start + m.textContent.length >= pos,
  );
  if (mark) {
    e.preventDefault();
    showRef(e.target, mark, true);
  }
});
document.addEventListener('input', (e) => {
  if (refPop?.el === e.target) closeRefPop();
});
document.addEventListener(
  'scroll',
  (e) => {
    if (refPop && !refPop.node.contains(e.target)) closeRefPop();
  },
  true,
);
window.addEventListener('resize', closeRefPop);
dialog.addEventListener('close', () => {
  if (!dialog.open) closeRefPop();
});
