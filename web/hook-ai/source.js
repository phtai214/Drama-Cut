'use strict';
let libraryInfo,
  filesOnDisk = [],
  films = [],
  subtitles = [],
  scanBusy = false,
  analyzing = false,
  sourceError = '',
  analysisFailure = '',
  analysisRun = null,
  sourcePath = '',
  scanN = 0,
  filmURL = '',
  result = null;
const skills = [
  ['drama-hook-director', 'Phân tích phim, nhân vật và các cảnh tạo hook'],
  ['ua-drama-ai-hook', 'Ý tưởng quảng cáo và điểm giữ chân'],
  ['super-prompt', 'Kịch bản, raccord và prompt theo model'],
  ['seedance-drama-prompt', 'Chỉ đạo chuyển động và cú máy Seedance'],
];
const videoFile = /\.(mp4|webm|mov|m4v|mkv|avi|ts|mpg|mpeg|mxf|mts|m2ts|flv|wmv|3gp)$/i;
const subtitleFile = /\.(vtt|srt|ass|ssa)$/i;
const fmtClock = (t) =>
  Number.isFinite(t)
    ? [Math.floor(t / 3600), Math.floor((t % 3600) / 60), Math.floor(t % 60)]
        .map((x) => String(x).padStart(2, '0'))
        .join(':')
    : '—';
const displayPath = (f) => f.webkitRelativePath?.split('/').slice(1).join('/') || f.name;
const family = (m) => (m.startsWith('GPT') ? 'GPT' : 'Gemini');
const inspected = () => films.filter((f) => f.seconds).length;
const openingStyles = [
  'Tự chọn theo phim',
  'Vào thẳng xung đột',
  'Đảo vai kẻ mạnh',
  'Lộ bí mật',
  'Lựa chọn sinh tử',
  'Hiểu lầm tình cảm',
  'Đếm ngược',
];
function openingControl(id, selected) {
  return (
    '<label class="field">Cách mở 0–3 giây<select id="' +
    id +
    '">' +
    opts(openingStyles, selected) +
    '</select></label>'
  );
}
const skillNames = (text) => [...new Set([...text.matchAll(/\$([a-zA-Z][\w-]*)/g)].map((x) => x[1]))];
function partialSkill(t) {
  return t.value.slice(0, t.selectionStart).match(/\$([\w-]*)$/);
}
let skillIndex = 0;
function updateSkillBox(show = true) {
  const t = $('#analysisNote');
  if (!t) return;
  const input = partialSkill(t),
    menu = $('#skillMenu');
  const choices = input && show ? skills.filter(([name]) => name.startsWith(input[1])) : [];
  skillIndex = 0;
  menu.innerHTML = choices
    .map(
      ([name, desc], i) =>
        '<button class="' +
        (!i ? 'hot' : '') +
        '" data-act="skill:' +
        name +
        '" type="button">' +
        ico('sparkles') +
        '<span><b>$' +
        name +
        '</b><small>' +
        desc +
        '</small></span></button>',
    )
    .join('');
  menu.hidden = !choices.length;
  t.setAttribute('aria-expanded', String(!!choices.length));
  const list = skillNames(t.value);
  $('#usedSkills').innerHTML =
    list
      .map((x) => {
        const known = skills.some((k) => k[0] === x),
          absent = known && catalog.skills && !catalog.skills.includes(x);
        return (
          '<span class="' +
          (known && !absent ? 'green' : 'gold') +
          '">$' +
          esc(x) +
          (absent ? ' · máy này chưa có, dùng hướng dẫn sẵn trong app' : '') +
          '</span>'
        );
      })
      .join('') || 'Gõ $ để chọn skill';
  if (choices.length) refresh();
}
function insertSkill(name) {
  const t = $('#analysisNote'),
    s = partialSkill(t);
  if (!s) return;
  const end = t.selectionStart + (t.value.slice(t.selectionStart).match(/^[\w-]*/)?.[0].length || 0);
  t.setRangeText('$' + name + ' ', t.selectionStart - s[0].length, end, 'end');
  t.focus();
  t.dispatchEvent(new Event('input', { bubbles: true }));
  updateSkillBox(false);
}
function bindSource() {
  const t = $('#analysisNote');
  if (!t) return;
  t.oninput = () => updateSkillBox();
  t.onclick = () => updateSkillBox();
  t.onblur = () =>
    setTimeout(() => {
      if (!$('#skillMenu')?.contains(document.activeElement)) updateSkillBox(false);
    }, 140);
  t.onkeydown = (e) => {
    const menu = $('#skillMenu');
    if (menu.hidden) return;
    let b = [...menu.querySelectorAll('button')];
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      skillIndex = (skillIndex + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length;
      b.forEach((x, i) => x.classList.toggle('hot', i === skillIndex));
      b[skillIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      b[skillIndex]?.click();
    } else if (e.key === 'Escape') updateSkillBox(false);
  };
  $('#skillMenu').onmousedown = (e) => e.preventDefault();
  $('#filmFolder').onchange = (e) => {
    if (e.target.files.length) scanFolder([...e.target.files]);
  };
  $('#scriptFile').onchange = (e) => importScript(e.target.files[0]);
  $('#subsFolder').onchange = async (e) => {
    const files = [...e.target.files].filter((f) => subtitleFile.test(f.name));
    if (!files.length) return toast('Thư mục không có phụ đề được hỗ trợ.');
    if (analyzing || scanBusy) return;
    const id = ++scanToken;
    scanBusy = true;
    render(false);
    const additions = files.map((file) => ({ file, name: displayPath(file), text: '' }));
    await readSubtitles(additions, id);
    if (id !== scanToken) return;
    scanBusy = false;
    if (additions.some((s) => s.text)) {
      subtitles = additions;
      filesOnDisk = [...filesOnDisk.filter((f) => !subtitleFile.test(f.name)), ...files];
      analysisFailure = sourceError = '';
    } else toast('Không đọc được phụ đề trong thư mục này.');
    if (step === 0) render(false);
    else flowHeader();
  };
  const quick = $('#quickScan');
  if (quick)
    quick.onchange = () => {
      state.quickScan = quick.checked;
      save();
    };
  const sampling = $('#sampleCount');
  if (sampling)
    sampling.onchange = () => {
      state.sampleCount = +sampling.value;
      scanFolder(filesOnDisk, libraryInfo);
    };
  updateSkillBox(false);
}
function sourceScreen() {
  const local = !!filesOnDisk.length;
  return (
    '<section class="front intake"><div class="intro"><h1>Nguồn phim</h1><p>Chọn thư mục video và phụ đề để bắt đầu phân tích.</p></div>' +
    recentFilms() +
    '<div class="intakeGrid">' +
    '<section class="filmBox"><div class="bar"><h2>Thư mục phim</h2>' +
    tag('Trên máy', 'hard-drive') +
    '<input hidden id="subsFolder" type="file" webkitdirectory multiple>' +
    '</div><input hidden id="filmFolder" type="file" webkitdirectory multiple>' +
    '<div id="scanPanel">' +
    sourcePanel() +
    '</div><div class="sourceActions">' +
    btn('Thư viện Studio', 'library', 'library') +
    '<input hidden type="file" id="scriptFile" accept=".json">' +
    btn('Mở kịch bản', 'openScript', 'file-up', 'ghost') +
    (state.film ? btn('Mở lại · ' + state.film.name, 'resume', 'arrow-right', 'ghost') : '') +
    '</div></section>' +
    '<section class="filmBox writeBox"><div class="bar"><h2>Thiết lập phân tích</h2></div><div class="analysisControls">' +
    writer('Model phân tích') +
    (draft.effort === 'low'
      ? ''
      : '<label class="quickIdeas"><input type="checkbox" id="quickScan" ' +
        (state.quickScan ? 'checked' : '') +
        '> Đọc nhanh từng tập · Low, tổng hợp ' +
        levelName(draft.effort) +
        '</label>') +
    '</div>' +
    '<div class="requestWrap"><div class="bar"><label for="analysisNote">Yêu cầu phân tích</label>' +
    btn('Skill', 'showSkills', 'plus', 'mini ghost') +
    '</div>' +
    '<div class="noteWrap"><textarea id="analysisNote" aria-controls="skillMenu" autocomplete="off" data-field="note" maxlength="3000" placeholder="Gõ $ để chọn skill hoặc viết yêu cầu…">' +
    esc(draft.note) +
    '</textarea><div id="usedSkills"></div></div><div id="skillMenu" hidden></div></div>' +
    '<div class="sendBlock">' +
    (analysisFailure
      ? '<div class="analysisFailure' +
        (analysisFailure === stoppedAnalysis ? ' paused' : '') +
        '" role="alert" tabindex="-1">' +
        ico(analysisFailure === stoppedAnalysis ? 'circle-pause' : 'circle-alert') +
        '<div><strong>' +
        esc(analysisFailure) +
        '</strong><p id="filmMessage">' +
        esc(sourceError) +
        '</p></div></div>'
      : '<small id="filmMessage" role="status">' +
        esc(
          sourceError ||
            (!local
              ? 'Chọn thư mục để bật phân tích.'
              : 'Duyệt dữ liệu rồi xác nhận gửi tới ' + family(draft.writer) + '.'),
        ) +
        '</small>') +
    (analysisFailure && partialReport?.rows.length
      ? btn('Tải ghi chú các tập đã xử lý', 'savePartial', 'download', 'mini')
      : '') +
    '<button class="primary" data-act="analyzeFilm" ' +
    (!films.length || scanBusy ? 'disabled' : '') +
    '>' +
    (analysisFailure
      ? ico(analysisFailure === stoppedAnalysis ? 'play' : 'rotate-ccw') +
        (analysisFailure === stoppedAnalysis ? 'Phân tích tiếp' : 'Thử phân tích lại')
      : ico('scan-line') + 'Phân tích phim') +
    ico('arrow-right') +
    '</button></div></section></div></section>'
  );
}
function sourcePanel() {
  if (!filesOnDisk.length)
    return (
      '<div class="pickZone"><div class="folderMark">' +
      ico('folder-open') +
      '</div><h3>Thêm phim từ máy</h3><p>Đọc cả thư mục con, video và phụ đề.</p>' +
      btn('Chọn thư mục phim', 'chooseFilm', 'folder-plus', 'chooseBtn') +
      '<small>MP4, MOV, MKV, WebM · SRT, VTT, ASS</small></div>'
    );
  const seconds = films.reduce((sum, f) => sum + (f.seconds || 0), 0);
  const coverage = sourceCoverage(filmPacket());
  const warnings = scanBusy ? [] : episodeWarnings(coverage.entries);
  return (
    '<div class="pickedFolder"><div class="bar"><div class="row">' +
    ico('folder-open') +
    '<b>' +
    esc(sourcePath) +
    '</b></div>' +
    btn('Đổi thư mục', 'chooseFilm', 'folder-open', 'mini') +
    '</div>' +
    '<div class="filmFacts"><b>' +
    films.length +
    ' video</b><b>' +
    subtitles.length +
    ' phụ đề</b><b>' +
    fmtClock(seconds) +
    '</b></div>' +
    warnings.map((warning) => '<small class="gold">' + esc(warning) + '</small>').join('') +
    (!scanBusy && films.length
      ? '<div class="bar subtitleSource"><small class="' +
        (!subtitles.length || coverage.missing.length || coverage.unmatched.length ? 'gold' : '') +
        '">' +
        (!subtitles.length
          ? 'Chỉ dùng ảnh mẫu, không có lời thoại từ phụ đề.'
          : coverage.entries.filter((c) => c.subs.length).length + ' / ' + films.length + ' video đã ghép phụ đề') +
        '</small>' +
        btn(subtitles.length ? 'Đổi phụ đề' : 'Thêm phụ đề', 'chooseSubs', 'captions', 'mini') +
        '</div>'
      : '') +
    '<div class="fileList sourceFiles" aria-label="Danh sách video">' +
    films
      .map(
        (f, i) =>
          '<button data-act="playFilm:' +
          i +
          '">' +
          (f.preview ? '<img src="' + f.preview + '" alt="">' : ico('film')) +
          '<span>' +
          esc(f.name) +
          '</span><small>' +
          (scanBusy ? '' : f.samples.length + ' ảnh' + (coverage.entries[i].subs.length ? ' · CC' : '') + ' · ') +
          fmtClock(f.seconds) +
          '</small></button>',
      )
      .join('') +
    '</div>' +
    '<div class="bar scanStatus"><small id="scanStatus" role="status">' +
    (scanBusy
      ? 'Đang đọc ' + scanN + ' / ' + films.length
      : !films.length
        ? 'Không tìm thấy video.'
        : 'Đọc được thời lượng ' + inspected() + ' / ' + films.length) +
    '</small>' +
    (!scanBusy && films.length ? btn('Tất cả tệp · ' + films.length, 'inspectFilm', 'list', 'mini ghost') : '') +
    '</div><progress value="' +
    scanN +
    '" max="' +
    (films.length || 1) +
    '"></progress>' +
    (!scanBusy && films.length
      ? '<label class="field">Ảnh mẫu mỗi video<select id="sampleCount"><option value="0">Tự động · 3–8 ảnh</option>' +
        [6, 8]
          .map(
            (n) =>
              '<option value="' +
              n +
              '"' +
              (state.sampleCount === n ? ' selected' : '') +
              '>' +
              n +
              ' ảnh · quét lại, có thể tăng số lượt AI</option>',
          )
          .join('') +
        '</select></label>'
      : '') +
    '</div>'
  );
}
function showManifest() {
  modal(
    'Tệp trong thư mục',
    '<div class="stack"><p>' +
      esc(sourcePath) +
      ' · ' +
      films.length +
      ' video · ' +
      subtitles.length +
      ' phụ đề</p><div class="fileList">' +
      films
        .map(
          (f, i) =>
            '<button data-act="playFilm:' +
            i +
            '">' +
            ico('play') +
            '<span>' +
            esc(f.name) +
            '</span><small>' +
            (!f.seconds ? 'Chưa đọc được' : fmtClock(f.seconds)) +
            '</small></button>',
        )
        .join('') +
      subtitles.map((f) => '<p>' + esc(f.name) + ' · ' + f.text.length + ' ký tự đã đọc</p>').join('') +
      '</div>' +
      btn('Quét lại', 'scanAgain', 'refresh-cw') +
      '</div>',
  );
}
function playLocal(i) {
  if (filmURL) URL.revokeObjectURL(filmURL);
  filmURL = films[i].file.url || URL.createObjectURL(films[i].file);
  modal(
    films[i].name,
    '<video style="width:100%;max-height:60vh" controls src="' +
      filmURL +
      '"></video><p>Nếu định dạng chưa được hỗ trợ, hãy dùng bản MP4 hoặc phụ đề đi kèm.</p>',
  );
}
dialog.addEventListener('close', () => {
  if (filmURL) {
    URL.revokeObjectURL(filmURL);
    filmURL = '';
  }
});
async function sampleMedia(f, frames) {
  let v = document.createElement('video'),
    url = f.file.url || URL.createObjectURL(f.file);
  v.preload = 'metadata';
  v.muted = true;
  v.playsInline = true;
  const wait = (event) =>
    new Promise((ok, fail) => {
      let t = setTimeout(fail, 6500);
      v['on' + event] = () => {
        clearTimeout(t);
        ok();
      };
      v.onerror = () => {
        clearTimeout(t);
        fail();
      };
    });
  try {
    const meta = wait('loadedmetadata');
    v.src = url;
    await meta;
    if (!Number.isFinite(v.duration) || !v.duration) return;
    f.seconds = v.duration;
    if (!frames) return;
    const c = document.createElement('canvas'),
      scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.max(1, Math.round(v.videoWidth * scale));
    c.height = Math.max(1, Math.round(v.videoHeight * scale));
    for (let n = 0; n < frames; n++) {
      let ready = wait('seeked');
      v.currentTime = (v.duration * (n + 0.5)) / frames;
      await ready;
      if (!v.videoWidth) break;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const jpeg = c.toDataURL('image/jpeg', 0.76);
      f.preview ??= jpeg;
      f.samples.push({ time: fmtClock(v.currentTime), at: v.currentTime, jpeg });
    }
  } catch {
    /* Keep readable frames from a partially decodable clip. */
  } finally {
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(url);
  }
}
async function scanFolder(files, library) {
  if (analyzing || state.jobs.some(busy)) {
    toast('Đang xử lý. Chờ hoàn tất trước khi đổi phim.');
    return;
  }
  if (state.film) {
    keep();
    state.groups ??= {};
    state.groups[state.film.id] = {
      h: state.h,
      count: state.count,
      group: state.group,
      priority: state.priority,
      jobs: state.jobs,
    };
    state.film = null;
    Object.assign(state, state.groups.demo || { h: 0, jobs: [], group: [], count: 0 });
  }
  dialog.close();
  libraryInfo = library;
  const id = ++scanToken;
  filesOnDisk = files
    .filter((f) => !/(^|\/)\./.test(f.webkitRelativePath || f.name))
    .sort((a, b) => displayPath(a).localeCompare(displayPath(b), 'vi', { numeric: true }));
  sourcePath = library?.name || filesOnDisk[0]?.webkitRelativePath?.split('/')[0] || 'Thư mục đã chọn';
  films = filesOnDisk
    .filter((f) => videoFile.test(f.name))
    .map((file) => ({ file, name: displayPath(file), url: file.url, samples: [] }));
  subtitles = filesOnDisk
    .filter((f) => subtitleFile.test(f.name))
    .map((file) => ({ file, name: displayPath(file), text: '' }));
  partialReport = null;
  result = null;
  scanN = 0;
  scanBusy = true;
  analysisFailure = '';
  sourceError = films.length ? '' : 'Chưa có video phù hợp. Chọn lại thư mục chứa phim.';
  if (step === 0) render(false);
  const queue = films.slice(),
    total = queue.length,
    per = [6, 8].includes(state.sampleCount) ? state.sampleCount : total <= 8 ? Math.min(8, Math.floor(24 / total)) : 3;

  await Promise.all([
    ...Array.from({ length: 3 }, async () => {
      while (queue.length && id === scanToken) {
        const f = queue.shift();
        await scanSamples(f, per);
        if (id !== scanToken) return;
        scanN++;
        showActivity('Đang đọc tệp · ' + scanN + ' / ' + total);
        if ($('#scanStatus')) {
          $('#scanStatus').textContent = 'Đang đọc ' + scanN + ' / ' + total;
          $('.scanStatus+progress').value = scanN;
        }
      }
    }),
    readSubtitles(subtitles, id),
  ]);
  if (id !== scanToken) return;
  scanBusy = false;
  if (step === 0) render(false);
  else flowHeader();
}
async function readSubtitles(list, id) {
  for (let f of list) {
    if (id !== scanToken) return;
    try {
      const t =
        f.file.text && typeof f.file.text === 'string' ? f.file.text : await f.file.slice(0, 2 * 1024 * 1024).text();
      f.text = t
        .replace(/\r/g, '')
        .replace(/^[ \t]*\d+\s*$/gm, '')
        .replace(/\n{2,}/g, '\n')
        .trim();
    } catch {
      f.text = '';
    }
  }
}
let scanToken = 0;
function showProjects() {
  modal(
    'Phim gần đây',
    '<div class="stack">' +
      state.projects
        .map(
          (v, i) =>
            '<div class="bar"><div class="grow"><b>' +
            esc(v.name) +
            '</b><p>' +
            esc(v.savedAt) +
            ' · ' +
            (v.pitches?.length || 0) +
            ' ý tưởng · ' +
            v.hooks.length +
            ' kịch bản</p></div>' +
            btn('Mở', 'pastFilm:' + i, 'arrow-right') +
            '</div>',
        )
        .join('') +
      '</div>',
  );
}
function filmPacket() {
  const subs = subtitles.filter((f) => f.text).map(({ name, text }) => ({ name, text }));
  return {
    writer: draft.writer,
    quickScan: !!state.quickScan && draft.effort !== 'low',
    effort: draft.effort,
    note: draft.note,
    openingStyle: draft.openingStyle || openingStyles[0],
    priority: state.priority,
    count: state.askCount || 2,
    clips: films.map((f) => ({ name: f.name, seconds: f.seconds || null })),
    subs,
    frames: films.flatMap((f) => f.samples.map((s) => ({ ...s, name: f.name }))),
  };
}
function episodeWarnings(entries) {
  const folders = new Map();
  for (const { name } of entries) {
    const folder = name.slice(0, name.lastIndexOf('/') + 1);
    const match = name.slice(folder.length).match(/^(?:ep(?:isode)?|tập|tap|e)?[ ._-]*0*(\d{1,5})(?=[._ -])/iu);
    if (!match) continue;
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push(+match[1]);
  }
  const warnings = [];
  for (const [folder, ids] of folders) {
    const sorted = [...new Set(ids)].sort((a, b) => a - b);
    const gaps = [];
    for (let i = 1; i < sorted.length; i++) {
      const first = sorted[i - 1] + 1,
        last = sorted[i] - 1;
      if (first <= last) gaps.push(first === last ? first : first + '–' + last);
    }
    const seen = new Set(),
      duplicates = new Set();
    for (const id of ids) {
      if (seen.has(id)) duplicates.add(id);
      seen.add(id);
    }
    if (gaps.length) warnings.push(folder + 'Thiếu số tập giữa các tệp · ' + gaps.join(', '));
    if (duplicates.size) warnings.push(folder + 'Trùng số tập · ' + [...duplicates].join(', '));
  }
  return warnings;
}
function bindSampleReview(coverage, parts) {
  const select = $('#reviewEpisode'),
    grid = $('.contact');
  const groups = new Map();
  parts.forEach((part, index) => {
    for (const { name } of part.clips) {
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(index + 1);
    }
  });
  select.onchange = () => {
    const entry = coverage.entries[+select.value];
    const frames = entry ? entry.frames : coverage.entries.flatMap((c) => c.frames);
    $('#sampleInfo').textContent = entry
      ? entry.name +
        ' · Nhóm ' +
        groups.get(entry.name).join(', ') +
        ' · ' +
        frames.length +
        ' ảnh · ' +
        (entry.subs.map((s) => s.name).join(', ') || 'Không có phụ đề')
      : frames.length
        ? frames.length + ' ảnh · Cuộn để xem tất cả. Lọc ảnh không thay đổi dữ liệu gửi.'
        : 'Chỉ có phụ đề. Chọn tập để kiểm tra tệp đã ghép.';
    grid.innerHTML = frames
      .map(
        (s) =>
          '<figure><img loading="lazy" decoding="async" src="' +
          s.jpeg +
          '" alt=""><figcaption><span title="' +
          esc(s.name) +
          '">' +
          esc(s.name) +
          '</span><time>' +
          esc(s.time) +
          '</time></figcaption></figure>',
      )
      .join('');
    grid.scrollTop = 0;
  };
  select.onchange();
}
function reviewAnalysis() {
  if (!films.length || analyzing || scanBusy) return;
  const data = filmPacket(),
    names = skillNames(draft.note),
    missing = names.find((x) => !skills.some((s) => s[0] === x));
  const fail = (msg) => {
    $('#filmMessage').textContent = msg;
    $('#filmMessage').classList.add('gold');
  };
  if (!hosted) return fail('Mở DramaCut Studio để gửi yêu cầu.');
  if (missing) return fail('Không tìm thấy $' + missing + '. Gõ $ để chọn lại.');
  if (!data.frames.length && !data.subs.length)
    return fail('Chưa đọc được hình hoặc phụ đề. Hãy thêm SRT hoặc video MP4 có thể phát.');
  const missingFrames = films.filter((f) => !f.samples.length).map((f) => f.name);
  const coverage = sourceCoverage(data);
  if (coverage.missing.length)
    return fail(
      'Thiếu cả hình và phụ đề ở ' +
        coverage.missing.length +
        ' video (' +
        coverage.missing.slice(0, 3).join(', ') +
        '). Quét lại hoặc thêm phụ đề trước khi phân tích.',
    );
  if (coverage.unmatched.length)
    return fail(
      'Chưa ghép được ' +
        coverage.unmatched.length +
        ' phụ đề (' +
        coverage.unmatched.slice(0, 3).join(', ') +
        '). Chọn thư mục phụ đề đúng tên tập.',
    );
  const parts = analysisParts(data);
  const warnings = episodeWarnings(coverage.entries);
  const amount = data.subs.reduce((a, s) => a + s.text.length, 0);
  modal(
    'Duyệt trước khi phân tích',
    '<div class="stack consent"><div class="awaitConsent">' +
      ico('clock-3') +
      'Chờ xác nhận · Chưa gửi dữ liệu cho AI</div><h3>' +
      esc(sourcePath) +
      '</h3><div class="bar">' +
      tag(data.clips.length + ' video', 'film') +
      tag(data.frames.length + ' ảnh mẫu', 'images') +
      tag(data.subs.length + ' phụ đề', 'captions') +
      '</div>' +
      coverageList(coverage) +
      warnings.map((warning) => '<p class="gold">' + esc(warning) + '</p>').join('') +
      (!data.subs.length
        ? '<p class="gold">Chỉ phân tích ảnh mẫu. Để đối chiếu lời thoại, quay lại và chọn Thêm phụ đề.</p>'
        : '') +
      (missingFrames.length
        ? '<details class="gold"><summary>' +
          missingFrames.length +
          ' video không đọc được hình</summary><pre>' +
          esc(missingFrames.join('\n')) +
          '</pre>Chỉ có thể dựa vào phụ đề cho các tập này.</details>'
        : '') +
      '<label class="field">Xem theo tập<select id="reviewEpisode"><option value="-1">Tất cả · ' +
      data.clips.length +
      ' video</option>' +
      data.clips.map((c, i) => '<option value="' + i + '">' + esc(c.name) + '</option>').join('') +
      '</select></label><small id="sampleInfo" role="status"></small><div class="contact"></div>' +
      '<div class="cacheChoice"><strong id="cacheEstimate" role="status">Đang đối chiếu dữ liệu đã lưu…</strong>' +
      '<label><input type="checkbox" id="freshAnalysis">Phân tích lại từ đầu</label></div>' +
      '<details class="reviewPrivacy"><summary>Dữ liệu gửi tới ' +
      esc(draft.writer) +
      ' · Không gửi video hay âm thanh</summary><p>Nếu cần phân tích, gửi tên tệp, thời lượng, ảnh mẫu, ' +
      money(amount) +
      ' ký tự phụ đề và yêu cầu tới ' +
      esc(draft.writer) +
      ' · ' +
      (data.quickScan ? 'Low từng tập, tổng hợp ' + levelName(draft.effort) : levelName(draft.effort)) +
      ' qua ' +
      (family(draft.writer) === 'GPT' ? 'Codex' : 'Antigravity') +
      '. Không gửi tệp phim hoặc âm thanh. Kết quả chỉ dựa trên dữ liệu đọc được.</p>' +
      '<small>Mỗi nhóm gửi tối đa 24 ảnh. Mỗi tệp phụ đề đọc tối đa 2 MB.</small><details><summary>Xem yêu cầu và phần phụ đề được chọn</summary><pre>' +
      esc(data.note + '\n\n' + data.subs.map((x) => x.name + '\n' + x.text).join('\n\n')) +
      '</pre></details>' +
      '<small>Đính kèm hướng dẫn SKILL.md · ' +
      (names.map((x) => '$' + esc(x)).join(', ') || 'Không chọn skill') +
      '</small>' +
      '<small>Chỉ lượt phân tích mới sử dụng hạn mức ' +
      family(draft.writer) +
      '. Kết quả và các phiên bản được lưu trong trình duyệt.</small></details><div class="bar consentActions">' +
      btn('Quay lại', 'close') +
      btn('Gửi ' + family(draft.writer) + ' phân tích', 'runFilm', 'send', 'primary') +
      '</div></div>',
  );
  bindSampleReview(coverage, parts);
  const estimate = $('#cacheEstimate'),
    force = $('#freshAnalysis'),
    send = $('[data-act=runFilm]');
  send.disabled = true;
  send.plan = analysisPlan(data);
  send.plan
    .then((plan) => {
      if (!estimate.isConnected) return;
      send.disabled = false;
      force.onchange = () => {
        if (!force.checked && plan.previous) {
          estimate.textContent = 'Đã lưu đủ ' + data.clips.length + ' tập · Giữ các chỉnh sửa · 0 lượt AI';
          send.textContent = 'Tiếp tục dự án';
          return;
        }
        const hits = force.checked ? 0 : [...plan.lookup.values()].filter((x) => x.hit).length;
        const requests = force.checked ? parts.length + 1 : plan.parts.length + (plan.summary ? 0 : 1);
        estimate.textContent = 'Dùng lại ' + hits + ' / ' + data.clips.length + ' video · ' + requests + ' lượt AI';
        send.textContent = requests ? 'Phân tích · ' + requests + ' lượt' : 'Mở phân tích đã lưu';
      };
      force.onchange();
    })
    .catch(() => {
      estimate.textContent = 'Không đọc được bộ nhớ đệm.';
    });
}
// Only a completed request advances the group counter. A single request has no measurable percentage.
function showAnalysis(packet, groups) {
  const started = Date.now();
  flowHeader();
  $('main').innerHTML = `
    <section class="analysisRun" aria-labelledby="analysisTitle">
      <div class="analysisTop">
        <h1 id="analysisTitle" tabindex="-1">Đang phân tích phim</h1>
        <span class="analysisClock">${ico('timer')}<time role="timer" aria-label="Thời gian đã chạy">00:00</time></span>
      </div>
      <div class="filmBox analysisCard">
        <div class="analysisSource">
          ${ico('folder-open')}
          <div><h2>${esc(sourcePath)}</h2>
          <p>${packet.clips.length} video · ${packet.frames.length} ảnh mẫu · ${packet.subs.length} phụ đề</p></div>
        </div>
        <div class="analysisModel">${wIcon(packet.writer)}${esc(packet.writer)} ${effortBadge(packet.effort)}${btn('Dừng phân tích', 'stopAnalysis', 'square', 'mini stopRun', 'Dừng lại và giữ các tập đã đọc xong')}</div>
        <div class="analysisStage" role="status" aria-atomic="true">
          <div><span class="analysisSpinner" aria-hidden="true"></span><strong></strong></div>
          <p></p>
        </div>
        <div class="analysisMeter" aria-busy="true">
          <progress aria-label="Tiến độ phân tích"></progress>
        </div>
        <small>${ico('info')}Giữ tab này mở. Khi xong, ứng dụng sẽ hiện kết quả để anh chọn ý tưởng.</small>
      </div>
    </section>`;
  const title = $('#analysisTitle'),
    stage = $('.analysisStage'),
    bar = $('.analysisMeter progress');
  const clock = $('.analysisClock time');
  refresh();
  title.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  const interval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - started) / 1000);
    clock.textContent = elapsed < 3600 ? fmtClock(elapsed).slice(3) : fmtClock(elapsed);
  }, 1000);
  return {
    currentStage: '',
    stage(name, detail, completed, total = groups) {
      this.currentStage = name;
      stage.querySelector('strong').textContent = name;
      stage.querySelector('p').textContent = detail;
      if (completed != null) {
        bar.max = total;
        bar.value = completed;
        bar.setAttribute('aria-label', 'Số nhóm đã phân tích');
      } else {
        bar.removeAttribute('value');
        bar.setAttribute('aria-label', name);
      }
      showActivity(name);
    },
    stop() {
      clearInterval(interval);
    },
  };
}
function analysisError(code) {
  switch (code) {
    case 'stopped':
      return stoppedNote;
    case 'timeout':
      return 'Hết thời gian chờ AI. Bấm thử lại để tiếp tục từ lượt bị ngắt.';
    case 'auth':
      return 'Phiên AI đã hết hạn. Đăng nhập lại rồi thử tiếp.';
    case 'quota':
      return 'AI đã chạm hạn mức. Chờ hạn mức được làm mới rồi thử tiếp.';
    case 'cli':
      return 'Studio chưa tìm thấy ứng dụng AI trên máy. Kiểm tra cài đặt Codex hoặc Antigravity.';
    case 'skill':
      return 'Không đọc được hướng dẫn đã chọn. Kiểm tra lại skill trong yêu cầu.';
    case 'format':
      return 'AI trả về thiếu nội dung hoặc sai cấu trúc. Thử lại để viết tiếp phần còn thiếu.';
    case 'duplicate':
      return 'AI lặp tiêu đề hook. Đổi cách mở hoặc yêu cầu rồi thử lại.';
    case 'anchor':
      return 'Hook không dẫn đúng tập đã chọn. Hãy thử lại hoặc chọn cảnh khác.';
    case 'provider':
      return 'Ứng dụng AI dừng trước khi trả kết quả. Kiểm tra kết nối và thử lại.';
    case 'input':
      return 'Dữ liệu đầu vào chưa hợp lệ. Kiểm tra tệp và cài đặt phân tích.';
    case 'busy':
      return 'Máy chủ đang phân tích một yêu cầu khác. Đợi yêu cầu đó hoàn tất rồi thử lại.';
    case 'size':
      return 'Dữ liệu gửi quá lớn. Hãy chia phim thành các thư mục nhỏ hơn.';
    case 'expired':
      return 'Máy chủ không còn lưu lượt này. Thử lại để tiếp tục từ ghi chú đã lưu.';
    case 'network':
      return 'Mất kết nối với Studio. Kiểm tra máy chủ trước khi thử lại.';
    case 'storage':
      return 'Đã nhận kết quả nhưng chưa lưu được ảnh xem trước. Kiểm tra dung lượng trình duyệt.';
    default:
      return 'Chưa nhận được kết quả hợp lệ. Kiểm tra kết nối và hạn mức AI, hoặc đổi model rồi thử lại.';
  }
}
const stoppedAnalysis = 'Đã dừng phân tích';
function stopAnalysis() {
  const b = $('[data-act=stopAnalysis]');
  if (!analysisRun || analysisRun.stopped) return;
  analysisRun.stopped = true;
  b.disabled = true;
  b.lastChild.textContent = 'Đang dừng…';
}
async function runAnalysis() {
  if (analyzing || step !== 0 || !dialog.open || !dialog.querySelector('[data-act=runFilm]')) return;
  const force = $('#freshAnalysis').checked;
  const packet = filmPacket(),
    pendingPlan = $('[data-act=runFilm]').plan,
    parts = analysisParts(packet);
  result = null;
  dialog.close();
  keep();
  analyzing = true;
  partialReport = null;
  analysisFailure = sourceError = '';
  const run = (analysisRun = {});
  const view = showAnalysis(packet, parts.length);
  let resumed = false;
  try {
    view.stage('Đang đối chiếu dữ liệu đã lưu', 'Kiểm tra từng tập và phụ đề.');
    const plan = force ? await analysisPlan(packet, true) : await pendingPlan;
    const previous = !force && plan.previous;
    if (previous) {
      previous.signature = plan.signature;
      previous.reused = plan.lookup.size;
      previous.samples = films.filter((f) => f.sampleKey).map((f) => ({ name: f.name, key: f.sampleKey }));
      resumed = true;
      result = previous;
      return;
    }
    if (run.stopped) throw Error('stopped');
    const data = await analyzeAll(packet, view, plan, run);
    view.stage('Đang lưu kết quả', 'Chuẩn bị đối chiếu các tập.');
    const project = {
      ...data,
      signature: plan.signature,
      id: crypto.randomUUID(),
      savedAt: new Date().toLocaleString('vi-VN'),
      name: sourcePath,
      libraryId: libraryInfo?.id,
      writer: packet.writer,
      effort: packet.effort,
      quickScan: packet.quickScan,
      priority: packet.priority,
      openingStyle: packet.openingStyle,
      coverage: sourceCoverage(packet).label,
      note: packet.note,
    };
    state.projects ??= [];
    state.projects.unshift(project);
    result = project;
    partialReport = null;
  } catch (error) {
    const kept = partialReport?.rows.length;
    analysisFailure = run.stopped ? stoppedAnalysis : 'Không thể ' + view.currentStage.replace(/^Đang /, '');
    sourceError = run.stopped
      ? (kept ? 'Đã giữ ' + kept + ' phần đọc xong. ' : '') +
        'Chỉnh model hoặc yêu cầu nếu cần, rồi bấm Phân tích tiếp.'
      : analysisError(error.message) + (kept ? ' Đã xử lý ' + kept + ' phần. Thử lại để dùng các tập đã lưu.' : '');
  } finally {
    view.stop();
    analyzing = false;
    if (result) {
      activateResult();
      toast(
        result.cacheIssue
          ? 'Bộ nhớ không đủ. Hãy tải phân tích.'
          : (resumed ? 'Đã mở lại dự án · ' : 'Đã phân tích xong · ') + 'Dùng lại ' + result.reused + ' tập',
      );
    } else {
      render(false);
      const alert = $('.analysisFailure');
      alert.focus({ preventScroll: true });
      alert.scrollIntoView({ block: 'center' });
    }
    readUsage();
  }
}
function switchFilm(film) {
  if (analyzing || scanBusy) {
    toast('Đợi hoàn tất xử lý nguồn.');
    return;
  }
  if (state.jobs.some(busy)) {
    toast('Chờ hàng đợi hoàn thành trước khi chuyển phim.');
    return;
  }
  if (step !== 5) keep();
  if (film !== state.film) {
    state.groups ??= {};
    state.groups[state.film?.id || 'demo'] = {
      h: state.h,
      count: state.count,
      group: state.group,
      priority: state.priority,
      jobs: state.jobs,
    };
    state.film = film;
    const count = film?.hooks.length ?? 4;
    Object.assign(
      state,
      state.groups[film?.id || 'demo'] || {
        h: 0,
        priority: film?.priority || 'all',
        count,
        group: Array.from({ length: count }, (_, i) => i),
        jobs: [],
      },
    );
    state.a = 0;
    state.focusShot = 0;
  }
  if (!film) {
    filesOnDisk = [];
    films = [];
    subtitles = [];
    sourcePath = '';
    analysisFailure = sourceError = '';
    result = null;
  }
  step = film?.resume?.step || 1;
  if (film) {
    const { h = state.h, a = 0, shot = 0 } = film.resume || {};
    state.h = film.hooks[h] ? h : 0;
    state.a = a;
    state.focusShot = shot;
    if (state.projects?.includes(film)) state.projects = [film, ...state.projects.filter((p) => p !== film)];
  }
  history.replaceState(null, '', '#' + route[step]);
  render();
  scrollTo(0, 0);
}
function activateResult() {
  if (result) switchFilm(result);
}
async function importScript(file) {
  if (!file || analyzing || scanBusy || state.jobs.some(busy)) return;
  try {
    if (file.size > 4 * 1024 * 1024) throw Error();
    const res = await fetch('/api/hook-ai/script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hook-Lab': 'studio' },
      body: file,
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (step !== 0 || analyzing || scanBusy || state.jobs.some(busy)) return;
    const project = {
      ...data,
      id: crypto.randomUUID(),
      imported: true,
      writer: draft.writer,
      effort: draft.effort,
      savedAt: new Date().toLocaleString('vi-VN'),
    };
    if (films.length && data.rows.length && data.rows.every((r) => films.some((f) => f.name === r.name))) {
      project.samples = films.filter((f) => f.sampleKey).map((f) => ({ name: f.name, key: f.sampleKey }));
      await rememberPosters(project);
    } else {
      filesOnDisk = [];
      films = [];
      subtitles = [];
      libraryInfo = null;
      sourcePath = '';
    }
    analysisFailure = sourceError = '';
    state.projects ??= [];
    state.projects.unshift(project);
    result = project;
    activateResult();
  } catch {
    toast('Chọn tệp kịch bản JSON hợp lệ của Hook AI, tối đa 4 MB.');
  }
}
function exportScript() {
  const { name, coverage, rows = [], hooks } = state.film;
  const data = {
    name,
    coverage,
    rows,
    hooks: hooks.map((h, i) => ({ ...h, ...forHook(i, 'script') })),
    story: draft.story,
    evidence: draft.evidence,
    limits: draft.limits,
  };
  saveScriptFile(data);
}
function saveScriptFile(data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = 'Hook-AI.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportReport(notes) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob(
      [
        notes ||
          draft.story + '\n\n' + draft.evidence + '\n\n' + draft.limits + '\n\n' + reportText(state.film.rows || []),
      ],
      { type: 'text/plain' },
    ),
  );
  a.download = 'Phan-tich-phim.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function lengthButton(board) {
  const { seconds, beats } = board
    ? beatTarget(state.film)
    : { seconds: lengthOf(draft), beats: draft.beats?.length || 4 };
  return btn(
    (board ? 'Kịch bản mới · ' : 'Thời lượng · ') + seconds + 's · ' + beats + ' beat',
    board ? 'targetLength' : 'length',
    'timer',
    'lengthBtn',
    board ? 'Số giây và số beat cho kịch bản viết từ ý tưởng' : 'Đổi số giây, thêm hoặc bớt beat',
  );
}
// Only an unambiguous basename or episode number can own a subtitle.
function pairSources(packet) {
  const stem = (n) =>
    n
      .split('/')
      .pop()
      .replace(/\.[^.]+$/, '')
      .toLowerCase();
  const episode = (n) => stem(n).match(/^(?:ep(?:isode)?|tập|tap|e)?[ ._-]*0*(\d+)(?=$|[._ -])/u)?.[1];
  const entries = packet.clips.map((c) => ({ ...c, subs: [], frames: packet.frames.filter((f) => f.name === c.name) }));
  const unmatched = [];
  for (const sub of packet.subs) {
    const id = episode(sub.name);
    let matches = entries.filter((c) => stem(c.name) === stem(sub.name));
    if (!matches.length)
      matches = entries.filter((c) => ['.', '_', '-', ' '].some((d) => stem(sub.name).startsWith(stem(c.name) + d)));
    if (!matches.length && id) matches = entries.filter((c) => episode(c.name) === id);
    if (matches.length > 1)
      matches = matches.filter(
        (c) => c.name.split('/').slice(0, -1).join('/') === sub.name.split('/').slice(0, -1).join('/'),
      );
    if (matches.length === 1) matches[0].subs.push(sub);
    else unmatched.push(sub.name);
  }
  return { entries, unmatched };
}
function analysisParts(packet, entries = pairSources(packet).entries) {
  const chunks = [];
  let part, size;
  function flush() {
    if (part?.clips.length) chunks.push(part);
    part = { frames: [], subs: [], clips: [] };
    size = 0;
  }
  flush();
  for (const { frames, subs, ...clip } of entries) {
    if (!frames.length && !subs.length) continue;
    const pieces = subs.flatMap(({ name, text }) => {
      const parts = [];
      for (let i = 0; i < text.length; i += 16000) parts.push({ name, text: text.slice(i, i + 16000) });
      return parts;
    });
    if (
      part.frames.length + frames.length > 24 ||
      part.clips.length >= 8 ||
      size + pieces.reduce((s, p) => s + p.text.length, 0) > 24000
    )
      flush();
    let row = { ...clip, subtitles: [] };
    part.clips.push(row);
    part.frames.push(...frames);
    for (const piece of pieces) {
      if (size + piece.text.length > 24000) {
        flush();
        row = { ...clip, subtitles: [] };
        part.clips.push(row);
      }
      if (!row.subtitles.includes(piece.name)) row.subtitles.push(piece.name);
      part.subs.push(piece);
      size += piece.text.length;
    }
  }
  flush();
  return chunks;
}
function sourceCoverage(packet) {
  const { entries, unmatched } = pairSources(packet);
  const missing = entries.filter((c) => !c.frames.length && !c.subs.length);
  return {
    entries,
    unmatched,
    missing,
    label:
      entries.length -
      missing.length +
      ' / ' +
      entries.length +
      ' video có dữ liệu · ' +
      packet.frames.length +
      ' ảnh mẫu · ' +
      entries.filter((c) => c.subs.length).length +
      ' video có phụ đề',
  };
}
function coverageList(coverage) {
  return (
    '<details class="coverageList"><summary>' +
    // The counts already sit above; repeat them only when an episode is missing data.
    esc(coverage.missing.length ? coverage.label : 'Xem dữ liệu từng tập') +
    '</summary><div>' +
    coverage.entries
      .map(
        (c) =>
          '<p><b>' +
          esc(c.name) +
          '</b> · ' +
          c.frames.length +
          ' ảnh · ' +
          (c.subs.map((s) => esc(s.name)).join(', ') || 'Không có phụ đề') +
          '</p>',
      )
      .join('') +
    '</div></details>'
  );
}
function reportText(rows) {
  return rows
    .map((r) =>
      [
        r.name + ' · ' + r.frames + ' ảnh · ' + (r.subtitles.join(', ') || 'Không có phụ đề'),
        r.story,
        r.evidence,
        r.limits,
      ].join('\n'),
    )
    .join('\n\n');
}
function hasSummary(x) {
  return [x?.story, x?.evidence, x?.limits].every((s) => typeof s === 'string' && s.trim());
}
function validIdea(data, existing, focus, rows, beats = 4) {
  const hook = data?.hooks?.[0];
  if (
    !hasSummary(data) ||
    data.hooks?.length !== 1 ||
    hook?.beats?.length !== beats ||
    !hook.title?.trim() ||
    !hook.anchor?.trim() ||
    !hook.logline?.[1]?.trim()
  )
    return false;
  const normalize = (title) =>
    title
      .normalize('NFC')
      .toLowerCase()
      .replace(/[\s\p{P}]+/gu, '');
  if (existing.some((h) => normalize(h.title) === normalize(hook.title))) throw Error('duplicate');
  if (focus && anchorSource(hook.anchor, rows)?.item.name !== focus) throw Error('anchor');
  return true;
}
// Reserve space for each episode even when a long series requires a second summarization pass.
function episodeDigest(rows, budget) {
  const byName = new Map();
  for (const row of rows) {
    if (!byName.has(row.name)) byName.set(row.name, []);
    byName.get(row.name).push(row);
  }
  if (!byName.size) return '';
  const per = Math.floor(budget / byName.size);
  return Array.from(byName, ([name, group]) => {
    const line = Math.floor((per - name.length - 4) / group.length);
    if (line < 12) return name.slice(0, Math.max(0, per - 1));
    return (
      name +
      ' · ' +
      group
        .map((r) => {
          const width = Math.max(0, line - 6);
          const limit = Math.floor(width * 0.14),
            story = Math.floor(width * 0.42);
          return [r.story.slice(0, story), r.evidence.slice(0, width - story - limit), r.limits.slice(0, limit)].join(
            ' /',
          );
        })
        .join(' ')
    );
  }).join('\n');
}
function priorIdeas(hooks) {
  const width = Math.min(380, Math.floor(3600 / Math.max(1, hooks.length)));
  return hooks.map((h) => [h.title, h.logline[1], h.opening[1]].join(' · ').slice(0, width)).join('\n');
}
// Prefer the first cited file, even if an earlier episode is also mentioned later in the text.
function anchorSource(anchor, list) {
  let best,
    offset = Infinity;
  for (const item of list) {
    const index = anchor.indexOf(item.name);
    if (index < 0 || index >= offset) continue;
    if (index && /[\p{L}\p{N}_/]/u.test(anchor[index - 1])) continue;
    if (/[\p{L}\p{N}_]/u.test(anchor[index + item.name.length] || '')) continue;
    const after = anchor.slice(index + item.name.length);
    const match = after.match(/^[\s·@:,()–—-]*(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?!\d)/);
    const time = match ? Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
    best = { item, time };
    offset = index;
  }
  return best;
}
async function rememberPosters(project) {
  for (const h of project.hooks) {
    const source = anchorSource(h.anchor, films);
    if (!source?.item.preview) continue;
    const { item, time } = source;
    let preview = item.preview;
    if (time != null && item.samples.length) {
      const distance = (s) => Math.abs(s.time.split(':').reduce((n, part) => 60 * n + Number(part), 0) - time);
      preview = item.samples.reduce((a, b) => (distance(a) <= distance(b) ? a : b)).jpeg;
    }
    const file = crypto.randomUUID();
    await imgDB(file, preview);
    h.poster = file;
  }
}
function ideaContext(story, rows, focus, existing, quick = false) {
  const source = focus ? rows.filter((r) => r.name === focus) : rows;
  const notes = [
    { name: 'Mạch truyện', text: [story.story, story.evidence, story.limits].map((t) => t.slice(0, 1800)).join('\n') },
    { name: 'Ý tưởng đã dùng, tránh lặp', text: priorIdeas(existing) },
  ];
  if (source.length) {
    const budget = (quick && !focus ? 15500 : 23500) - notes.reduce((n, r) => n + r.text.length, 0);
    const full = reportText(source);
    notes.push({
      name: focus || 'Đối chiếu từng tập',
      text: full.length <= budget ? full : episodeDigest(source, budget),
    });
  }
  return notes;
}
