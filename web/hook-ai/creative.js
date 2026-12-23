'use strict';
const episodesOf = (film) => [...new Set((film.rows || []).map((r) => r.name))];
const shortText = (s, n = 130) => (s.length > n ? s.slice(0, n).trim() + '…' : s);
function sourceLines(text) {
  return text
    .split(/\n/.test(text.trim()) ? /\n+/ : /(?<=[.!?])\s+(?=[A-ZÀ-Ỹ])/u)
    .map((s) => s.trim().replace(/^[-•]\s*/, ''))
    .filter(Boolean);
}
function highlightSource(text) {
  return esc(text)
    .replaceAll('`', '')
    .replace(/\b(?:EP\d+(?:\.mp4)?|(?:\d\d:)?\d{1,2}:\d\d)\b/gi, '<mark>$&</mark>');
}
function filmStory() {
  const film = state.film,
    names = episodesOf(film);
  return (
    '<section class="front creativeDesk"><div class="bar deskHeading"><div><h1>Phân tích phim</h1><small>' +
    esc(film.coverage) +
    ' · ' +
    esc(film.writer) +
    (film.reused ? ' · Dùng lại ' + film.reused + ' tập' : '') +
    '</small></div><div class="row">' +
    btn('Mở tất cả', 'foldAll', 'unfold-vertical', 'ghost') +
    btn('Tải phân tích', 'report', 'download', 'ghost') +
    (film.hooks.length ? btn('Lưu kịch bản', 'saveScript', 'file-down', 'ghost') : '') +
    btn('Ý tưởng hook', 'go:2', 'arrow-right', 'primary') +
    '</div></div>' +
    (film.cacheIssue ? '<p class="gold">Một số dữ liệu chưa lưu được. Kiểm tra dung lượng trình duyệt.</p>' : '') +
    '<div class="readingGrid"><div class="readCard storyCard">' +
    summaryBlock('story', 'Mạch truyện', 'book-open') +
    summaryBlock('evidence', 'Cảnh đáng chú ý', 'clapperboard') +
    summaryBlock('limits', 'Cần xác minh', 'circle-alert') +
    '</div>' +
    episodesBlock(names) +
    '</div></section>'
  );
}
async function fillStrip(el, film, name) {
  const frames = await samplesFor(film, name);
  if (!el.isConnected) return;
  el.innerHTML = frames
    .map(
      (s, i) =>
        '<button data-act="stillView:' +
        i +
        '"><img src="' +
        esc(s.jpeg) +
        '" alt="' +
        esc(name) +
        '"><span>' +
        esc(s.time) +
        '</span></button>',
    )
    .join('');
}
const pitchFields = {
  title: 'Tên ý tưởng',
  cast: 'Nhân vật',
  opening: 'Mở đầu · 0–3 giây',
  turn: 'Cú lật',
  cut: 'Cắt về phim',
};
const ideaWriter = () => state.film.ideaWriter || { writer: state.prefs[1], effort: state.efforts[1] };
function pitchEditor(p) {
  if (!p)
    return (
      '<div class="noPitch">' +
      ico('clapperboard') +
      '<h2>Chọn cảnh, thử cách mở</h2><p>Tạo vài ý tưởng ngắn rồi chọn một bản để viết kịch bản.</p>' +
      btn(ideaRuns.has(state.film) ? 'Đang viết · Xem' : 'Tạo ý tưởng', 'newIdeas', 'sparkles', 'primary') +
      '</div>'
    );
  const names = episodesOf(state.film);
  return (
    '<div class="pitchEdit"><div class="bar"><h2>Chỉnh ý tưởng ' +
    num(state.film.pitchIndex || 0) +
    '</h2>' +
    '<div class="row">' +
    btn('Nhân bản', 'copyPitch', 'copy', 'mini ghost') +
    btn('Xóa', 'deletePitch', 'trash-2', 'mini removeBranch', 'Xóa ý tưởng') +
    '</div></div>' +
    '<div class="pitchSource"><label class="field">Tập nguồn<select data-pitch="source">' +
    opts(names.length ? names : [p.source], p.source) +
    '</select></label>' +
    '<label class="field">Mốc<input maxlength="20" data-pitch="time" value="' +
    esc(p.time) +
    '"></label></div>' +
    '<div class="sampleStrip"></div>' +
    '<details class="sourceNote"><summary>Đối chiếu với phim · ' +
    esc(p.source) +
    '</summary>' +
    (state.film.rows || [])
      .filter((r) => r.name === p.source)
      .map((r) => '<p>' + highlightSource(r.story) + '<br>' + highlightSource(r.evidence) + '</p>')
      .join('') +
    '</details>' +
    Object.entries(pitchFields)
      .map(
        ([k, label]) =>
          '<label class="field">' +
          label +
          '<textarea maxlength="800" data-pitch="' +
          k +
          '" rows="' +
          (k === 'title' || k === 'cast' ? 1 : 2) +
          '">' +
          esc(p[k]) +
          '</textarea></label>',
      )
      .join('') +
    '<details class="pitchBrief"><summary>Định hướng riêng</summary><textarea aria-label="Định hướng riêng" data-pitch="brief" maxlength="2400" placeholder="Nhịp dựng, góc máy, điều cần giữ…">' +
    esc(p.brief) +
    '</textarea></details>' +
    '<div class="pitchSubmit">' +
    pitchActions(p) +
    '</div></div>'
  );
}
function filmHook() {
  const film = state.film,
    pitches = film.pitches || [],
    board = !film.hooks.length || film.showPitches;
  linkPitches(film);
  const selected = (film.pitchIndex = Math.min(film.pitchIndex || 0, Math.max(0, pitches.length - 1)));
  const tabs =
    '<div class="row deskTabs">' +
    btn('Ý tưởng · ' + pitches.length, 'pitchTab', 'lightbulb', board ? 'enabled' : 'ghost') +
    (film.hooks.length
      ? btn('Kịch bản · ' + film.hooks.length, 'scriptTab', 'clapperboard', board ? 'ghost' : 'enabled')
      : '') +
    '</div>';
  const writer = ideaWriter();
  const heading =
    '<div class="bar deskHeading">' +
    tabs +
    (board && film.removedPitches?.length
      ? btn('Khôi phục ý tưởng · ' + film.removedPitches.length, 'restorePitch', 'undo-2', 'mini ghost')
      : '') +
    ((!board || !film.hooks.length) && film.trash?.length
      ? btn(
          'Khôi phục kịch bản · ' + film.trash.length,
          'restoreHook',
          'undo-2',
          'mini ghost',
          'Khôi phục ' + film.trash.at(-1).hook.title,
        )
      : '') +
    lengthButton(board) +
    '<div class="row">' +
    '<button class="mini ghost writerBadge" data-act="ideaWriter">' +
    wIcon(writer.writer) +
    esc(writer.writer) +
    ' · ' +
    levelName(writer.effort) +
    ico('chevron-down') +
    '</button>' +
    btn('Viết tay', 'manualPitch', 'pencil', 'mini') +
    btn(ideaRuns.has(film) ? 'Đang viết · Xem' : 'Đề xuất thêm', 'newIdeas', 'sparkles', 'mini enabled') +
    '</div></div>';
  if (board)
    return (
      '<section class="front creativeDesk">' +
      heading +
      '<div class="pitchGrid ' +
      (!pitches.length ? 'empty' : '') +
      '">' +
      (pitches.length
        ? '<div class="pitchList">' +
          pitches
            .map(
              (p, i) =>
                '<button data-act="pitch:' +
                i +
                '" aria-pressed="' +
                (i === selected) +
                '"><small>' +
                num(i) +
                ' · ' +
                esc(p.source) +
                ' · ' +
                esc(p.time) +
                '</small><b>' +
                esc(p.title) +
                '</b><span>' +
                esc(shortText(p.opening, 105)) +
                '</span><em>' +
                pitchBadge(p) +
                '</em></button>',
            )
            .join('') +
          '</div>'
        : '') +
      pitchEditor(pitches[selected]) +
      '</div></section>'
    );
  return (
    '<section class="front hooks creativeDesk">' +
    heading +
    '<div class="scriptDesk"><div class="ideaList"><div class="row deskToolbar">' +
    btn(state.group.length === state.count ? 'Bỏ chọn tất cả' : 'Chọn tất cả', 'all', 'list-checks', 'mini ghost') +
    btn('Đa luồng · ' + state.group.length, 'go:5', 'layers', 'mini') +
    '</div>' +
    visibleIds()
      .map((i) => {
        const h = film.hooks[i],
          v = i === state.h ? draft : forHook(i, 'script');
        return (
          '<article class="hookCard ' +
          (i === state.h ? 'focusCard' : '') +
          '"><button class="idea" data-act="hook:' +
          i +
          '">' +
          (h.poster ? imageTag({ file: h.poster }) : '') +
          '<div><small>HOOK ' +
          num(i) +
          ' · ' +
          lengthOf(v) +
          's</small><h2>' +
          esc(v.title) +
          '</h2><p>' +
          esc(shortText(v.summary, 115)) +
          '</p></div></button>' +
          '<button class="mark ' +
          (state.group.includes(i) ? 'chosen' : '') +
          '" data-act="mark:' +
          i +
          '" aria-label="Chọn hook ' +
          num(i) +
          '">' +
          ico('check') +
          '</button></article>'
        );
      })
      .join('') +
    '</div><div class="scriptMain">' +
    scriptRoom(draft) +
    '</div></div></section>'
  );
}
function recentFilms() {
  if (!state.projects?.length) return '';
  return (
    '<section class="recentFilms"><div class="bar"><h3>Phim gần đây</h3>' +
    btn('Tất cả · ' + state.projects.length, 'pastFilms', 'folder-clock', 'mini') +
    '</div><div class="recentRail">' +
    state.projects
      .slice(0, 8)
      .map(
        (f, i) =>
          '<button class="recentCard" data-act="pastFilm:' +
          i +
          '"><span class="filmThumb">' +
          (f.hooks[0]?.poster ? imageTag({ file: f.hooks[0].poster }) : ico('film')) +
          '</span><span><b>' +
          esc(f.name) +
          '</b><small>' +
          episodesOf(f).length +
          ' tập · ' +
          (f.pitches?.length || 0) +
          ' ý tưởng · ' +
          f.hooks.length +
          ' hook</small><small>' +
          esc(f.savedAt || '') +
          '</small></span>' +
          ico('arrow-up-right') +
          '</button>',
      )
      .join('') +
    '</div></section>'
  );
}
function bindCreative() {
  document.querySelectorAll('.recentCard').forEach(async (el, i) => {
    const film = state.projects[i],
      samples = film.samples || [];
    if (!samples.length) return;
    const focus = film.pitches?.[film.pitchIndex || 0]?.source;
    const name = samples.find((s) => s.name === focus)?.name || samples[0].name;
    const frames = await samplesFor(film, name);
    if (!el.isConnected || !frames.length) return;
    const img = document.createElement('img');
    img.alt = name;
    img.src = frames[Math.floor(frames.length / 2)].jpeg;
    el.querySelector('.filmThumb').replaceChildren(img);
  });
  paintFoldAll();
  const search = $('#episodeSearch');
  if (search) {
    search.oninput = () => {
      const text = search.value.toLowerCase().trim(),
        names = episodesOf(state.film);
      let found = 0;
      document.querySelectorAll('.episodeNav button').forEach((b, i) => {
        b.hidden = !state.film.rows.some(
          (r) => r.name === names[i] && [r.name, r.story, r.evidence].join(' ').toLowerCase().includes(text),
        );
        if (!b.hidden) found++;
      });
      $('#episodeNote').textContent = found ? 'Bấm một tập để xem chi tiết.' : 'Không tìm thấy tập phù hợp.';
    };
  }
  if ($('.pitchEdit')) {
    const active = $('.pitchList [aria-pressed=true]');
    if (active) {
      reveal(active);
    }
    const film = state.film,
      p = film.pitches[film.pitchIndex || 0];
    updateShotStatus(p);
    fillStrip($('.pitchEdit .sampleStrip'), film, p.source);
    document.querySelectorAll('[data-pitch]').forEach(
      (el) =>
        (el.oninput = () => {
          if (shotRuns.has(p)) return;
          p[el.dataset.pitch] = el.value;
          shotErrors.delete(p);
          targetStatus(p);
          if (el.dataset.pitch === 'source') {
            p.time = '—';
            render(false);
            return;
          }
          const target = $('.pitchList [aria-pressed=true]');
          target.querySelector('b').textContent = p.title;
          target.querySelector('span').textContent = shortText(p.opening, 105);
          target.querySelector('small').textContent = num(film.pitchIndex || 0) + ' · ' + p.source + ' · ' + p.time;
        }),
    );
  }
  if (step === 3 || step === 4) bindMediaShortcuts();
}
const ideaRuns = new Map();
function showIdeaRun(run) {
  modal(
    'Đề xuất ý tưởng',
    '<div class="ideaLoading" role="status" aria-busy="true"><span class="ideaSpinner"></span><h3>Đang viết ' +
      run.count +
      ' ý tưởng</h3><p>' +
      esc(run.focus || 'Toàn phim') +
      ' · ' +
      esc(run.writer) +
      '</p><strong id="ideaClock"></strong><div class="ideaTrack"></div><small>Kết quả sẽ được lưu vào dự án này.</small>' +
      '<div class="row">' +
      btn('Dừng để chỉnh', 'stopIdeas', 'square', 'mini stopRun') +
      btn('Làm việc khác', 'close', 'minimize-2', 'mini') +
      '</div>' +
      '</div>',
  );
  run.panel = $('.ideaLoading');
  run.tick();
}
function newIdeas(focus = '') {
  if (ideaRuns.has(state.film)) return showIdeaRun(ideaRuns.get(state.film));
  const film = state.film,
    names = episodesOf(film);
  modal(
    'Đề xuất ý tưởng',
    '<div class="stack"><div class="setup"><label class="field">Số ý tưởng<select id="ideasCount">' +
      opts([1, 2, 3, 4, 5, 6], state.askCount || 3) +
      '</select></label><label class="field">Ưu tiên<select id="ideasType">' +
      opts(['Cả bốn', ...themes], state.priority) +
      '</select></label></div>' +
      openingControl('ideasOpening', film.openingStyle) +
      '<label class="field">Cảnh nguồn<select id="ideasEpisode"><option value="">Toàn phim</option>' +
      opts(names, focus) +
      '</select></label>' +
      '<small id="ideasEvidence"></small><label class="field">Định hướng<textarea maxlength="1800" id="ideasNote" placeholder="Đổi góc nhìn, giấu danh tính đến giây cuối…">' +
      esc(film.creativeBrief || '') +
      '</textarea></label>' +
      '<label class="quickIdeas"><input type="checkbox" id="quickIdeas" ' +
      ((film.quickIdeas ?? !film.ideaWriter) ? 'checked' : '') +
      '> Đề xuất nhanh · Medium hoặc thấp hơn</label>' +
      '<small id="ideasInfo" role="status">Gửi ghi chú phim và ý tưởng cũ cho ' +
      esc(ideaWriter().writer) +
      ' · Một lượt văn bản.</small>' +
      quotaNote('idea') +
      btn('Tạo ý tưởng', 'sendIdeas', 'sparkles', 'primary') +
      '</div>',
  );
  const select = $('#ideasEpisode');
  select.onchange = () => {
    $('#ideasEvidence').textContent = shortText(
      (film.rows || [])
        .filter((r) => r.name === select.value)
        .map((r) => r.evidence)
        .join(' '),
      360,
    );
  };
  select.onchange();
  paintQuotaNotes();
}
function addPitches(list) {
  const film = state.film;
  film.pitches ??= [];
  film.pitchIndex = film.pitches.length;
  film.pitches.push(...list.map((p) => ({ ...p, pitchId: crypto.randomUUID() })));
  film.showPitches = true;
  if (step !== 2) go(2);
  else render(false);
}
async function sendIdeas() {
  const b = $('[data-act=sendIdeas]'),
    film = state.film;
  if (!b || b.disabled || ideaRuns.has(film)) return;
  keep();
  const count = +$('#ideasCount').value,
    priority = $('#ideasType').value,
    focus = $('#ideasEpisode').value,
    openingStyle = $('#ideasOpening').value,
    brief = $('#ideasNote').value;
  b.disabled = true;
  const writer = { ...ideaWriter() };
  film.quickIdeas = $('#quickIdeas').checked;
  if (film.quickIdeas && writer.effort !== 'low') writer.effort = 'medium';
  const start = Date.now();
  const run = {
    start,
    count,
    focus,
    film,
    writer: writer.writer,
    tick() {
      if (!run.panel?.isConnected) return;
      const s = Math.floor((Date.now() - start) / 1000);
      run.panel.querySelector('#ideaClock').textContent =
        String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    },
  };
  film.creativeBrief = brief;
  film.openingStyle = openingStyle;
  ideaRuns.set(film, run);
  showIdeaRun(run);
  const clock = setInterval(run.tick, 1000);
  const triggers = [...document.querySelectorAll('main [data-act=newIdeas]')].map((b) => [b, b.innerHTML]);
  for (const [button] of triggers) button.textContent = 'Đang viết · Xem';
  flowHeader();
  save();
  try {
    const subs = ideaContext(
      sel('story'),
      film.rows || [],
      focus,
      visibleIds().map((i) => forHook(i, 'script')),
      film.quickIdeas,
    );
    const prior = (film.pitches || [])
      .slice(-25)
      .map((p) => p.title + ' · ' + shortText(p.opening, 85))
      .join('\n');
    if (prior) subs.push({ name: 'Ý tưởng ngắn đã dùng', text: prior.slice(-3600) });
    const data = await analyzePacket(
      {
        ...writer,
        task: 'pitches',
        count,
        priority,
        openingStyle,
        focus,
        note: '$drama-hook-director ' + brief,
        frames: [],
        clips: (focus ? [focus] : film.rows?.length ? episodesOf(film) : [film.name]).map((name) => ({ name })),
        subs: subs.filter((s) => s.text),
      },
      run,
    );
    const names = episodesOf(film),
      titles = new Set([...(film.pitches || []), ...film.hooks].map((p) => p.title.trim().toLowerCase()));
    if (data.pitches?.length !== count) throw Error('format');
    for (const p of data.pitches) {
      if (![...Object.keys(pitchFields), 'source', 'time'].every((k) => p[k]?.trim())) throw Error('format');
      if ((focus && p.source !== focus) || (names.length && !names.includes(p.source))) throw Error('anchor');
      const title = p.title.trim().toLowerCase();
      if (titles.has(title)) throw Error('duplicate');
      titles.add(title);
      Object.assign(p, { priority, openingStyle, brief });
    }
    if (film === state.film) {
      state.askCount = count;
      state.priority = priority;
    }
    ideaRuns.delete(film);
    if (dialog.open && run.panel.isConnected && film === state.film) {
      dialog.close();
      addPitches(data.pitches);
    } else {
      film.pitches ??= [];
      film.pitches.push(...data.pitches);
      save();
      if (film === state.film && step === 2 && !dialog.open && !$('[data-act=expandPitch]')?.disabled) render(false);
    }
    toast('Đã tạo ' + count + ' ý tưởng · ' + film.name);
  } catch (e) {
    ideaRuns.delete(film);
    // Stopping is for adjusting, so the form comes back with everything that was typed.
    if (film === state.film && (dialog.open ? run.panel.isConnected : run.stopped)) {
      newIdeas(focus);
      $('#ideasCount').value = count;
      $('#ideasType').value = priority;
      $('#ideasOpening').value = openingStyle;
      $('#ideasNote').value = brief;
      $('#ideasInfo').textContent = analysisError(e.message);
      if (run.stopped) $('[data-act=sendIdeas]').innerHTML = ico('sparkles') + 'Viết tiếp';
      refresh();
    } else toast(film.name + ' · ' + analysisError(e.message));
  } finally {
    clearInterval(clock);
    for (const [button, html] of triggers) if (button.isConnected) button.innerHTML = html;
    if (state.film === film)
      for (const button of document.querySelectorAll('main [data-act=newIdeas]')) {
        if (button.textContent === 'Đang viết · Xem')
          button.textContent = button.closest('.noPitch') ? 'Tạo ý tưởng' : 'Đề xuất thêm';
      }
    flowHeader();
    readUsage();
  }
}
function creativeAction(action) {
  const [a, k] = action.split(':'),
    i = +k,
    film = state.film;
  if (a === 'stopIdeas' || a === 'stopShots') {
    stopRun(a === 'stopIdeas' ? ideaRuns.get(film) : shotRuns.get(film.pitches[film.pitchIndex || 0]));
    return true;
  }
  if (branchAction(a, i) || analysisAction(a, k) || autoAction(a, i)) return true;
  if (a === 'editAnalysis' && ['story', 'evidence', 'limits'].includes(k)) {
    modal(
      'Chỉnh phân tích',
      '<div class="stack"><textarea class="filmCopy" id="analysisEdit">' +
        esc(draft[k]) +
        '</textarea>' +
        btn('Lưu thay đổi', 'updateAnalysis:' + k, 'check', 'primary') +
        '</div>',
    );
  } else if (a === 'updateAnalysis' && $('#analysisEdit') && ['story', 'evidence', 'limits'].includes(k)) {
    if (!$('#analysisEdit').value.trim()) return true;
    draft[k] = $('#analysisEdit').value.trim();
    commit();
    dialog.close();
    render();
  } else if (a === 'ideaWriter') chooseWriter('idea');
  else if (a === 'episode') viewEpisode(i);
  else if (a === 'episodeStill') showEpisodeStill(i);
  else if (a === 'pitchFrom') newIdeas(episodesOf(film)[i]);
  else if (a === 'copyPitch') {
    const p = structuredClone(film.pitches[film.pitchIndex || 0]);
    p.title += ' · Bản sao';
    addPitches([p]);
  } else if (a === 'manualPitch')
    addPitches([
      {
        title: 'Ý tưởng mới',
        cast: '',
        source: episodesOf(film)[0] || film.name,
        time: '—',
        opening: '',
        turn: '',
        cut: '',
      },
    ]);
  else if (a === 'pitch' || a === 'pitchTab' || a === 'scriptTab') {
    if (a === 'pitch') film.pitchIndex = i;
    if (a === 'pitchTab' && !film.showPitches) {
      const source = pitchesForHook(idea());
      if (source) film.pitchIndex = film.pitches.indexOf(source);
    }
    film.showPitches = a !== 'scriptTab';
    render(false);
  } else if (a === 'expandPitch') expandPitch();
  else if (a === 'stillView') {
    const img = $('.sampleStrip img')?.closest('.sampleStrip').querySelectorAll('img')[i];
    if (img) {
      const time = img.nextElementSibling.textContent;
      modal(
        img.alt + ' · ' + time,
        '<img class="frameZoom" src="' +
          esc(img.src) +
          '" alt="' +
          esc(img.alt) +
          '">' +
          (step === 2 ? btn('Chọn mốc ' + time, 'useStill:' + i, 'timer', 'primary') : ''),
      );
    }
  } else if (a === 'useStill') {
    if ($('[data-pitch=time]')?.disabled) return true;
    const input = $('[data-pitch=time]');
    input.value = document.querySelectorAll('.sampleStrip span')[i].textContent;
    input.oninput();
    dialog.close();
    save();
  } else return mediaShortcut(a, i);
  return true;
}
