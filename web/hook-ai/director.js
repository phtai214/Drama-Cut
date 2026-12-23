function recipe(v, k) {
  if (k === 'video') return profile(v.id);
  return asName(lookupModel(v.id, 'image'));
}
const edits = {
  'Giữ trục máy': 'Keep the camera on the established side of the action axis.',
  'Cận phản ứng': 'Tight reaction framing. Keep the active speaker’s eyeline legible.',
  'Máy tiến chậm': 'Push in slowly only after both eyelines settle.',
  'Giữ lời thoại': 'Keep the quoted words and their speaker exactly as written.',
  'Giữ khuôn mặt': 'Keep the precise jawline, eyes and hairline from the face reference.',
  'Rõ chất liệu': 'Resolve fine surface texture and seam detail under the existing light.',
  'Khớp màu phim': 'Match the original palette, contrast and shadow hue.',
  'Ánh sáng mềm': 'Soften the key with broad diffusion while keeping its direction.',
  'Rõ trang phục': 'Resolve the stitching, leather grain and edge wear of the original outfit.',
  'Giữ bố cục': 'Keep the reference layout, camera height and subject distances.',
};
function requestText(q) {
  return q
    .split(/\s*·\s*/)
    .map((line) => {
      const exact = Object.keys(edits).find((x) => x.toLowerCase() === line.toLowerCase());
      if (exact) return edits[exact];
      return line
        .replace(/(?:máy|camera)\s+tiến chậm(?: hơn)?(?: ở shot (?:cuối|\d+))?/gi, edits['Máy tiến chậm'])
        .replace(/giữ (?:nguyên )?(?:lời )?thoại/gi, edits['Giữ lời thoại'])
        .replace(/(?:làm )?rõ (?:hơn )?(?:đường may|chất liệu)/gi, edits['Rõ chất liệu'])
        .replace(/giữ (?:nguyên )?(?:khuôn )?mặt/gi, edits['Giữ khuôn mặt'])
        .replace(/(?:giữ )?(?:nguyên )?(?:trang phục|outfit)/gi, 'preserve the exact wardrobe')
        .replace(/giữ trục máy/gi, edits['Giữ trục máy']);
    })
    .join(' ');
}
function applyRequest(v, k, q, scope, remember = true) {
  q = q.trim();
  if (!q) return;
  const video = k === 'video',
    change = requestText(q);
  if (remember) {
    v.instruction = q;
    v.changes ??= [];
    v.changes.push({ q, scope });
  }
  if (video) {
    let script = set('script').items[v.script - 1];
    let which = scope === 'all' && /shot cuối/i.test(q) ? String(script.beats.length - 1) : scope;
    let only = which === 'all' ? null : +which,
      idx = -1,
      applied = 0;
    let prompt = v.prompt
      .split('\n')
      .map((line) => {
        if (!/^(Shot \d+ · )?\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/.test(line)) return line;
        idx++;
        if (script.locks?.[idx] || (only != null && only !== idx)) return line;
        applied++;
        if (line.includes(change)) return line;
        return line.replace(/^((?:Shot \d+ · )?\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2})/, '$1' + change + ' ');
      })
      .join('\n');
    if (!applied && idx === -1)
      prompt += '\n' + (only == null ? 'Unlocked shots' : 'Shot ' + (only + 1)) + ' — ' + change;
    v.prompt = prompt;
  } else {
    const areas = ['Face detail', 'Body proportions', 'Outfit and material', 'Lighting'];
    const role = scope === 'all' ? '' : areas[+scope] + ' — ';
    const keep = 'Preserve identity, composition and all established spatial relationships.';
    if (!v.prompt.includes(change)) v.prompt += '\n' + role + change + ' ' + keep;
  }
}
function rebuild(v, k) {
  v.prompt =
    k === 'video'
      ? videoPrompt(v.id, v.order, +v.duration || 12, set('script').items[v.script - 1], v.ratio || 'auto', framed(v))
      : imgPrompt(+k[2], v.frames, v.id, set('script').items[v.script - 1]);
  if (k === 'video' && activeClips(v).length) clipRows(v, activeClips(v), true);
  if (k !== 'video') regeneratePhotoMap(v, +k[2]);
  for (let { q, scope } of v.changes || []) applyRequest(v, k, q, scope, false);
}
function issues(v, k, old) {
  let warnings = [],
    s = v.prompt;
  if (!s.trim()) warnings.push('Prompt đang trống.');
  let count = k === 'video' ? slotIds(v).length : v.photoRefs.length;
  let refs = new Set([...s.matchAll(/@image (\d+)/gi)].map((m) => +m[1]));
  if (refs.size !== count || Array.from({ length: count }, (_, i) => i + 1).some((n) => !refs.has(n)))
    warnings.push('Kiểm tra lại thứ tự @image.');
  if (k === 'video' && clipIssue(v)) warnings.push(clipIssue(v));
  if (k === 'video' ? !modeOK(v) : !canRef(lookupModel(v.id, kind(k))))
    warnings.push('Cần kiểm tra model có nhận bộ ảnh này.');
  if (k === 'video') {
    const script = set('script').items[v.script - 1];
    if (!framed(v) && v.order.includes(3) && !s.includes('start frame @image ' + (v.order.indexOf(3) + 1)))
      warnings.push('Đối chiếu ảnh mở đầu.');
    if (!/only SFX sound|physical sounds only/i.test(s)) warnings.push('Kiểm tra nhạc và SFX.');
    let times = [...s.matchAll(/(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)s {2}/g)];
    if (
      times.length !== script.beats.length ||
      times.some((m, i) => +m[1] !== +(times[i - 1]?.[2] || 0) || +m[2] <= +m[1]) ||
      +times.at(-1)[2] !== +v.duration
    )
      warnings.push('Kiểm tra mốc thời gian.');
    if (script.shots.some((line) => [...line.matchAll(/“[^”]+”/g)].some((x) => !s.includes(x[0]))))
      warnings.push('Thoại khác bản kịch bản.');
    if (old && lockedChanged(s, old, script)) warnings.push('Đã thay đổi shot bị khóa.');
  } else if (k === 'im0' && !/sheet/i.test(s)) warnings.push('Kiểm tra ba góc của sheet nhân vật.');
  if (/[ạ-ỹđĐ]/i.test(s)) warnings.push('Còn chỉ dẫn tiếng Việt. Sửa trực tiếp trước khi dùng.');
  return warnings;
}
function lockedChanged(s, old, script) {
  const lines = (text) =>
    text.split('\n').filter((line) => /^(Shot \d+ · )?\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/.test(line));
  return script.locks?.some((lock, i) => lock && lines(s)[i] !== lines(old)[i]);
}
function editRequest() {
  let v = draft,
    k = activeKey(),
    video = k === 'video',
    script = set('script').items[v.script - 1];
  let list = video
    ? script.shots.map((x, i) => 'Shot ' + (i + 1) + (script.locks?.[i] ? ' · Đã khóa' : ''))
    : k === 'im0'
      ? ['Cận mặt', 'Toàn thân', 'Trang phục', 'Ánh sáng']
      : [];
  const tips = video
    ? ['Máy tiến chậm', 'Cận phản ứng', 'Giữ trục máy', 'Giữ lời thoại']
    : k === 'im0'
      ? ['Rõ trang phục', 'Giữ khuôn mặt', 'Rõ chất liệu', 'Ánh sáng mềm']
      : ['Giữ bố cục', 'Rõ chất liệu', 'Khớp màu phim', 'Ánh sáng mềm'];
  modal(
    'Viết lại prompt · ' + titleOf(k),
    '<div class="stack revisions"><div class="bar revHead"><div class="row">' +
      tag('Super Prompt 1.2', 'sparkles', 'green') +
      tag(recipe(v, k)) +
      (recipe(v, k) === asName(lookupModel(v.id, kind(k)))
        ? ''
        : '<b>' + esc(asName(lookupModel(v.id, kind(k)))) + '</b>') +
      '</div><select id="scope" aria-label="Phạm vi sửa"><option value="all">' +
      (video ? 'Tất cả shot chưa khóa' : 'Toàn ảnh') +
      '</option>' +
      list
        .map(
          (x, i) =>
            '<option value="' + i + '" ' + (video && script.locks?.[i] ? 'disabled' : '') + '>' + x + '</option>',
        )
        .join('') +
      '</select></div><label class="field">Anh muốn chỉnh gì?<textarea id="request" placeholder="' +
      (video ? 'Ví dụ, máy tiến chậm ở shot cuối · giữ nguyên thoại' : 'Ví dụ, rõ đường may · giữ khuôn mặt') +
      '"></textarea></label><div class="row chips">' +
      tips.map((x) => btn(x, 'suggest:' + x, 'plus', 'mini')).join('') +
      '</div><div class="draftGrid"><label class="field"><span>Đang dùng · V' +
      v.n +
      '</span><textarea readonly id="before">' +
      esc(v.prompt) +
      '</textarea></label><label class="field"><span>Bản sửa · Có thể chỉnh trực tiếp</span><textarea id="preview">' +
      esc(v.prompt) +
      '</textarea></label></div><p id="changeNote" aria-live="polite"></p><div class="bar revisionFooter">' +
      btn('Hủy', 'close') +
      '<div class="row">' +
      btn('Tải yêu cầu', 'briefFile', 'file-down') +
      btn('Xem bản sửa', 'planEdit', 'wand-sparkles') +
      btn('Lưu bản mới', 'saveEdit', 'check', 'primary') +
      '</div></div></div>',
    true,
  );
  const input = $('#request'),
    preview = $('#preview'),
    scope = $('#scope'),
    note = $('#changeNote'),
    saveBtn = $('[data-act=saveEdit]');
  const original = pairedRows(v, k),
    originalOrder = video ? v.order.slice() : null;
  const variants = [{ rows: structuredClone(original), brief: '', kind: 'base' }];
  let position = 0,
    lang = 'en',
    busy = false,
    revision = 0;
  const join = (rows, l) => rows.map((r) => r[l] || '').join('\n');
  const current = () => variants[position];
  const translating = new WeakSet(),
    failedTranslation = new WeakSet();
  dialog.classList.add('rewriteDialog');
  $('.revisions .chips').insertAdjacentHTML(
    'afterend',
    '<div class="bar aiRedo"><div class="promptTools"></div><button class="primary" id="aiWrite">' +
      ico('sparkles') +
      'Viết lại</button></div>' +
      quotaNote('prompt') +
      '<div class="bar variantHeader"><div class="row"><button class="mini" id="langEN">English</button><button class="mini" id="langVI">Tiếng Việt</button></div><div class="row" id="variants"></div></div>',
  );
  const ask = $('#aiWrite');
  const writerUI = promptChooser(v, () => {
    revision++;
    status('Đã đổi model hoặc effort. Bấm Viết lại để tạo phương án mới.');
  });
  const local = $('[data-act=planEdit]');
  local.textContent = 'Dùng gợi ý mẫu';
  local.title = 'Chỉ áp dụng những gợi ý ở trên, không gọi AI';
  input.maxLength = 3000;
  function status(text = '', warning = false) {
    const candidate = join(current().rows, 'en'),
      locked = video && lockedChanged(candidate, v.prompt, script);
    const pending = current().rows.some((row) => translating.has(row));
    if (pending) text = 'Đang đồng bộ Việt ↔ Anh…';
    else if (current().rows.some((row) => failedTranslation.has(row))) {
      text = 'Chưa dịch được một số dòng. Kiểm tra cả hai bản trước khi lưu.';
      warning = true;
    }
    const different = candidate !== v.prompt || join(current().rows, 'vi') !== join(original, 'vi');
    note.textContent = locked
      ? 'Không thể lưu khi shot khóa bị thay đổi.'
      : text ||
        (different
          ? 'Bản sửa chưa lưu. Kiểm tra cả hai ngôn ngữ trước khi áp dụng.'
          : hosted
            ? 'Gen dùng hạn mức ' + family(writerUI.name) + '. Chỉ gửi văn bản và hướng dẫn Super Prompt.'
            : 'Mở bản trên máy chủ để dùng AI. Có thể sửa tay hoặc dùng gợi ý mẫu.');
    note.className = locked || warning ? 'gold' : 'muted';
    saveBtn.disabled = pending || busy || !different || !candidate.trim() || !!locked;
    ask.disabled = !busy && (pending || !hosted || (video && script.locks?.every(Boolean)));
    local.disabled =
      busy ||
      !input.value.trim() ||
      !input.value
        .trim()
        .split(/\s*·\s*/)
        .every((x) => Object.hasOwn(edits, x));
    local.hidden = !local.disabled ? false : hosted;
    writerUI.disable(busy);
    preview.readOnly = busy;
  }
  function draw(message) {
    $('#before').value = join(original, lang);
    preview.value = join(current().rows, lang);
    $('#langEN').setAttribute('aria-pressed', lang === 'en');
    $('#langVI').setAttribute('aria-pressed', lang === 'vi');
    $('#variants').innerHTML =
      variants.length === 1
        ? '<small>Chưa tạo bản mới</small>'
        : '<button id="prevDraft" class="sq ghost" aria-label="Bản trước" ' +
          (!position ? 'disabled' : '') +
          '>' +
          ico('chevron-left') +
          '</button><small>' +
          (position ? 'Bản ' + position + ' / ' + (variants.length - 1) : 'Bản gốc') +
          '</small><button id="nextDraft" class="sq ghost" aria-label="Bản sau" ' +
          (position === variants.length - 1 ? 'disabled' : '') +
          '>' +
          ico('chevron-right') +
          '</button>';
    if (current().kind === 'ai')
      $('#variants').insertAdjacentHTML(
        'afterbegin',
        '<small class="variantAuthor">' + esc(current().writer) + ' · ' + levelName(current().effort) + '</small>',
      );
    if ($('#prevDraft')) {
      $('#prevDraft').onclick = () => {
        if (!busy) {
          position--;
          draw();
        }
      };
      $('#nextDraft').onclick = () => {
        if (!busy) {
          position++;
          draw();
        }
      };
    }
    const line = current().rows.findIndex((r, i) => r[lang] !== original[i]?.[lang]);
    for (const el of [$('#before'), preview]) {
      const before = el.value.split('\n').slice(0, Math.max(0, line)).join('\n');
      el.scrollTop = Math.max(0, (el.scrollHeight * before.length) / Math.max(1, el.value.length) - 35);
    }
    status(message);
    refresh();
    paintTokens();
  }
  function add(rows, brief, kind) {
    variants.push({ rows, brief, kind, scope: scope.value, writer: writerUI.name, effort: writerUI.level });
    position = variants.length - 1;
    lang = 'en';
    draw('Đã tạo bản ' + position + '. Bấm Tiếng Việt để đối chiếu hoặc gen thêm phương án.');
  }
  input.oninput = scope.onchange = () => {
    revision++;
    status(busy ? 'Yêu cầu đã đổi. Kết quả đang chờ sẽ được bỏ qua.' : '');
  };
  $('#langEN').onclick = () => {
    lang = 'en';
    draw();
  };
  $('#langVI').onclick = () => {
    lang = 'vi';
    draw();
  };
  preview.oninput = () => {
    const prev = current().rows;
    const lines = preview.value.split('\n');
    const source = lang,
      other = source === 'en' ? 'vi' : 'en';
    const rows = lines.map((line, i) => {
      const old = prev[i] || { type: 'text', en: '', vi: '' };
      if (line === old[source]) return old;
      const next = { ...old, [source]: line };
      if (!line.trim()) {
        next[other] = '';
        return next;
      }
      translating.add(next);
      queueTranslation(
        next,
        source,
        line,
        writerUI.name,
        () => preview.isConnected && dialog.open && variants.some((variant) => variant.rows.includes(next)),
        (value) => {
          translating.delete(next);
          if (value == null) failedTranslation.add(next);
          else next[other] = value;
          if (!current().rows.includes(next)) return;
          if (lang === other && value != null) {
            const a = preview.selectionStart,
              b = preview.selectionEnd;
            preview.value = join(current().rows, lang);
            preview.setSelectionRange(a, b);
            preview._colour?.();
          }
          status();
        },
      );
      return next;
    });
    if (position === 0) {
      variants.push({ kind: 'manual', rows, brief: '' });
      position = variants.length - 1;
      $('#variants').innerHTML = '<small>Sửa trực tiếp</small>';
    } else current().rows = rows;
    revision++;
    status('Đã sửa trực tiếp. Kiểm tra cột đối chiếu trước khi lưu.');
  };
  local.onclick = () => {
    if (local.disabled) return;
    const obj = structuredClone(v);
    applyRequest(obj, k, input.value.trim(), scope.value, false);
    if (obj.prompt === v.prompt) {
      status('Các gợi ý đã có trong prompt hoặc shot đã khóa.');
      return;
    }
    add(pairedRows(obj, k), input.value.trim(), 'local');
  };
  let asking = null;
  abortOnClose(ask, () => asking?.abort());
  ask.onclick = async () => {
    if (busy) return asking?.abort();
    if (ask.disabled) return;
    const brief =
        input.value.trim() ||
        'Đề xuất một phương án khác trong phạm vi đã chọn. Giữ nội dung chính, nhận dạng, trục, thoại, timing và các shot khóa.',
      index = scope.value,
      seq = revision;
    const rows = structuredClone(current().rows),
      count = variants.length;
    const payload = {
      task: 'prompt',
      engine: writerUI.name,
      effort: writerUI.level,
      brief,
      context: {
        rows,
        story: storyMarkdown(script, video ? +v.duration || 12 : lengthOf(script)),
        video,
        model: v.id,
        mode: v.mode || 'refs',
        scope: scope.selectedOptions[0].textContent,
        locked: script.locks,
        settings: stamp(v, k),
        variation: count,
      },
    };
    busy = true;
    asking = new AbortController();
    ask.classList.add('stopRun');
    ask.innerHTML = ico('square') + 'Dừng ' + taskClock(Date.now());
    status('Đang chờ ' + writerUI.name + ' viết bản song ngữ…');
    refresh();
    let error = '';
    try {
      const r = await rewriteHook(payload, 'Hook ' + num(state.h) + ' · ' + kindName(k), asking.signal),
        x = await r.json();
      if (!dialog.open || !ask.isConnected || v !== draft) return;
      if (seq !== revision) {
        error = 'Yêu cầu đã thay đổi. Bấm Viết lại để dùng yêu cầu mới.';
        return;
      }
      if (!r.ok || x.rows?.length !== rows.length) throw Error(x.error);
      let shot = -1;
      const result = rows.map((row, i) => {
        const timed = row.en.match(/^(?:Shot \d+ · )?\d+(?:\.\d+)?–\d+(?:\.\d+)?s {2}/);
        if (timed) shot++;
        if (video && ((index !== 'all' && (!timed || shot !== +index)) || (timed && script.locks?.[shot]))) return row;
        const { en, vi } = x.rows[i];
        if (typeof en !== 'string' || typeof vi !== 'string' || (row.en.trim() && (!en.trim() || !vi.trim())))
          throw Error();
        if (timed && !en.startsWith(timed[0])) throw Error();
        return { ...row, en, vi };
      });
      const text = join(result, 'en');
      if (video && lockedChanged(text, v.prompt, script)) throw Error();
      if (variants.some((t) => join(t.rows, 'en') === text)) {
        error = 'Model trả lại bản đã có. Thử gen lại hoặc nêu rõ chi tiết muốn đổi.';
        return;
      }
      add(result, brief, 'ai');
      readUsage();
    } catch (e) {
      error = asking.signal.aborted ? stoppedNote : rewriteError(e.message);
      readUsage();
    } finally {
      if (ask.isConnected && dialog.open) {
        busy = false;
        ask.classList.remove('stopRun');
        ask.innerHTML = ico('sparkles') + (asking.signal.aborted ? 'Viết tiếp' : 'Viết lại');
        status(error || 'Đã nhận bản song ngữ. Anh có thể chỉnh trực tiếp trước khi lưu.', !!error);
        refresh();
      }
    }
  };
  saveBtn.onclick = () => {
    if (saveBtn.disabled) return;
    const choice = current(),
      copy = join(choice.rows, 'en');
    keep();
    const next = structuredClone(draft);
    if (choice.kind === 'local') applyRequest(next, k, choice.brief, choice.scope);
    next.parallel = choice.rows;
    next.prompt = copy;
    reconcileOrder(next, originalOrder);
    next.parent = draft.n;
    next.recipe = recipe(next, k);
    next.writer = choice.writer || writerUI.name;
    next.effort = choice.effort || writerUI.level;
    next.writerPicked = true;
    if (choice.kind === 'ai') next.instruction = choice.brief;
    dialog.close();
    commit(next);
    render();
    toast('Đã lưu prompt V' + draft.n + ' · Chưa tạo media');
  };
  draw();
  paintTokens();
  paintQuotaNotes();
  input.focus();
}

// Say why the model stopped when the server knows, so nobody retries an exhausted account.
function rewriteError(code) {
  return (
    (['quota', 'timeout', 'auth', 'cli', 'busy', 'skill'].includes(code)
      ? analysisError(code)
      : 'Chưa nhận được bản sửa hợp lệ. Thử lại hoặc đổi model.') + ' Bản đang dùng vẫn được giữ.'
  );
}
function directorAct(a, s) {
  if (a === 'briefFile') {
    briefFile();
    return true;
  }

  if (a === 'suggest') {
    let e = $('#request');
    e.value = [...new Set([...e.value.split(' · '), s].filter(Boolean))].join(' · ');
    e.oninput();
    return true;
  }
  if (a === 'planEdit' || a === 'saveEdit') return true;
  return false;
}
function briefFile() {
  const v = draft,
    k = activeKey(),
    m = lookupModel(v.id, kind(k)),
    script = set('script').items[v.script - 1],
    video = k === 'video';
  let sources = video
    ? slotIds(v).map((i) =>
        tile(v, i).file ? 'Ảnh trên máy' : i === 'start' ? 'Khung đầu' : i === 'end' ? 'Khung cuối' : refLabel(v, i),
      )
    : v.photoRefs.map((t) => roleLabel(t) + ' · ' + photoNote(t));
  let reference = video
    ? { 'Seedance 2.5': '3.1 → 3.2 và 3.3', 'Seedance 2.0': '3.1 → 3.4', HappyWan: '3.5', 'MAGI-2': '3.6 → 3.8' }[
        profile(v.id)
      ] || '§6, §13 và cấu hình model. Kiểm tra tài liệu model trước khi dùng.'
    : '§14 và 4.2 LIRA';
  const lines = [
    '$super-prompt',
    'Hãy dùng skill Super Prompt v1.2, đọc luật chính [1] và phần ' + reference + '. Chỉ soạn prompt, chưa tạo media.',
    'Higgsfield · ' + stamp(v) + ' · ' + m.id,
    'Model viết dự kiến · ' + $('#promptWriter').value + ' · ' + levelName($('#promptEffort').value),
    'Bước · ' + titleOf(k) + ' V' + v.n,
    'Phạm vi · ' + $('#scope').selectedOptions[0].textContent,
    'Thay đổi được yêu cầu · ' + ($('#request').value.trim() || 'Rà soát và giữ nguyên nội dung đã duyệt.'),
    'Giữ các phần ngoài phạm vi. Thứ tự tham chiếu',
    ...sources.map((name, i) => '@image ' + (i + 1) + ' · ' + name),
    video
      ? 'Giữ đúng trục máy, ánh mắt, thoại, đạo cụ, thời lượng và raccord. no music, only SFX sound.'
      : 'Giữ chính xác nhận dạng, trang phục và màu từ phim. Theo bố cục và giới hạn của §14.',
    video
      ? 'Các shot đã khóa · ' +
        (script.shots
          .map((x, i) => (script.locks?.[i] ? 'Shot ' + (i + 1) + ' — ' + x : ''))
          .filter(Boolean)
          .join(' / ') || 'Không có')
      : '',
    'Kiểm tra §19. Trả prompt EN và bản Việt đối chiếu, ghi rõ phần đã đổi.',
    'KỊCH BẢN VIỆT / ANH · Dữ liệu đối chiếu. Chỉ đưa những chi tiết liên quan đến bước đang làm vào prompt.',
    storyMarkdown(script, video ? +v.duration || 12 : lengthOf(script)),
    'PROMPT GỐC',
    v.prompt,
    'BẢN SỬA ĐANG DUYỆT',
    $('#langVI')?.getAttribute('aria-pressed') === 'true'
      ? 'Bản đối chiếu tiếng Việt\n' + $('#preview').value
      : $('#preview').value,
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' }));
  a.download = 'Super-Prompt-Hook-' + num(state.h) + '-' + k + '-V' + v.n + '.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
