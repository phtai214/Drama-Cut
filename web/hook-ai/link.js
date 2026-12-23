'use strict';
const hookSlots = [3, 0, 1, 2];
const imageAt = (a, n) => (n ? oldAsset(a, n) : sel('im' + a));
function imageRef(a, n) {
  const asset = imageAt(a, n);
  return asset.imageAsset || {};
}
function hasPhoto(t) {
  return !!t && (t.file || t.url || t.src != null);
}
function initialOrder() {
  return hookSlots.filter((a) => hasPhoto(imageRef(a)));
}
function refLabel(v, key) {
  const t = v.tiles?.[key];
  return t?.name || items()[key] || 'Ảnh bổ sung';
}
function tile(v, key) {
  const t = v.tiles?.[key];
  if (t && t.link == null) return t;
  const role = t?.link ?? (key === 'start' ? 3 : key);
  if (role === 'end') return {};
  if (!Number.isInteger(role)) return {};
  return { ...imageRef(role, v.inputs[role]), link: role, version: v.inputs[role] };
}
function imageTag(t) {
  const url = tileUrl(t);
  return hasPhoto(t)
    ? '<img alt="" draggable="false" ' +
        (t.file ? 'data-photo="' + esc(t.file) + '" ' : '') +
        (url ? 'src="' + esc(url) + '"' : '') +
        '>'
    : ico('plus');
}
function reorderRefs(v, order) {
  const before = v.order.slice();
  if (before.join() === order.join()) return;
  const old = pairedRows(v, 'video'),
    updated = videoBlocks(v.id, order, +v.duration || 12, set('script').items[v.script - 1], v.ratio || 'auto');
  const fallback = updated.filter((r) => r.type === 'ref'),
    used = new Map();
  const replace = (s, vi) =>
    s?.replace(/@image\s*(\d+)\b/gi, (_, n) => {
      const index = order.indexOf(before[n - 1]);
      return index === -1 ? (vi ? 'chủ thể đã mô tả' : 'the established subject') : '@image ' + (index + 1);
    });
  const rows = [];
  let insert = -1;
  for (const r of old) {
    const match = r.en.match(/^\s*@image\s*(\d+)\s*[—–:-]/i);
    const row = { ...r, en: replace(r.en, false), vi: replace(r.vi, true) };
    if (match || r.type === 'ref') {
      if (insert === -1) insert = rows.length;
      if (match) used.set(before[+match[1] - 1], row);
      continue;
    }
    if (
      rows.length === 0 &&
      before.includes(3) !== order.includes(3) &&
      /^(Based on this start frame|Establish the opening composition)/i.test(r.en)
    )
      rows.push(updated[0]);
    else rows.push(row);
  }
  if (insert < 0) {
    const head = rows.findIndex((r) => r.en === 'ACTIVE REFERENCES');
    insert = head < 0 ? Math.min(1, rows.length) : head + 1;
  }
  rows.splice(insert, 0, ...order.map((key, i) => used.get(key) || fallback[i]));
  v.order = order;
  v.parallel = rows;
  v.prompt = rows.map((r) => r.en).join('\n');
}
// Only newly linked slots can be appended while either prompt editor is open.
function reconcileOrder(v, originalOrder) {
  if (!originalOrder || framed(v) || v.order.join() === originalOrder.join()) return;
  const now = v.order;
  v.order = originalOrder;
  reorderRefs(v, now);
}
function syncInputs(v) {
  if (v.fixedRefs) return;
  const pending = hookSlots.filter((a) => !v.order.includes(a) && !v.excluded?.includes(a) && hasPhoto(imageRef(a)));
  if (pending.length) {
    const pair = framed(v);
    if (pair) setInputMode(v, 'refs');
    reorderRefs(v, [...v.order, ...pending]);
    if (pair) setInputMode(v, 'frames');
  }
  v.inputs = Array.from({ length: 4 }, (_, a) => sel('im' + a).n);
}
function syncLinked() {
  const d = state.sets[setKey('video')];
  if (!d) return;
  const old = d.items[d.pos],
    v = structuredClone(d.pending || old);
  if (v.fixedRefs) return;
  const needed = hookSlots.some(
    (a) =>
      v.inputs[a] !== sel('im' + a).n &&
      ((v.order.includes(a) && !v.tiles?.[a]) ||
        (!v.order.includes(a) && !v.excluded?.includes(a) && hasPhoto(imageRef(a))) ||
        ['start', 'end'].some((k) => (v.tiles?.[k]?.link ?? (!v.tiles?.[k] && k === 'start' ? 3 : -1)) === a)),
  );
  if (!needed) return;
  syncInputs(v);
  // Store the working set independently from the rendered video and its immutable source list.
  d.pending = v;
  if (
    step === 4 &&
    sel('video') === old &&
    draft?.n === old.n &&
    draft === currentVideoDraft &&
    setKey('video') === currentVideoKey
  ) {
    syncInputs(draft);
    d.pending = structuredClone(draft);
    const el = $('.rack');
    if (el) el.outerHTML = rack(draft);
    const area = $('main .prompt');
    if (area) {
      refreshPrompt();
    }
    if (dialog.open && ($('#aiWrite') || $('.reader')) && !dialog.querySelector('.syncNotice')) {
      const notice = document.createElement('small');
      notice.className = 'syncNotice green';
      notice.textContent = 'Ảnh của hook vừa cập nhật. Bản sửa được giữ và sẽ dùng bộ ảnh mới khi lưu.';
      dialog.firstElementChild.after(notice);
    }
    hydrateTiles();
    paintJob();
    refresh();
  }
}
let currentVideoDraft, currentVideoKey;
function rememberRail(focus) {
  set('video').pending = structuredClone(draft);
  if (dialog.open) dialog.close();
  render(false);
  if (focus != null) $('.slot[data-slot="' + focus + '"]')?.focus({ preventScroll: true });
}
function forgetTile(i) {
  const v = draft,
    key = slotIds(v)[i];
  if (key == null) return;
  v.tiles ??= {};
  if (framed(v)) v.tiles[key] = { empty: true };
  else {
    if (Number.isInteger(key)) v.excluded = [...new Set([...(v.excluded || []), key])];
    reorderRefs(
      v,
      v.order.filter((x) => x !== key),
    );
    delete v.tiles[key];
  }
  rememberRail();
  toast('Đã gỡ ảnh khỏi video · Ảnh gốc vẫn còn');
}
function attachRole(a) {
  const v = draft;
  if (framed(v)) {
    v.tiles = { ...v.tiles, start: { link: 3 } };
    v.inputs[3] = sel('im3').n;
    return;
  }
  if (!v.order.includes(a) && v.order.length >= refLimit(lookupModel(v.id, 'video'))) return;
  v.excluded = v.excluded?.filter((n) => n !== a);
  if (v.tiles) delete v.tiles[a];
  v.inputs[a] = sel('im' + a).n;
  if (!v.order.includes(a)) reorderRefs(v, [...v.order, a]);
}
function fileAsData(f) {
  return new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(reader.result);
    reader.onerror = fail;
    reader.readAsDataURL(f);
  });
}
async function localImage(f) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 8 * 1024 * 1024)
    throw Error('Dùng JPG, PNG hoặc WebP tối đa 8 MB mỗi ảnh.');
  const img = await createImageBitmap(f);
  img.close();
  const file = crypto.randomUUID(),
    data = await fileAsData(f);
  await imgDB(file, data);
  pendingImages.set(file, data);
  return { file, name: f.name.replace(/\.[^.]+$/, '').slice(0, 90), size: f.size };
}
async function importPics(files, index) {
  const v = draft;
  if (!files.length || step !== 4) return;
  const pair = framed(v),
    limit = refLimit(lookupModel(v.id, 'video'));
  if ((pair && files.length > 2) || (!pair && files.length + v.order.length > limit)) {
    toast(pair ? 'Chỉ dùng hai khung đầu và cuối.' : 'Model này nhận tối đa ' + limit + ' ảnh.');
    return;
  }
  try {
    const added = await Promise.all(files.map(localImage));
    if (step !== 4 || v !== draft || pair !== framed(v)) return;
    v.tiles ??= {};
    if (pair) {
      const pos = index ?? (hasPhoto(tile(v, 'start')) ? 1 : 0);
      added.forEach((t, i) => (v.tiles[added.length === 2 ? ['start', 'end'][i] : ['start', 'end'][pos]] = t));
    } else {
      if (added.length + v.order.length > limit) throw Error('Quá số ảnh cho phép.');
      const ids = added.map((t) => {
        const k = 'ext-' + t.file;
        v.tiles[k] = t;
        return k;
      });
      reorderRefs(v, [...v.order, ...ids]);
    }
    rememberRail();
    toast('Đã thêm ' + added.length + ' ảnh · Hook ' + num(state.h));
  } catch (e) {
    toast(e.name === 'Error' ? e.message : 'Không đọc được ảnh. Kiểm tra định dạng hoặc dung lượng.');
  }
}
function dragFiles(e) {
  if (!e.dataTransfer?.types.includes('Files')) return;
  const zone = e.target.closest?.('.rack,.imageInbox,.captureDrop');
  if (step !== 4 && step !== 3) return;
  e.preventDefault();
  if (!zone) return;
  if (e.type === 'dragover') {
    document.querySelectorAll('.dropping').forEach((z) => z !== zone && z.classList.remove('dropping'));
    zone.classList.add('dropping');
    e.dataTransfer.dropEffect = 'copy';
  }
  if (e.type === 'drop') {
    zone.classList.remove('dropping');
    const files = [...e.dataTransfer.files];
    if (step === 3 && zone.matches('.photoRack,.captureDrop')) {
      importPhotos(files);
      return;
    }
    if (step === 3) {
      if (files.length === 1) importAsset(files[0]);
      else toast('Chọn một ảnh cho mỗi vai trò.');
      return;
    }
    if (files.some((f) => f.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(f.name))) {
      if (!files.every((f) => /\.(mp4|mov|webm)$/i.test(f.name))) return toast('Thả riêng từng nhóm ảnh hoặc video.');
      return importClips(files);
    }
    const slot = e.target.closest('.slot');
    importPics(files, slot ? +slot.dataset.slot : undefined);
  }
}
document.addEventListener('dragover', dragFiles);
document.addEventListener('drop', dragFiles);
document.addEventListener('dragleave', (e) => {
  const z = e.target.closest?.('.dropping');
  if (z && !z.contains(e.relatedTarget)) z.classList.remove('dropping');
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'morePhotos') {
    importPics([...e.target.files]);
    e.target.value = '';
  }
  if (e.target.id === 'hookPhoto' && e.target.files[0]) importAsset(e.target.files[0]);
});
function linkAct(a, s) {
  switch (a) {
    case 'removeRef':
      forgetTile(+s);
      break;
    case 'addPhotos':
      $('#morePhotos').click();
      break;
    case 'openHookImages':
      openGuide();
      break;
    case 'hookPhoto':
      $('#hookPhoto').click();
      break;
    default:
      return false;
  }
  return true;
}
async function importAsset(f) {
  const v = draft,
    k = activeKey(),
    h = state.h;
  try {
    const t = await localImage(f);
    if (draft !== v || h !== state.h || k !== activeKey()) return;
    keep();
    draft.imageAsset = t;
    commit();
    render();
    toast('Đã dùng ảnh này làm ' + items()[state.a] + ' · Hook ' + num(h));
  } catch {
    toast('Chọn JPG, PNG hoặc WebP tối đa 8 MB.');
  }
}
async function saveImage(t) {
  if (t.url) return saveUrl(t.url, 'Hook-' + num(state.h));
  const a = document.createElement('a');
  a.href = await imgDB(t.file);
  a.download = t.name || 'Hook';
  a.click();
}
function imageTools() {
  const msg =
    '<div class="imageInbox"><input type="file" id="hookPhoto" accept="image/jpeg,image/png,image/webp" hidden>' +
    '<button class="dropAdd" data-act="hookPhoto" title="Dùng một ảnh hoàn chỉnh làm ' +
    esc(items()[state.a]) +
    ', không gọi AI và không tốn credit">' +
    ico('upload') +
    'Dùng ảnh có sẵn <span>không cần tạo</span></button></div>';
  $('.photoRack .dropAdd').insertAdjacentHTML('afterend', msg);
  paintImageJob();
}
function mediaTiles(v) {
  if (step === 4) return slotIds(v).map((k) => tile(v, k));
  return v.photoRefs;
}
function paintImageJob() {
  if (step !== 3 || !$('.imageInbox')) return;
  const j = jobFor(state.h, activeKey());
  $('.imageWait')?.remove();
  $('.failCard')?.remove();
  const b = $('[data-act=regen]');
  if (b) b.disabled = inFlight() || (state.a < 2 && !draft.photoRefs.length);
  const view = $('.stage .view');
  if (view && j && busy(j)) showRenderProgress(view, j, 'image');
  else view?.querySelector('.jobShade')?.remove();
  if (view && j?.live && !busy(j) && j.reason && !j.dismissed) view.insertAdjacentHTML('beforebegin', failCard(j));
  else if (j?.live && j.status === 'hold') {
    $('.photoRack').insertAdjacentHTML(
      'afterend',
      '<div class="imageWait" role="status">' + btn('Dùng ảnh V' + j.output, 'pick:' + j.output, 'image') + '</div>',
    );
  }
}
function finishImageJob(j, url) {
  const current = state.h === j.h && step === 3 && activeKey() === j.k;
  const writing = current && (dirty() || dialog.open);
  within(j.h, () => {
    const d = set(j.k),
      v = j.snapshot,
      old = sel(j.k);
    v.imageAsset = { url, job: j.id };
    v.parent = j.base;
    v.n = d.items.length + 1;
    v.stamp = 'Higgsfield · ' + clock(Date.now());
    v.quoted = j.price;
    v.actual = j.actual;
    d.items.push(v);
    j.output = v.n;
    delete j.snapshot;
    j.status = old.n !== j.base || writing ? 'hold' : 'done';
    if (j.status === 'done') {
      delete d.pending;
      d.pos = v.n - 1;
      syncLinked();
    }
  });
  if (current && !writing && j.status === 'done') render();
  jobUpdate(j);
  readUsage();
}
