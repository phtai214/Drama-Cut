'use strict';
// One writer request at a time. A later edit to either side supersedes any in-flight reply.
const translationMemory = new Map(),
  translateQueue = new Map(),
  latestTranslation = new WeakMap(),
  fieldUpdates = new WeakMap();
let syncTimer,
  syncing = false;
// Translation is a small job, so it uses the quickest writer whose account still has quota.
function translator(chosen) {
  const google = meter(1);
  if (google.m && !google.out) return 'Gemini 4 Hydrogen';
  const own = writerAccount(chosen);
  if (!meter(own).out) return chosen;
  return meter(1 - own).m && !meter(1 - own).out ? (own ? 'GPT-6.3 Astra' : 'Gemini 4 Hydrogen') : chosen;
}
function forgetTranslation(text) {
  for (const k of translationMemory.keys()) if (JSON.parse(k)[3] === text) translationMemory.delete(k);
}
function queueTranslation(key, from, text, chosen, valid, apply) {
  const engine = translator(chosen);
  const item = { key, from, text, engine, valid, apply };
  const cacheKey = JSON.stringify([state.film?.id, engine, from, text]);
  const cached = translationMemory.get(cacheKey);
  if (cached) {
    latestTranslation.set(key, item);
    translateQueue.delete(key);
    queueMicrotask(() => {
      if (latestTranslation.get(key) === item && valid()) apply(cached);
    });
    return;
  }
  item.cacheKey = cacheKey;
  latestTranslation.set(key, item);
  translateQueue.set(key, item);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(flushTranslations, 650);
}
async function flushTranslations() {
  if (syncing || !translateQueue.size) return;
  syncing = true;
  const { engine } = translateQueue.values().next().value;
  const batch = [];
  let size = 0;
  for (const [key, item] of translateQueue) {
    if (item.engine !== engine) continue;
    if (batch.length >= 20 || (batch.length && size + item.text.length > 40000)) break;
    translateQueue.delete(key);
    if (!item.valid()) continue;
    if (!item.text.trim() || item.text.length > 4000) {
      item.apply(null);
      continue;
    }
    size += item.text.length;
    batch.push(item);
  }
  let result;
  try {
    if (!batch.length) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      const rows = batch.map(({ from, text }) => ({ from, text })),
        res = await rewriteHook({ task: 'translate', engine, effort: 'low', rows }, 'Hook ' + num(state.h));
      if (res.status === 409) {
        await pauseAnalysis(1200 * (attempt + 1));
        continue;
      }
      if (!res.ok) break;
      const { translations } = await res.json();
      if (
        Array.isArray(translations) &&
        translations.length === batch.length &&
        translations.every((s) => typeof s === 'string' && s.trim())
      )
        result = translations;
      break;
    }
  } catch {
    /* Leave both edited lines intact for a retry. */
  } finally {
    syncing = false;
    batch.forEach((item, i) => {
      if (latestTranslation.get(item.key) !== item || !item.valid()) return;
      if (result) {
        if (translationMemory.size >= 128) translationMemory.delete(translationMemory.keys().next().value);
        translationMemory.set(item.cacheKey, result[i]);
      }
      item.apply(result?.[i] ?? null);
    });
    if (translateQueue.size) setTimeout(flushTranslations, 100);
  }
}
function syncPending(v) {
  return !!fieldUpdates.get(v)?.size;
}
function syncText(v) {
  return syncPending(v)
    ? 'Đang đồng bộ Việt ↔ Anh…'
    : Object.keys(v.unpaired || {}).length
      ? 'Chưa khớp hai ngôn ngữ'
      : 'Tự dịch Việt ↔ Anh';
}
function followTranslation(from, ...copies) {
  const changes = fieldUpdates.get(from);
  if (changes)
    for (const v of copies) {
      fieldUpdates.set(v, changes);
      for (const update of changes.values()) update.targets.add(v);
    }
}
function syncScriptField(v, i, k, j) {
  const id = i + '.' + k,
    pair = getPair(v, i, k),
    text = pair[j],
    prior = pair[1 - j];
  const changes = fieldUpdates.get(v) || new Map();
  fieldUpdates.set(v, changes);
  const update = { targets: new Set([v]) };
  changes.set(id, update);
  function refreshStatus() {
    if (update.targets.has(draft) && $('#syncNotice')) {
      $('#syncNotice').textContent = syncText(draft);
      $('[data-act=retrySync]').disabled = syncPending(draft) || !Object.keys(draft.unpaired || {}).length;
    }
    if (dialog.open && $('[data-sync-status]') && (v === editCopy || v === planned)) {
      $('[data-sync-status]').textContent = syncText(v);
      const button = v === editCopy ? $('[data-act=applyStory]') : $('#applyRedo');
      if (button) button.disabled = syncPending(v);
    }
  }
  refreshStatus();
  queueTranslation(
    pair,
    j ? 'vi' : 'en',
    text,
    ideaWriter().writer,
    () => changes.get(id) === update,
    (value) => {
      changes.delete(id);
      for (const target of update.targets) {
        const row = getPair(target, i, k);
        if (row[j] !== text || row[1 - j] !== prior || target.unpaired?.[id] !== j) continue;
        if (value != null) {
          row[1 - j] = value;
          delete target.unpaired[id];
          compileScript(target);
        }
        document
          .querySelectorAll('[data-script][data-i="' + i + '"][data-fieldname="' + k + '"][data-j="' + (1 - j) + '"]')
          .forEach((t) => {
            const current = t.dataset.script === 'draft' ? draft : t.dataset.script === 'edit' ? editCopy : planned;
            if (current !== target) return;
            if (value != null) t.value = value;
            const line = t.closest('.scriptLine');
            line.classList.toggle('unpaired', value == null);
            const peek = line.querySelector('.linePeek');
            if (peek) peek.textContent = shortText(row[1], 95);
          });
      }
      refreshStatus();
      if (update.targets.has(draft) && $('#roomStatus')) statusRoom();
      if (value == null) toast('Chưa dịch được. Giữ nguyên bản sửa để anh kiểm tra lại.');
      sizeRoom();
      save();
      syncSettled();
    },
  );
}
