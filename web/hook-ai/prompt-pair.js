'use strict';
// The Super Prompt can be edited in English or Vietnamese. Only touched lines are translated,
// straight into the other language. `edited` marks a line whose other side is still behind.
const promptPairs = new WeakMap(),
  failedRows = new WeakSet();
const promptLang = () => (state.promptLang === 'vi' ? 'vi' : 'en');
const pairText = (rows, lang) => rows.map((r) => r[lang]).join('\n');
function promptRows(v) {
  const saved = promptPairs.get(v);
  if (saved && saved.source === v.parallel && pairText(saved.rows, 'en') === v.prompt) return saved.rows;
  const rows = pairedRows(v, activeKey());
  promptPairs.set(v, { rows, source: v.parallel });
  return rows;
}
function keepRows(v, rows) {
  v.parallel = rows;
  v.prompt = pairText(rows, 'en');
  promptPairs.set(v, { rows, source: rows });
}
function promptWaiting(v) {
  return !!promptPairs.get(v)?.rows.some((r) => r.edited && !failedRows.has(r));
}
// English is what gets sent, so a Vietnamese edit must reach it first.
const promptBehind = (v) =>
  !!v.parallel?.some((r) => r.edited === 'vi') && pairText(v.parallel, 'en') === v.prompt;
function promptBox(v) {
  const lang = promptLang();
  return (
    '<div class="pairBar"><div class="langPick" role="group" aria-label="Ngôn ngữ prompt">' +
    [
      ['vi', 'Tiếng Việt'],
      ['en', 'English'],
    ]
      .map(
        ([id, name]) =>
          '<button data-act="promptLang:' + id + '" aria-pressed="' + (id === lang) + '">' + name + '</button>',
      )
      .join('') +
    '</div><small class="pairStatus" role="status"></small>' +
    btn('Dịch lại', 'retranslate', 'languages', 'mini', 'Dịch lại dòng đang chọn sang ngôn ngữ kia') +
    '</div>' +
    area('prompt', pairText(promptRows(v), lang), 'prompt', lang === 'en' ? 'Prompt tiếng Anh' : 'Prompt tiếng Việt')
  );
}
function caretRow(el) {
  return el.value.slice(0, el.selectionStart).split('\n').length - 1;
}
function paintPair() {
  const el = $('.controls .prompt');
  if (!el) return;
  const rows = promptRows(draft),
    failed = rows.some((r) => failedRows.has(r)),
    waiting = promptWaiting(draft),
    status = $('.pairStatus');
  status.textContent = waiting
    ? 'Đang dịch…'
    : failed
      ? 'Dịch lỗi'
      : rows.some((r) => r.en.trim() && !r.vi.trim())
        ? 'Thiếu bản Việt'
        : 'Đã khớp';
  status.className = 'pairStatus ' + (waiting ? 'waiting' : failed ? 'gold' : 'matched');
}
function refreshPrompt() {
  const el = $('.controls .prompt');
  if (!el) return;
  const text = pairText(promptRows(draft), promptLang());
  if (el.value !== text) {
    const { selectionStart: a, selectionEnd: b, scrollTop } = el;
    el.value = text;
    el.setSelectionRange(a, b);
    el.scrollTop = scrollTop;
  }
  el._colour?.();
  paintPair();
}
function translatePrompt(v, rows) {
  for (const row of rows) {
    const from = row.edited,
      other = from === 'en' ? 'vi' : 'en',
      text = row[from];
    failedRows.delete(row);
    queueTranslation(
      row,
      from,
      text,
      v.writer,
      () => promptPairs.get(v)?.rows.includes(row) && row.edited === from && row[from] === text,
      (value) => {
        if (value == null) failedRows.add(row);
        else {
          row[other] = value;
          delete row.edited;
          keepRows(v, promptPairs.get(v).rows);
        }
        if (v !== draft) return;
        refreshPrompt();
        save();
        syncSettled();
      },
    );
  }
}
function editPrompt(el) {
  const v = draft,
    lang = promptLang(),
    other = lang === 'en' ? 'vi' : 'en',
    rows = promptRows(v).slice(),
    next = el.value.split('\n');
  let top = 0,
    end = 0;
  while (top < rows.length && top < next.length && rows[top][lang] === next[top]) top++;
  while (
    end < rows.length - top &&
    end < next.length - top &&
    rows[rows.length - 1 - end][lang] === next[next.length - 1 - end]
  )
    end++;
  const gone = rows.slice(top, rows.length - end),
    lines = next.slice(top, next.length - end),
    same = gone.length === lines.length;
  const made = lines.map((text, i) => {
    const found = same ? i : gone.findIndex((r) => r?.[lang] === text);
    const row = gone[found] || { en: '', vi: '', type: 'text' };
    if (!same && found >= 0) gone[found] = null;
    if (row[lang] === text) return row;
    row[lang] = text;
    failedRows.delete(row);
    if (text.trim()) row.edited = lang;
    else {
      row[other] = '';
      delete row.edited;
    }
    return row;
  });
  rows.splice(top, gone.length, ...made);
  keepRows(v, rows);
  translatePrompt(
    v,
    made.filter((r) => r.edited),
  );
  paintPair();
}
// Runs after the panel is drawn: unfinished lines continue, and missing Vietnamese is filled in when it is shown.
function mountPrompt() {
  const el = $('.controls .prompt');
  if (!el) return;
  const rows = promptRows(draft);
  if (promptLang() === 'vi') for (const r of rows) if (r.en.trim() && !r.vi.trim()) r.edited ??= 'en';
  translatePrompt(
    draft,
    rows.filter((r) => r.edited && !failedRows.has(r)),
  );
  paintPair();
}
function promptAction(a, s) {
  if (step !== 3 && step !== 4) return false;
  if (a === 'promptLang') {
    state.promptLang = s;
    render(false);
  } else if (a === 'retranslate') {
    const rows = promptRows(draft),
      el = $('.controls .prompt'),
      behind = rows.filter((r) => r.edited),
      row = rows[caretRow(el)];
    if (!behind.length && row?.[promptLang()].trim()) {
      row.edited = promptLang();
      forgetTranslation(row[row.edited]);
      behind.push(row);
    }
    keepRows(draft, rows);
    translatePrompt(draft, behind);
    paintPair();
    flushTranslations();
  } else return false;
  return true;
}
