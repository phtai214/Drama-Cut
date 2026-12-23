'use strict';
const beatLabels = {
  action: 'Kịch bản & diễn xuất',
  camera: 'Cỡ cảnh & cú máy',
  dialogue: 'Người nói & thoại',
  sound: 'Âm thanh',
  match: 'Raccord & điểm cắt',
};
const beatIcons = {
  action: 'clapperboard',
  camera: 'video',
  dialogue: 'speech',
  sound: 'audio-lines',
  match: 'link-2',
};
const globalLabels = {
  logline: 'Kịch bản',
  opening: 'Dàn cảnh mở đầu',
  place: 'Không gian',
  light: 'Ánh sáng',
  first: 'Nhân vật 1',
  second: 'Nhân vật 2',
};
function compileScript(v) {
  const line = (b, j) =>
    ['camera', 'action', 'dialogue', 'sound', 'match']
      .map((k) => b[k][j].trim())
      .filter(Boolean)
      .join(' ');
  v.shots = v.beats.map((b) => line(b, 0));
  v.shotsVI = v.beats.map((b) => line(b, 1));
  v.summary = v.logline[1];
  return v;
}
state.focusShot ??= 0;
let roomMode = 'vi';
const timing = (i) => beatLabel(draft, i);
function getPair(v, i, k) {
  return i >= 0 ? v.beats[i][k] : k === 'first' ? v.cast[0] : k === 'second' ? v.cast[1] : v[k];
}
function pairs(v, i, mode = 'draft', keys = Object.keys(i < 0 ? globalLabels : beatLabels)) {
  const locked = i >= 0 && v.locks[i],
    labels = i < 0 ? globalLabels : beatLabels;
  return (
    '<div class="scriptPairs ' +
    (mode === 'draft' && roomMode === 'vi' ? 'viOnly' : '') +
    '"><div class="langNames"><span>Nội dung</span><b>Tiếng Việt</b><b>English · Prompt</b></div>' +
    keys
      .map((k) => {
        let pair = getPair(v, i, k);
        return (
          '<div class="scriptLine' +
          (mode === 'draft' && !['action', 'camera'].includes(k) ? ' folded' : '') +
          '"><span>' +
          (mode === 'draft'
            ? '<button class="foldField" aria-expanded="' +
              ['action', 'camera'].includes(k) +
              '">' +
              ico('chevron-down')
            : '') +
          ico(beatIcons[k] || 'map-pin') +
          labels[k] +
          (mode === 'draft' ? '</button>' : '') +
          '</span>' +
          (mode === 'draft' ? '<button class="linePeek">' + esc(shortText(pair[1], 95)) + '</button>' : '') +
          [1, 0]
            .map(
              (j) =>
                '<label><small>' +
                (j ? 'Tiếng Việt' : 'English') +
                '</small><textarea spellcheck="false" rows="1" lang="' +
                (j ? 'vi' : 'en') +
                '" aria-label="' +
                (i >= 0 ? 'Shot ' + (i + 1) + ' · ' : '') +
                labels[k] +
                ' · ' +
                (j ? 'VI' : 'EN') +
                '" data-script="' +
                mode +
                '" data-i="' +
                i +
                '" data-fieldname="' +
                k +
                '" data-j="' +
                j +
                '" ' +
                (locked ? 'readonly' : '') +
                '>' +
                esc(pair[j]) +
                '</textarea></label>',
            )
            .join('') +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}
const shotName = (t) => t.replace(/^\s*\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?\s*s\s*[·:|–-]?\s*/i, '');
document.addEventListener('click', (e) => {
  const button = e.target.closest('.foldField,.linePeek');
  if (!button) return;
  const line = button.closest('.scriptLine');
  const closed = line.classList.toggle('folded');
  line.querySelector('.foldField').setAttribute('aria-expanded', !closed);
  line.querySelector('.linePeek').textContent = shortText(line.querySelector('[lang=vi]').value, 95);
  sizeRoom();
});
function shotSection(v, i) {
  return (
    '<div class="shotArea"><div class="bar beatHeader"><div class="row">' +
    tag(timing(i), 'timer') +
    '<h3>' +
    esc(shotName(v.beats[i].title)) +
    '</h3></div><div class="row">' +
    btn(
      v.locks[i] ? 'Đã khóa' : 'Khóa shot',
      'lock:' + i,
      v.locks[i] ? 'lock' : 'lock-open',
      'mini ghost ' + (v.locks[i] ? 'green' : ''),
    ) +
    (v.locks[i] ? '' : btn('Viết lại shot này', 'redo:' + i, 'sparkles', 'mini editAction')) +
    '</div></div>' +
    pairs(v, i) +
    '</div>'
  );
}
function scriptRoom(v) {
  // Hooks can have a different number of beats.
  const i = (state.focusShot = Math.min(state.focusShot, v.beats.length - 1));
  return (
    '<section class="scriptRoom" id="scriptRoom"><div class="roomTop"><div class="bar roomHead"><div class="grow"><small><span class="hookNumber">HOOK ' +
    num(state.h) +
    '</span> · V' +
    v.n +
    ' · ' +
    lengthOf(v) +
    ' giây</small><h2>' +
    esc(v.title) +
    '</h2></div><div class="row">' +
    btn('Viết lại', 'regen', 'sparkles', 'editAction', 'Nhờ AI viết lại cả kịch bản hoặc từng shot') +
    btn('Làm ảnh & video', 'handoff', 'arrow-right', 'primary') +
    '</div></div><div class="filmStrip" style="--cols:' +
    (v.beats.length > 5 ? Math.ceil(v.beats.length / 2) : v.beats.length) +
    '">' +
    v.beats
      .map(
        (b, n) =>
          '<button data-act="beat:' +
          n +
          '" class="' +
          (n === i ? 'selected' : '') +
          '" title="' +
          esc(shotName(b.title)) +
          '"><span class="shotNum">' +
          num(n) +
          '</span><div><small>' +
          timing(n) +
          '</small><b>' +
          esc(shotName(b.title)) +
          '</b></div>' +
          (v.locks[n] ? ico('lock') : '') +
          '</button>',
      )
      .join('') +
    '</div><div class="bar roomTools"><div class="row">' +
    btn('Bối cảnh & nhân vật', 'setupStory', 'notebook-pen', 'mini editAction') +
    btn('Thêm beat', 'beatNew', 'list-plus', 'mini', 'Thêm một beat sau beat đang mở') +
    (v.locks[0] ? '' : btn('Thử mở đầu khác', 'alternateOpening', 'split', 'mini')) +
    scriptLinks(state.film.hooks[state.h]) +
    '</div><div class="row roomSwitch">' +
    ['Tiếng Việt', 'Việt / Anh', 'Tất cả shot']
      .map((label, n) =>
        btn(label, 'layout:' + n, '', 'mini ' + (roomMode === ['vi', 'pair', 'all'][n] ? 'chosen' : '')),
      )
      .join('') +
    '</div></div></div><details class="lineSummary"><summary>Tóm tắt và cảnh nguồn · ' +
    esc(shortText(v.summary, 96)) +
    '</summary><p class="logline">' +
    esc(v.summary) +
    '</p><p class="logline">' +
    ico('map-pin') +
    ' ' +
    highlightSource(v.anchor) +
    '</p></details>' +
    (roomMode === 'all' ? v.beats.map((b, n) => shotSection(v, n)).join('') : shotSection(v, i)) +
    '<div class="bar footRoom"><small id="roomStatus">' +
    (v.instruction
      ? 'Yêu cầu gần nhất · ' + esc(v.instruction)
      : 'Sửa trực tiếp ở hai cột. Khóa shot để giữ nguyên khi tạo lại.') +
    '</small><div class="row syncBar"><span id="syncNotice" role="status">' +
    syncText(v) +
    '</span>' +
    btn('Dịch lại', 'retrySync', 'languages', 'mini editAction') +
    btn('Tải kịch bản', 'getStory', 'download', 'ghost') +
    '</div></div></section>'
  );
}
function roomScroll() {
  requestAnimationFrame(() => {
    const pane = $('.scriptMain');
    if (pane && getComputedStyle(pane).overflowY === 'auto') pane.scrollTop = 0;
    else $('#scriptRoom')?.scrollIntoView({ block: 'start' });
  });
}
function sizeRoom() {
  // The menu takes two rows on narrow windows, and the pinned script header sits right below it.
  document.documentElement.style.setProperty('--headerHeight', $('body > header').offsetHeight + 'px');
  let fields = [...document.querySelectorAll('textarea[data-script]')].filter((t) => t.clientWidth);
  fields.forEach((e) => (e.style.height = '1px'));
  let heights = fields.map((e) => e.scrollHeight);
  fields.forEach((e, n) => (e.style.height = heights[n] + 3 + 'px'));
}
window.addEventListener('resize', sizeRoom);
document.fonts.ready.then(sizeRoom);
function setupStory() {
  editCopy = structuredClone(draft);
  modal(
    'Kịch bản & bối cảnh · Hook ' + num(state.h),
    '<div class="stack"><label class="field">Tên hook<input id="storyName" value="' +
      esc(draft.title) +
      '"></label><p>Chốt vị trí, ánh sáng và nhận dạng trước khi làm ảnh. Hai cột tương ứng với từng phần của prompt.</p>' +
      pairs(editCopy, -1, 'edit') +
      '<div class="bar">' +
      btn('Hủy', 'close') +
      '<small data-sync-status role="status">Tự dịch Việt ↔ Anh</small>' +
      btn('Áp dụng', 'applyStory', 'check', 'primary') +
      '</div></div>',
    true,
  );
  dialog.classList.add('storySetup');
  sizeRoom();
}
function storyMarkdown(v, seconds = lengthOf(v)) {
  const block = (i, labels) =>
    Object.keys(labels)
      .map((k) => {
        let [en, vi] = getPair(v, i, k);
        return '### ' + labels[k] + '\n\n' + vi + '\n\n' + en;
      })
      .join('\n\n');
  const cues = beatCues(v, seconds);
  return [
    '# ' + v.title + ' · V' + v.n,
    block(-1, globalLabels),
    ...v.beats.map(
      (b, i) =>
        '## ' +
        cues[i] +
        '–' +
        cues[i + 1] +
        's · ' +
        b.title +
        (v.locks[i] ? ' · Đã khóa' : '') +
        '\n\n' +
        block(i, beatLabels),
    ),
  ].join('\n\n');
}
function getStory() {
  const text = storyMarkdown(compileScript(draft));
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  a.download = 'Hook-' + num(state.h) + '-VI-EN.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let editCopy,
  planned,
  requestId = 0;
function markChanged(v, i, k, j) {
  const id = i + '.' + k;
  v.unpaired ??= {};
  v.unpaired[id] = j;
  syncScriptField(v, i, k, j);
}
function issuesScript(v) {
  const keys = Object.keys(v.unpaired || {});
  let empty = false;
  for (const i of [-1, ...v.beats.keys()])
    for (const k of Object.keys(i < 0 ? globalLabels : beatLabels)) {
      if (getPair(v, i, k).some((t) => !t.trim())) empty = true;
    }
  return empty
    ? 'Có trường còn trống.'
    : keys.length
      ? keys.length + ' mục vừa sửa một ngôn ngữ. Kiểm tra bản đối chiếu trước khi chuyển bước.'
      : '';
}
function statusRoom() {
  const status = $('#roomStatus');
  if (!status) return;
  const warn = issuesScript(draft);
  status.textContent = warn || 'Đã chỉnh nháp · Hai cột có thể sửa trực tiếp.';
  status.classList.toggle('gold', !!warn);
  document
    .querySelectorAll('[data-script=draft]')
    .forEach((t) =>
      t
        .closest('.scriptLine')
        .classList.toggle('unpaired', draft.unpaired?.[t.dataset.i + '.' + t.dataset.fieldname] != null),
    );
}
document.addEventListener('input', (e) => {
  let t = e.target;
  if (!t.dataset.script) return;
  const { script, i, fieldname: k, j } = t.dataset,
    v = script === 'draft' ? draft : script === 'edit' ? editCopy : planned;
  getPair(v, +i, k)[+j] = t.value.replace(/[\r\n]+/g, ' ').trim();
  markChanged(v, +i, k, +j);
  compileScript(v);
  t.style.height = '1px';
  t.style.height = t.scrollHeight + 3 + 'px';
  if (script === 'draft') statusRoom();
  else t.closest('.scriptLine').classList.toggle('unpaired', v.unpaired?.[i + '.' + k] != null);
  if (script === 'proposal') $('#applyRedo').disabled = syncPending(v);
});
const presetEdits = [
  [
    'Cận phản ứng',
    'camera',
    'Cận nghiêng ngang mắt từ phía cũ của trục. Giữ nét trên người phản ứng đến cuối nhịp.',
    'Eye-level close profile on the established side. Hold focus on the reaction through the end of the beat.',
  ],
  [
    'Máy tiến chậm',
    'camera',
    'Trung cận ngang vai. Sau khi hướng nhìn ổn định, tiến máy 15 cm rồi dừng ở điểm tiếp xúc.',
    'Medium close-up at shoulder height. Once eyelines settle, push in 15 cm and settle on the point of contact.',
  ],
  [
    'Tăng sức nặng',
    'sound',
    'Nhấn tiếng động chính bằng một lớp trầm ngắn đúng lúc chạm. Hạ nền ngay sau đó.',
    'Layer one low transient on the main contact. Drop the ambience immediately afterward.',
  ],
  [
    'Giữ hồi hộp',
    'match',
    'Giữ biểu cảm cuối trong nửa giây trước khi cắt thẳng theo ánh nhìn.',
    'Hold the final expression for half a second before a hard cut on the eyeline.',
  ],
];
function newProposal(i) {
  if (draft.locks.every(Boolean)) {
    toast('Mở khóa ít nhất một shot để tạo lại.');
    return;
  }
  planned = null;
  requestId++;
  const options = draft.beats
    .map(
      (b, n) =>
        '<option value="' +
        n +
        '" ' +
        (draft.locks[n] ? 'disabled' : '') +
        '>Shot ' +
        (n + 1) +
        ' · ' +
        timing(n) +
        (draft.locks[n] ? ' · Đã khóa' : '') +
        '</option>',
    )
    .join('');
  modal(
    'Viết lại · Hook ' + num(state.h),
    '<div class="stack redoForm"><div class="setup"><label class="field">Phạm vi<select id="scope"><option value="all">Tất cả shot chưa khóa</option>' +
      options +
      '</select></label><label class="field">Chỉnh phần<select id="only"><option value="all">Toàn bộ phân cảnh</option>' +
      Object.entries(beatLabels)
        .map(([k, v]) => '<option value="' + k + '">' + v + '</option>')
        .join('') +
      '</select></label></div>' +
      '<label class="field">Anh muốn điều chỉnh gì?<textarea id="brief" placeholder="Ví dụ, giữ thoại và hướng đánh. Hạ máy ngang khiên để thấy lực va chạm."></textarea></label>' +
      '<div class="row chips">' +
      presetEdits.map(([x]) => btn(x, 'tip:' + x, 'plus', 'mini')).join('') +
      '</div>' +
      '<div class="bar"><label class="row">Cách viết<select id="engine"><option value="">Mẫu cục bộ</option>' +
      (hosted
        ? Object.values(writers)
            .flat()
            .map((x) => '<option>' + x + '</option>')
            .join('')
        : '') +
      '</select><select hidden aria-label="Effort" id="rewriteEffort"></select></label>' +
      btn('Xem bản sửa', 'generatePlan', 'sparkles', 'primary') +
      '</div>' +
      quotaNote('redo') +
      '<small id="redoInfo" role="status"></small><div id="proposal"></div><div class="bar">' +
      btn('Hủy', 'close') +
      '<small data-sync-status role="status"></small><button id="applyRedo" disabled class="primary" data-act="applyRedo">Lưu phiên bản mới</button></div></div>',
    true,
  );
  $('#scope').value = i == null ? 'all' : String(i);
  if (hosted) {
    if (draft.writer) {
      $('#engine').value = draft.writer;
      rewriteLevel();
    }
    $('#brief').parentElement.insertAdjacentHTML(
      'beforebegin',
      '<label class="field">Thao tác<select id="rewriteKind"><option value="edit">Viết lại theo yêu cầu</option><option value="vi">Giữ tiếng Việt, dịch sang tiếng Anh</option><option value="en">Giữ tiếng Anh, dịch sang tiếng Việt</option></select></label>',
    );
    $('#rewriteKind').onchange = () => {
      let translating = $('#rewriteKind').value !== 'edit';
      $('#brief').parentElement.hidden = translating;
      $('#brief').parentElement.style.display = translating ? 'none' : '';
      $('.redoForm .chips').style.display = translating ? 'none' : '';
      $('#engine').options[0].disabled = translating;
      if (translating && !$('#engine').value) $('#engine').value = draft.writer;
      rewriteLevel();
      clearProposal();
    };
  }
  abortOnClose($('#redoInfo'), () => redoRun?.abort());
  $('#engine').oninput = () => {
    rewriteLevel();
    clearProposal();
  };
  for (const id of ['scope', 'only', 'rewriteEffort', 'brief']) $('#' + id).oninput = clearProposal;
  clearProposal();
}
let redoRun = null;
function clearProposal() {
  redoRun?.abort();
  redoRun = null;
  requestId++;
  planned = null;
  $('#proposal').innerHTML = '';
  $('#applyRedo').disabled = true;
  $('[data-act=generatePlan]').disabled = false;
  paintQuotaNotes();
  const online = !!$('#engine').value;
  $('[data-act=generatePlan]').textContent = online
    ? 'Gửi ' + family($('#engine').value) + ' và xem nháp'
    : 'Xem bản sửa';
  $('#redoInfo').textContent = online
    ? 'Gửi chữ của hook này và yêu cầu tới ' +
      $('#engine').value +
      ' · ' +
      levelName($('#rewriteEffort').value) +
      '. Dùng hạn mức tài khoản. Không gửi tệp hoặc tạo media.'
    : 'Mẫu cục bộ hỗ trợ các nút gợi ý. Với yêu cầu tự do, chọn model trên bản chạy tại máy hoặc sửa hai cột trực tiếp.';
}
function targets() {
  const s = $('#scope').value;
  return [...draft.beats.keys()].filter((i) => !draft.locks[i] && (s === 'all' || i === +s));
}
async function generatePlan() {
  if ($('[data-act=generatePlan]').disabled) return;
  clearProposal();
  const mode = $('#rewriteKind')?.value || 'edit',
    source = mode === 'vi' ? 1 : 0;
  const id = ++requestId,
    scope = targets(),
    only = $('#only').value,
    brief =
      mode === 'edit'
        ? $('#brief').value.trim()
        : $('#rewriteKind').selectedOptions[0].textContent +
          '. Dịch sát từng câu của từng trường đã chọn, giữ nguyên chi tiết, tên riêng, thứ tự, hướng màn hình và đơn vị đo. Không sáng tác thêm.',
    engine = $('#engine').value;
  let next = structuredClone(draft),
    changed = [];
  if (!brief) {
    $('#redoInfo').textContent = 'Nhập yêu cầu hoặc chọn một gợi ý.';
    return;
  }
  const keys = only === 'all' ? Object.keys(beatLabels) : [only];
  if (mode !== 'edit' && scope.some((n) => keys.some((k) => !draft.beats[n][k][source].trim()))) {
    $('#redoInfo').textContent = 'Điền đủ câu gốc trước khi dịch.';
    return;
  }
  if (engine) {
    $('#redoInfo').innerHTML =
      esc(engine) +
      ' đang viết bản nháp song ngữ · ' +
      taskClock(Date.now()) +
      btn('Dừng', 'stopPlan', 'square', 'mini stopRun');
    refresh();
    redoRun = new AbortController();
    $('[data-act=generatePlan]').disabled = true;
    try {
      const payload = {
        engine,
        effort: $('#rewriteEffort').value,
        brief,
        scope,
        keys,
        context: {
          seconds: lengthOf(draft),
          cues: beatCues(draft),
          title: draft.title,
          anchor: draft.anchor,
          logline: draft.logline,
          opening: draft.opening,
          cast: draft.cast,
          place: draft.place,
          light: draft.light,
          beats: draft.beats,
          locks: draft.locks,
        },
      };
      let r = await rewriteHook(payload, 'Hook ' + num(state.h), redoRun.signal);
      let result = await r.json();
      if (id !== requestId || !dialog.open || !$('#proposal')) return;
      if (!r.ok || !result.beats) throw Error(result.error);
      for (const n of scope)
        for (const k of keys) {
          const pair = result.beats[n][k];
          if (!Array.isArray(pair) || pair.length !== 2 || pair.some((t) => typeof t !== 'string' || !t.trim()))
            throw Error();
          next.beats[n][k] = pair.map((t) => t.replace(/[\r\n]+/g, ' ').trim());
          if (mode !== 'edit') next.beats[n][k][source] = draft.beats[n][k][source];
        }
      readUsage();
    } catch (e) {
      if (id === requestId && $('#redoInfo')) $('#redoInfo').textContent = rewriteError(e.message);
      readUsage();
      return;
    } finally {
      if (id === requestId && $('[data-act=generatePlan]')) $('[data-act=generatePlan]').disabled = false;
    }
  } else {
    const tips = brief
      .toLocaleLowerCase('vi')
      .split(/\s*·\s*/)
      .map((txt) => presetEdits.find((p) => p[0].toLowerCase() === txt));
    if (tips.some((p) => !p || !keys.includes(p[1]))) {
      $('#redoInfo').textContent =
        'Gợi ý chưa khớp phạm vi hoặc có yêu cầu ngoài mẫu. Chọn Gemini để viết tự do, hoặc dùng gợi ý đúng trường đang chọn.';
      return;
    }
    for (const n of scope)
      for (const [, k, vi, en] of tips) {
        next.beats[n][k] = [en, vi];
        if (k === 'sound' || k === 'match')
          next.beats[n][k] = draft.beats[n][k].map((x, j) =>
            x.includes(next.beats[n][k][j]) ? x : x + ' ' + next.beats[n][k][j],
          );
      }
  }
  for (const n of scope) {
    const diff = keys.filter((k) => JSON.stringify(next.beats[n][k]) !== JSON.stringify(draft.beats[n][k]));
    if (diff.length) {
      for (const k of diff) if (next.unpaired) delete next.unpaired[n + '.' + k];
      changed.push(
        '<h3>Shot ' +
          (n + 1) +
          ' · ' +
          timing(n) +
          '</h3>' +
          diff
            .map(
              (k) =>
                '<p class="oldBeat"><small>Đang dùng · ' +
                beatLabels[k] +
                '</small><br>' +
                esc(draft.beats[n][k][1]) +
                '<br><span lang="en">' +
                esc(draft.beats[n][k][0]) +
                '</span></p>',
            )
            .join('') +
          pairs(next, n, 'proposal', diff),
      );
    }
  }
  if (!changed.length) {
    $('#redoInfo').textContent = 'Không có thay đổi. Hãy thử yêu cầu khác.';
    return;
  }
  next.instruction = brief;
  if (engine) {
    next.writer = engine;
    next.effort = $('#rewriteEffort').value;
  }
  next.rewriteBy = engine || 'Mẫu cục bộ';
  planned = compileScript(next);
  $('#proposal').innerHTML = changed.join('');
  $('#redoInfo').textContent = 'Chỉ hiển thị phần thay đổi. Anh có thể sửa cả hai cột trước khi lưu.';
  $('#applyRedo').disabled = false;
  sizeRoom();
  refresh();
}
function confirmTransfer() {
  compileScript(draft);
  if (issuesScript(draft).startsWith('Có trường')) {
    toast('Điền đủ cả hai cột trước khi chuyển.');
    return;
  }
  modal(
    'Chuẩn bị Super Prompt',
    '<div class="stack"><h3>' +
      esc(draft.title) +
      '</h3><p>' +
      esc(draft.logline[1]) +
      '</p>' +
      draft.beats
        .map(
          (b, i) =>
            '<div class="transferLine">' +
            tag(timing(i), draft.locks[i] ? 'lock' : 'clapperboard') +
            '<div><b>' +
            esc(b.title) +
            '</b><p>' +
            esc(b.camera[1]) +
            '</p></div></div>',
        )
        .join('') +
      '<div class="castPreview">' +
      [0, 1]
        .map((a) => {
          const refs = forHook(state.h, 'im' + a).photoRefs;
          return (
            '<div>' +
            refs.map(imageTag).join('') +
            '<b>' +
            esc(items()[a]) +
            '</b><small class="' +
            (refs.length ? 'green' : 'gold') +
            '">' +
            (refs.length ? refs.length + ' ảnh tham chiếu' : 'Cần chọn ảnh gốc') +
            '</small></div>'
          );
        })
        .join('') +
      '</div><small>Kiểm tra hai nhân vật, tạo sheet rồi chọn bối cảnh và khung đầu. Các ảnh đã tạo sẽ tự liên kết với video.</small>' +
      (Object.keys(draft.unpaired || {}).length && !syncPending(draft)
        ? '<small class="gold">' + esc(issuesScript(draft)) + '</small>'
        : '') +
      '<label class="row"><input id="autoWrite" type="checkbox">Viết lại prompt bằng AI trước khi tạo</label>' +
      '<small>Prompt và ref đã được chuẩn bị cục bộ. Bật để gửi thêm một lượt văn bản.</small><div class="bar">' +
      btn('Quay lại', 'close') +
      '<div class="row">' +
      btn('Mở video', 'transfer:4', 'video') +
      btn('Làm ảnh', 'transfer:3', 'images', 'primary') +
      '</div></div></div>',
  );
  hydrateTiles();
}
function transfer(to) {
  const autoWrite = $('#autoWrite')?.checked;
  dialog.close();
  whenSynced(() => {
    keep();
    state.a = 0;
    go(to);
    if (autoWrite && step === to) {
      editRequest();
      $('#request').value =
        to === 4
          ? 'Soạn prompt video hoàn chỉnh theo model. Giữ vị trí và ánh mắt trước chuyển động máy, nhịp, trục, thoại, điểm tiếp xúc và raccord giữa các cú máy.'
          : 'Soạn prompt character sheet chi tiết theo model, bám kịch bản và đúng nhận dạng, toàn thân, trang phục, chất liệu và tỉ lệ. Chỉ sử dụng các thẻ tham chiếu đã có.';
      $('#aiWrite').click();
    }
  });
}
function roomAction(a, s) {
  if (step !== 2) return false;
  switch (a) {
    case 'retrySync':
      for (const [id, j] of Object.entries(draft.unpaired || {})) {
        const [i, k] = id.split('.');
        syncScriptField(draft, +i, k, j);
      }
      break;
    case 'layout':
      roomMode = ['vi', 'pair', 'all'][+s];
      render(false);
      break;
    case 'beat':
      state.focusShot = +s;
      if (roomMode !== 'all') {
        render(false);
        break;
      }
      // Every shot is already on the page, so go to it instead of switching view.
      document.querySelectorAll('.filmStrip button').forEach((b, n) => b.classList.toggle('selected', n === +s));
      document.querySelectorAll('.shotArea')[+s].scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
      save();
      break;
    case 'setupStory':
      setupStory();
      break;
    case 'applyStory':
      if (syncPending(editCopy)) return true;
      editCopy.title = $('#storyName').value.trim() || draft.title;
      draft = compileScript(editCopy);
      dialog.close();
      render(false);
      break;
    case 'getStory':
      getStory();
      break;
    case 'redo':
      newProposal(+s);
      break;
    case 'alternateOpening':
      if (draft.locks[0]) return true;
      newProposal(0);
      $('#brief').value =
        'Tạo bản B cho shot 1 (' +
        timing(0) +
        '). Giữ bố cục khung đầu, nhân vật và mốc phim. ' +
        'Thay hành động hoặc phản ứng đầu tiên để xung đột đọc được khi tắt tiếng. ' +
        'Nối đúng tư thế và hướng nhìn vào shot 2, giữ nguyên shot 2–4.';
      break;
    case 'regen':
      newProposal();
      break;
    case 'tip': {
      const t = $('#brief');
      t.value = [t.value, s].filter(Boolean).join(' · ');
      clearProposal();
      break;
    }
    case 'stopPlan':
      clearProposal();
      $('#redoInfo').textContent = stoppedNote;
      $('[data-act=generatePlan]').innerHTML = ico('sparkles') + 'Viết tiếp';
      refresh();
      break;
    case 'generatePlan':
      generatePlan();
      break;
    case 'applyRedo':
      if (syncPending(planned)) return true;
      if (planned) {
        if (issuesScript(planned).startsWith('Có trường')) {
          $('#redoInfo').textContent = 'Điền đủ hai cột trước khi lưu.';
          return;
        }
        keep();
        planned.parent = draft.n;
        commit(planned);
        dialog.close();
        render();
        roomScroll();
        toast('Đã lưu kịch bản V' + draft.n);
      }
      break;
    case 'handoff':
      if (syncPending(draft)) {
        toast('Đang đồng bộ bản dịch. Chờ hoàn tất để dùng prompt mới.');
        break;
      }
      confirmTransfer();
      break;
    case 'transfer':
      transfer(+s);
      break;
    default:
      return false;
  }
  return true;
}
