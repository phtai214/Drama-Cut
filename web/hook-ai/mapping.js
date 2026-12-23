'use strict';
const refRoles = {
  face: [
    'Cận mặt',
    'Match facial structure, features, eye shape and hairline.',
    'Khớp cấu trúc khuôn mặt, ngũ quan, dáng mắt và chân tóc.',
  ],
  body: [
    'Toàn thân',
    'Use the full silhouette, proportions, stance and scale.',
    'Giữ dáng toàn thân, tỉ lệ cơ thể, tư thế và kích thước.',
  ],
  outfit: [
    'Trang phục',
    'Match the outfit, layers, footwear, fasteners, material and color.',
    'Giữ trang phục, các lớp áo, giày, khóa, chất liệu và màu sắc.',
  ],
  detail: [
    'Chi tiết',
    'Match fine surface markings, textures and accessories.',
    'Giữ họa tiết, chất liệu bề mặt và phụ kiện.',
  ],
  scene: [
    'Toàn cảnh',
    'Use the set layout, horizon, distances and perspective. Leave out anyone in the picture.',
    'Giữ bố cục, chân trời, khoảng cách và phối cảnh. Bỏ mọi người có trong ảnh.',
  ],
  stage: [
    'Chỗ diễn',
    'This is where the action happens. Keep the furniture, its position, the free floor around it and the camera side. Leave out anyone in the picture.',
    'Đây là chỗ diễn ra hành động. Giữ đồ đạc, vị trí, khoảng sàn trống xung quanh và phía đặt máy. Bỏ mọi người có trong ảnh.',
  ],
  texture: [
    'Vật liệu',
    'Use surface material, scale and edge detail.',
    'Lấy vật liệu bề mặt, tỉ lệ và chi tiết đường viền.',
  ],
  light: [
    'Ánh sáng',
    'Match the light direction, shadow softness and palette.',
    'Khớp hướng sáng, độ mềm của bóng và bảng màu.',
  ],
  extra: [
    'Góc khác',
    'Use only for additional visual detail. Do not duplicate the subject.',
    'Chỉ bổ sung chi tiết hình ảnh. Không nhân đôi chủ thể.',
  ],
  pose: ['Tư thế', 'Use the pose, camera height and framing.', 'Lấy tư thế, độ cao máy và cỡ cảnh.'],
};
const photoRoles = (a) =>
  a === 2
    ? ['scene', 'texture', 'light', 'extra', 'stage']
    : a === 3
      ? ['pose', 'scene', 'light', 'extra']
      : ['face', 'body', a === 1 && !state.film && !idea().pair ? 'detail' : 'outfit', 'light', 'extra'];
const roleLabel = (t) => (t.bound != null ? items()[t.bound] : refRoles[t.role][0]);
const photoNote = (t) => (t.bound != null ? 'V' + t.ver : t.name || 'Ảnh riêng');
const mapPattern = /@image[ \t]*(\d+)\b/gi;
function photoLine(t, i, script = sel('script')) {
  const p = '@image ' + (i + 1) + ' — ',
    r = t.bound != null && t.bound < 2 ? script.cast[t.bound] : refRoles[t.role].slice(1);
  return { type: 'ref', en: p + r[0], vi: p + r[1] };
}
function boundPhoto(a, n) {
  const t = imageRef(a, n);
  return hasPhoto(t)
    ? { ...t, id: 'link-' + a, role: a === 2 ? 'scene' : 'extra', bound: a, ver: n, approved: true }
    : null;
}
function setupPhoto(v, a) {
  v.photoRefs =
    a === 3
      ? v.inputs.map((n, i) => boundPhoto(i, n)).filter(Boolean)
      : state.film || idea().pair
        ? []
        : v.frames.map((src, i) => ({ src, id: 'still-' + src, role: photoRoles(a)[i], approved: false }));
  if (!state.film && a === 2)
    v.photoRefs = v.frames.map((src, i) => ({ src, id: 'still-' + src, role: photoRoles(a)[i], approved: false }));
  if (a < 3 && state.film) {
    v.photoRefs = structuredClone(idea().filmRefs?.[a] || []);
    if (a < 2) v.identity = idea().identities?.[a];
    v.style = idea().style;
  }
  regeneratePhotoMap(v, a);
  return v;
}
function regeneratePhotoMap(v, a) {
  const script = set('script').items[v.script - 1],
    rows = imageBlocks(a, v.id, script);
  if (a < 2 && v.identity?.visual && v.photoRefs.some((t) => t.fromFilm))
    rows.push({ type: 'text', en: v.identity.visual[0], vi: v.identity.visual[1] });
  if (v.style && !idea().style) rows.push({ type: 'text', en: v.style[0], vi: v.style[1] });
  const roles = rows.filter((r) => r.type === 'ref');
  const index = rows.findIndex((r) => r.type === 'ref');
  const out = rows.filter((r) => r.type !== 'ref');
  const mapped = v.photoRefs.map((t, i) => {
    const j = t.bound ?? (t.src != null ? idea().sources[a].findIndex((pair) => pair[0] === t.src) : -1);
    const orig = j >= 0 && (t.bound != null || t.role === photoRoles(a)[j]) && roles[j];
    if (!orig) return photoLine(t, i, script);
    const rename = (s) => s.replace(mapPattern, '@image ' + (i + 1));
    return { ...orig, en: rename(orig.en), vi: rename(orig.vi) };
  });
  out.splice(index < 0 ? out.length : index, 0, ...mapped);
  v.parallel = out;
  v.prompt = out.map((r) => r.en).join('\n');
}
// Renumber against stable image keys, including mentions outside the reference list.
function remapPhotos(v, next, a) {
  const prev = v.photoRefs,
    old = pairedRows(v, 'im' + a),
    out = [],
    saved = new Map();
  let pos = -1;
  const swap = (s, vi) =>
    s.replace(mapPattern, (_, n) => {
      const j = next.findIndex((t) => t.id === prev[n - 1]?.id);
      return j < 0 ? (vi ? 'chi tiết đã mô tả' : 'the described detail') : '@image ' + (j + 1);
    });
  for (const row of old) {
    if (v.identity?.visual?.[0] === row.en && !next.some((t) => t.fromFilm && t.subject === v.identity.name)) continue;
    const match = row.en.match(/^\s*@image\s*(\d+)\b/i);
    const mapped = { ...row, en: swap(row.en, false), vi: swap(row.vi || '', true) };
    if (
      match &&
      prev[match[1] - 1] &&
      (row.type === 'ref' || /^\s*@image\s*\d+\s*(?:[—–:-]|anchors|fixes|supplies|determines)/i.test(row.en))
    ) {
      if (pos < 0) pos = out.length;
      saved.set(prev[match[1] - 1].id, mapped);
    } else out.push(mapped);
  }
  const lines = next.map((t, i) =>
    saved.has(t.id) && prev.find((p) => p.id === t.id)?.role === t.role ? saved.get(t.id) : photoLine(t, i),
  );
  out.splice(pos < 0 ? out.length : pos, 0, ...lines);
  if (v.identity && !next.some((t) => t.fromFilm && t.subject === v.identity.name)) delete v.identity;
  v.photoRefs = next;
  v.parallel = out;
  v.prompt = out.map((r) => r.en).join('\n');
}
function updateOpeningRefs(v) {
  if (v.fixedRefs) return;
  const next = v.photoRefs
    .map((t) => (t.bound == null ? t : boundPhoto(t.bound, sel('im' + t.bound).n)))
    .filter(Boolean);
  for (let i = 0; i < 3; i++) {
    const t = boundPhoto(i, sel('im' + i).n);
    if (t && !next.some((x) => x.id === t.id) && !v.excludedPhotos?.includes(i)) next.push(t);
  }
  if (next.map((t) => t.id).join() !== v.photoRefs.map((t) => t.id).join()) remapPhotos(v, next, 3);
  else v.photoRefs = next;
  v.inputs = v.inputs.map((n, i) => sel('im' + i).n);
}
function changePhotos(next, focus) {
  remapPhotos(draft, next, state.a);
  set().pending = structuredClone(draft);
  render(false);
  if (focus != null) $('.photoRack .slot[data-slot="' + focus + '"]')?.focus({ preventScroll: true });
}
function mappedTiles(v) {
  return v.photoRefs || slotIds(v).map((k) => tile(v, k));
}
function mappedSlot(t, i, v) {
  if (!hasPhoto(t)) return false;
  if (t.file && !pendingImages.has(t.file)) return false;
  if (framed(v)) return modeOK(v);
  return i < refLimit(lookupModel(v.id, v.photoRefs ? 'image' : 'video'));
}
function mappingOK(v) {
  const list = mappedTiles(v),
    matches = new Set([...v.prompt.matchAll(mapPattern)].map((x) => +x[1]));
  return matches.size === list.length && list.every((t, i) => mappedSlot(t, i, v) && matches.has(i + 1));
}
// Textareas remain the only editable content. Mirror only the glyphs for actual references.
function markField(el) {
  if (el._colour) {
    el._colour();
    return;
  }
  const wrap = el.parentElement,
    mask = document.createElement('div'),
    ink = document.createElement('div');
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  mask.className = 'mappingInk';
  mask.ariaHidden = 'true';
  mask.append(ink);
  wrap.append(mask);
  el.spellcheck = false;
  el._ink = ink;
  function layout() {
    const cs = getComputedStyle(el),
      r = el.getBoundingClientRect(),
      p = wrap.getBoundingClientRect();
    Object.assign(mask.style, {
      left: r.left - p.left - wrap.clientLeft + wrap.scrollLeft + el.clientLeft + 'px',
      top: r.top - p.top - wrap.clientTop + wrap.scrollTop + el.clientTop + 'px',
      width: el.clientWidth + 'px',
      height: el.clientHeight + 'px',
    });
    for (const prop of [
      'fontFamily',
      'fontSize',
      'fontWeight',
      'lineHeight',
      'letterSpacing',
      'wordSpacing',
      'padding',
      'whiteSpace',
      'textAlign',
      'overflowWrap',
      'wordBreak',
      'tabSize',
      'fontVariant',
      'textTransform',
      'textIndent',
      'fontFeatureSettings',
      'direction',
    ])
      ink.style[prop] = cs[prop];
    sync();
  }
  function sync() {
    ink.style.transform = 'translate(' + -el.scrollLeft + 'px,' + -el.scrollTop + 'px)';
  }
  function paint() {
    if (!el.isConnected || step < 3 || step > 4) return;
    const list = mappedTiles(draft);
    let start = 0,
      html = '';
    for (const m of el.value.matchAll(/@(image|video)[ \t]*(\d+)\b/gi)) {
      const clip = m[1].toLowerCase() === 'video',
        i = +m[2] - 1;
      const valid = clip
        ? step === 4 && activeClips(draft)[i] && i < clipRules(lookupModel(draft.id, 'video')).max
        : mappedSlot(list[i], i, draft);
      html +=
        esc(el.value.slice(start, m.index)) +
        '<mark data-ref="' +
        i +
        '" data-start="' +
        m.index +
        '" data-kind="' +
        (clip ? 'video' : 'image') +
        '" class="' +
        (valid ? 'linkedRef' : 'missingRef') +
        '">' +
        m[0] +
        '</mark>';
      start = m.index + m[0].length;
    }
    ink.innerHTML = html + esc(el.value.slice(start)) + '\u200b';
    layout();
  }
  el._colour = paint;
  el.addEventListener('scroll', sync, { passive: true });
  el.addEventListener('input', paint);
  const observer = new ResizeObserver(() => {
    if (!el.isConnected) {
      observer.disconnect();
      return;
    }
    layout();
  });
  observer.observe(el);
  observer.observe(wrap);
  paint();
}
function paintTokens() {
  if (step !== 3 && step !== 4) return;
  document
    .querySelectorAll(
      'main .prompt,dialog[open] #before,dialog[open] #preview,dialog[open] #confirmPrompt,dialog[open] .readRow textarea',
    )
    .forEach(markField);
}
function photoRail() {
  const refs = draft.photoRefs,
    limit = refLimit(lookupModel(draft.id, 'image'));
  return (
    '<section class="rack photoRack"><div class="bar refMeta"><b>Ảnh ref</b>' +
    '<div class="row">' +
    btn('Trích khung', 'refs', 'scan-line', 'mini') +
    btn('Kho ref', 'reuseAssets', 'gallery-vertical-end', 'mini', 'Chọn ảnh hoặc clip đã có trong phim này') +
    clearIcon(refs.length) +
    '</div></div><div class="rail">' +
    refs
      .map(
        (t, i) =>
          '<div class="tileWrap"><button type="button" class="slot" data-slot="' +
          i +
          '" title="' +
          esc(roleLabel(t) + ' · ' + photoNote(t)) +
          '">' +
          imageTag(t) +
          '<b>' +
          (i + 1) +
          '</b><span>' +
          esc(roleLabel(t)) +
          '</span></button><button class="removeTile" data-act="dropPhoto:' +
          i +
          '" aria-label="Gỡ ' +
          esc(roleLabel(t)) +
          '">' +
          ico('x') +
          '</button></div>',
      )
      .join('') +
    '</div><input hidden id="photoFiles" type="file" multiple accept="image/jpeg,image/png,image/webp"><button class="dropAdd" data-act="photoAdd">' +
    ico('plus') +
    'Thêm ảnh <span>hoặc thả vào đây</span></button><div class="bar refInfo"><small class="' +
    (refs.length > limit ? 'gold' : '') +
    '">' +
    refs.length +
    ' / ' +
    limit +
    ' ảnh · ' +
    (limit ? 'Kéo để xếp thứ tự' : 'Model không nhận ref') +
    '</small>' +
    (state.a === 3
      ? btn('Liên kết lại', 'relinkPhotos', 'link-2', 'mini ghost')
      : btn('Duyệt ảnh', 'reviewRefs', 'check-check', 'mini ghost')) +
    '</div></section>'
  );
}
function mountPhotoRail() {
  const v = draft,
    refs = v.photoRefs;
  if (state.film) $('.controls .setup').insertAdjacentHTML('afterend', photoRail());
  else $('.controls .refs').closest('.field').outerHTML = photoRail();
  $('#photoFiles').onchange = (e) => importPhotos([...e.target.files]);
  const view = $('.view.sourceView');
  if (view && !v.imageAsset) {
    view.classList.add('refStage');
    view.innerHTML =
      '<div class="bar"><b>' +
      esc(items()[state.a]) +
      ' · Ảnh nguồn</b>' +
      btn('Trích khung', 'refs', 'scan-line', 'mini') +
      '</div><div class="proofGrid count' +
      Math.min(4, refs.length) +
      '">' +
      refs
        .map(
          (t, i) =>
            '<button data-act="zoom:' +
            i +
            '">' +
            imageTag(t) +
            '<span>' +
            esc(i + 1 + ' · ' + roleLabel(t)) +
            '<small>' +
            esc(photoNote(t)) +
            '</small></span><b>' +
            ico(t.approved ? 'check-check' : 'expand') +
            '</b></button>',
        )
        .join('') +
      '</div><div class="bar"><small>' +
      refs.filter((t) => t.approved).length +
      ' / ' +
      refs.length +
      ' đã duyệt</small><small>Chưa tạo ảnh AI</small></div>';
    if (!refs.length)
      view.innerHTML =
        '<div class="bar"><b>' +
        esc(items()[state.a]) +
        ' · Ảnh nguồn</b></div><div class="sourceEmpty"><button data-act="refs">' +
        ico(state.a < 3 ? 'scan-face' : 'film') +
        (state.a < 3
          ? '<b>Tự động trích khung</b><small>Tìm khung nét, đủ góc cho nhân vật và bối cảnh</small></button>'
          : '<b>Chọn khung từ video</b><small>Lấy khung hình trong phim làm ảnh tham chiếu</small></button>') +
        '<div class="row">' +
        (state.a < 3 ? btn('Tự chọn khung', 'manualFrames', 'film', 'mini') : '') +
        btn('Thêm ảnh từ máy', 'photoAdd', 'image-plus', 'mini') +
        '</div></div>';
  }
}
async function importPhotos(files) {
  if (!files.length) return;
  const v = draft,
    limit = refLimit(lookupModel(v.id, 'image'));
  if (files.length + v.photoRefs.length > limit) {
    toast('Model này nhận tối đa ' + limit + ' ảnh.');
    return;
  }
  try {
    const added = await Promise.all(files.map(localImage));
    if (v !== draft || step !== 3) return;
    if (files.length + v.photoRefs.length > limit) throw Error('Vượt giới hạn ảnh.');
    const next = v.photoRefs.slice();
    for (const t of added) {
      const role = photoRoles(state.a).find((r) => !next.some((x) => x.role === r)) || 'extra';
      next.push({ ...t, id: t.file, role, approved: true });
    }
    changePhotos(next);
    toast('Đã thêm ' + added.length + ' ảnh · Bấm từng ảnh để chọn vai trò');
  } catch (e) {
    toast(e.message || 'Không thể đọc ảnh.');
  }
}
function photoAction(a, s) {
  if (step !== 3) return false;
  const refs = draft.photoRefs;
  switch (a) {
    case 'photoAdd':
      $('#photoFiles').click();
      break;
    case 'dropPhoto': {
      const t = refs[+s];
      if (t.bound != null) (draft.excludedPhotos ??= []).push(t.bound);
      changePhotos(refs.filter((_, i) => i !== +s));
      toast('Đã gỡ ảnh và cập nhật @image');
      break;
    }
    case 'relinkPhotos':
      delete draft.fixedRefs;
      draft.excludedPhotos = [];
      updateOpeningRefs(draft);
      changePhotos(draft.photoRefs);
      break;
    case 'refs':
      if (state.a < 3 && state.film) openAuto();
      else openFrames();
      break;
    case 'manualFrames':
      openFrames();
      break;
    case 'reviewRefs':
      openFrames();
      break;
    case 'zoom':
      inspectPhoto(+s);
      break;
    case 'regen':
      if (state.a < 2 && !refs.length) {
        toast('Bấm Trích khung để tìm ảnh nhân vật.');
        break;
      }
      if (refs.length > refLimit(lookupModel(draft.id, 'image'))) {
        toast('Số ảnh vượt giới hạn model. Gỡ bớt hoặc đổi model.');
        break;
      }
      if (refs.some((t) => !t.approved) && !draft.imageAsset) openFrames(true);
      else generateMedia();
      break;
    default:
      return false;
  }
  return true;
}
