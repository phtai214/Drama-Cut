function videoBlocks(id, order, duration, script, ratio, frames = false) {
  const p = profile(id),
    mag = p === 'MAGI-2',
    seed = p === 'Seedance 2.5',
    wan = p === 'HappyWan',
    out = [];
  const add = (en, vi, type = 'text') => out.push({ en, vi, type }),
    head = (en, vi) => add(en, vi, 'heading');
  let key = order.indexOf(3) + 1;
  if (frames) {
    add(
      'Based on this start frame @image 1, make the following sequence.',
      'Dùng @image 1 làm khung đầu để dựng chuỗi cảnh sau.',
    );
    add(
      'Based on this end frame @image 2, the sequence ends exactly on this frame.',
      'Kết thúc chuỗi cảnh đúng bố cục của khung cuối @image 2.',
    );
  } else if (key)
    add(
      'Based on this start frame @image ' + key + ', make the following sequence.',
      'Dùng @image ' + key + ' làm khung hình đầu để dựng chuỗi cảnh sau.',
    );
  else add('Establish the opening composition from the blocking below.', 'Dựng khung đầu theo mô tả vị trí bên dưới.');
  if (wan)
    add(
      ratio + ' · ' + duration + 's · Four-shot drama. Hard cuts only.',
      ratio + ' · ' + duration + ' giây · Phim bốn shot. Chỉ cắt thẳng.',
    );
  {
    head('SCENE CONTEXT', 'TÌNH HUỐNG');
    if (script.style) add(...script.style);
    add(...script.logline);
  }
  if (frames) {
    head('START / END FRAMES', 'KHUNG ĐẦU VÀ CUỐI');
    add(
      '@image 1 — Start frame. Match gaze, limb positions, lens height and light before moving.',
      '@image 1 — Khung đầu. Khớp ánh mắt, vị trí tay chân, độ cao máy và ánh sáng trước khi chuyển động.',
      'ref',
    );
    add(
      '@image 2 — End frame. Motivate the final framing with the last action. Preserve screen direction and identity throughout.',
      '@image 2 — Khung cuối. Dùng hành động cuối để dẫn vào bố cục kết. Giữ hướng trên màn hình và nhận dạng xuyên suốt.',
      'ref',
    );
    script.cast.forEach((c) => add(...c));
  } else {
    head('ACTIVE REFERENCES', 'ẢNH THAM CHIẾU');
    order.forEach((a, i) => {
      const tag = '@image ' + (i + 1) + ' — ';
      let r =
        typeof a === 'string'
          ? [
              'Supplemental visual reference. Preserve the established subjects and scene. Do not introduce additional characters.',
              'Ảnh bổ sung về hình ảnh. Giữ nguyên chủ thể và bối cảnh, không thêm nhân vật.',
            ]
          : a < 2
            ? script.cast[a]
            : a === 2
              ? [
                  'Set geometry, materials and palette only. Reframe for each shot.',
                  'Chỉ lấy địa hình, vật liệu và bảng màu. Bố cục lại theo từng shot.',
                ]
              : [
                  'Exact opening composition, light and lens height at 0s only.',
                  'Khớp bố cục, ánh sáng và độ cao máy chính xác tại giây 0.',
                ];
      add(
        tag + r[0] + (a < 2 && !mag ? ' Leave the studio grid behind.' : ''),
        tag + r[1] + (a < 2 && !mag ? ' Bỏ bố cục chia ô của ảnh studio.' : ''),
        'ref',
      );
    });
  }
  if (!mag) {
    head(seed ? 'LOCATION MAP' : 'SETTING', 'KHÔNG GIAN');
    add(...script.place);
  }
  head(seed ? 'FIRST FRAME AND SPATIAL BLOCKING' : 'BLOCKING', 'VỊ TRÍ VÀ HƯỚNG NHÌN');
  add(...script.opening);
  if (mag) {
    add(...script.place);
    add(...script.light);
  }
  if (!mag)
    add(
      'Both subjects are present from frame one. Set the eyelines first. Keep the camera on the near side of their axis.',
      'Cả hai có mặt từ khung đầu. Xác lập hướng nhìn trước. Giữ máy cùng phía gần của trục nối hai chủ thể.',
    );
  if (seed) {
    head('FORMAT MODE', 'CÁCH DỰNG');
    add(
      counted(script)[0] + ' shots. Hard cuts match hand position, body weight, costume folds and prop orientation.',
      counted(script)[1] + ' shot. Cắt thẳng, nối đúng bàn tay, trọng tâm, nếp áo và hướng đạo cụ.',
    );
    head('OPTICS', 'GÓC NHÌN');
    add(
      'Open at a 47° diagonal field of view from 3 m. Use 29° at 4 m for tight profiles. Achieve close framing through lens reach. Keep each field of view fixed through its shot.',
      'Mở với góc nhìn chéo 47° từ khoảng cách 3 m. Cận nghiêng dùng 29° từ 4 m. Dùng độ phóng đại quang học để thu khung. Giữ nguyên góc nhìn trong mỗi shot.',
    );
    head('CAMERA', 'MÁY QUAY');
    add(
      'Use each shot’s camera position and framing. Move only after the subject initiates the action. Settle on the last contact point.',
      'Làm đúng vị trí máy và cỡ cảnh ghi ở từng shot. Chờ chủ thể bắt đầu hành động rồi mới di máy. Dừng ở điểm tiếp xúc cuối.',
    );
  } else if (mag)
    add(
      'Absolute timing. Hard cut at each boundary. Match screen sides and contact.',
      'Mốc thời gian tuyệt đối. Cắt thẳng ở mỗi ranh giới. Giữ hướng màn hình và điểm tiếp xúc.',
    );
  else
    add(
      counted(script)[0] + ' hard-linked shots. One camera move per shot. Keep each grip, prop and eyeline continuous.',
      counted(script)[1] +
        ' shot nối bằng cắt thẳng. Mỗi shot một chuyển động máy. Giữ cách cầm, đạo cụ và hướng nhìn xuyên suốt.',
    );
  head(wan ? 'SHOTS / ACTION TIMING' : 'ACTION TIMING', 'DIỄN BIẾN THEO GIÂY');
  script.shots.forEach((line, i) => {
    let t = (wan ? 'Shot ' + (i + 1) + ' · ' : '') + beatLabel(script, i, duration) + '  ';
    let vi = script.shotsVI[i];
    let extra = null;
    const cut = i < script.shots.length - 1 && !mag ? [' Hard cut.', ' Cắt thẳng.'] : ['', ''];
    let en = line;
    if (seed) en = en.replace(/“([^”]+)”/g, '{“$1”}');
    add(
      t + en + (extra ? ' ' + extra[0] : '') + cut[0],
      vi ? t + vi + (extra ? ' ' + extra[1] : '') + cut[1] : '',
      'shot',
    );
  });
  if (!mag) {
    head(wan ? 'ALWAYS TRUE' : 'PHYSICS AND CONTINUITY', 'VẬT LÝ VÀ RACCORD');
    add(
      'Keep eye lines, screen sides, prop positions and weight continuous. Contact precedes recoil.',
      'Giữ hướng nhìn, vị trí, đạo cụ và trọng tâm. Có va chạm trước khi bật lại.',
    );
    head('LIGHTING', 'ÁNH SÁNG');
    add(...script.light);
  }
  head('AUDIO', 'ÂM THANH');
  const track = ['Match the sounds to their shot cues.', 'Khớp âm thanh theo mốc từng shot.'];
  add(
    (mag ? 'Dialogue and physical sounds only. ' : 'no music, only SFX sound. ') +
      (seed ? '<' + track[0] + '>' : track[0]),
    'Không nhạc. Chỉ giữ thoại và tiếng động đồng bộ. ' + track[1],
  );
  if (mag) add('Carry motion through the last frame.', 'Duy trì chuyển động đến khung hình cuối.');
  else
    add(
      'Speak only the quoted English words, in order. Keep the listener’s lips still. Sync each sound to its source.',
      'Chỉ nói đúng lời tiếng Anh trong ngoặc kép theo thứ tự. Người nghe giữ môi yên. Khớp từng tiếng động với nguồn phát.',
    );
  if (wan) {
    head('EXCLUSIONS', 'LOẠI TRỪ');
    add('No subtitles, captions, logos or music.', 'Không phụ đề, chú thích, logo hay nhạc.');
  }
  if (seed) {
    head('POSITIVE CONSTRAINTS', 'ĐIỂM PHẢI GIỮ');
    add(
      'Exactly two physical subjects. Keep their silhouettes distinct. Preserve the final unfinished movement as the cut point.',
      'Chỉ hai chủ thể hiện diện bằng xương thịt. Tách rõ đường nét từng người. Cắt khi chuyển động cuối còn dang dở.',
    );
  }
  return out;
}
const countWords = [
  ['Two', 'Hai'],
  ['Three', 'Ba'],
  ['Four', 'Bốn'],
  ['Five', 'Năm'],
  ['Six', 'Sáu'],
  ['Seven', 'Bảy'],
  ['Eight', 'Tám'],
  ['Nine', 'Chín'],
  ['Ten', 'Mười'],
  ['Eleven', 'Mười một'],
  ['Twelve', 'Mười hai'],
];
const counted = (script) => countWords[script.shots.length - 2];
function videoPrompt(id, order, duration, script = sel('script'), ratio = '16:9', frames = false) {
  return videoBlocks(id, order, duration, script, ratio, frames)
    .map((r) => r.en)
    .join('\n');
}
// The set is drawn empty, so sentences that place a character in it are left out.
function emptyPlace(script) {
  const names = script.cast
    .flatMap((c) =>
      c.map((t) =>
        t
          .split(/[,.—–:]/)[0]
          .trim()
          .toLowerCase(),
      ),
    )
    .filter(Boolean);
  return script.place.map((text) => {
    const kept = text.split(/(?<=[.!?;])\s+/).filter((part) => !names.some((n) => part.toLowerCase().includes(n)));
    return kept.length ? kept.join(' ') : text;
  });
}
function imageBlocks(a, id, script = sel('script')) {
  const out = [];
  function add(en, vi) {
    out.push({ en, vi, type: en.startsWith('@image') ? 'ref' : 'text' });
  }
  if (state.film) {
    if (script.style) add(...script.style);
    if (a < 2) {
      add(
        'Match the source medium exactly. Reference pixels take priority over text. Keep line weight, shading, facial geometry, hair tufts, eye color, iris shape, body proportions, garment seams, trim, jewelry and palette. Never turn illustrated characters into live actors, switch render style or mix identities. Ignore captions, UI and unrelated people. Do not invent unseen insignia.',
        'Ưu tiên ảnh gốc khi mô tả khác ảnh. Khớp nét vẽ, đổ bóng, khuôn mặt, lọn tóc, màu và dáng mắt, tỉ lệ, đường may, viền áo, phụ kiện, bảng màu. Không chuyển nhân vật vẽ thành người thật, đổi chất liệu hay trộn khuôn mặt. Bỏ phụ đề, giao diện và người khác. Không tự thêm huy hiệu.',
      );
      add(
        'Identity sheet, neutral background. Full front, full back and a large facial or surface detail. Preserve all visible proportions, colors and materials.',
        'Bảng nhận dạng nền trung tính. Chính diện, mặt sau và cận mặt hoặc bề mặt. Giữ đúng tỉ lệ, màu và chất liệu nhìn thấy.',
      );
      add(...script.cast[a]);
    } else if (a === 2) {
      add(
        'One empty environment, preserve source perspective and materials.',
        'Một bối cảnh trống, giữ phối cảnh và chất liệu gốc.',
      );
      add(...emptyPlace(script));
      add(...script.light);
    } else {
      add('Single opening frame before motion.', 'Khung đầu duy nhất trước chuyển động.');
      script.cast.forEach((x) => add(...x));
      add(...script.place);
      add(...script.opening);
      add(...script.beats[0].camera);
      add(...script.light);
    }
    if (a < 2) {
      add(
        'Show one consistent subject at the same age and costume state. Align the two full-length views on a single baseline with matching proportions. Keep both feet visible. Reserve a third panel for the face, hairline and fine identifying details.',
        'Giữ một chủ thể cùng độ tuổi và trang phục. Hai góc toàn thân cùng tỉ lệ, đặt chân trên một đường chuẩn, thấy rõ hai bàn chân. Ô thứ ba dành cho mặt, chân tóc và chi tiết nhận dạng.',
      );
      add(
        'Soft broad key, neutral fill, no hard rim. Reproduce fabric weave, fastening positions, layer order, wear, accessories and left-right asymmetries visible in the references.',
        'Đèn chính dịu và rộng, bù sáng trung tính, không viền sáng gắt. Khớp thớ vải, vị trí khóa, thứ tự lớp áo, dấu mòn, phụ kiện và các chi tiết bất đối xứng thấy trong ảnh nguồn.',
      );
    } else if (a === 2)
      add(
        'Match the source lens height and vanishing lines. Preserve distances between entrances, foreground occlusion, ground texture and the exact direction of cast shadows. No people, creatures, robots or vehicles with a role in the story.',
        'Khớp độ cao máy và đường tụ của ảnh gốc. Giữ khoảng cách giữa các lối vào, vật che tiền cảnh, bề mặt nền và hướng bóng đổ. Không người, sinh vật, robot hay phương tiện có vai trong phim.',
      );
    else
      add(
        'One camera, one moment. Keep costume, eyelines, silhouettes and the hand holding each prop consistent. Leave room for the first movement. Never reproduce the sheet layout.',
        'Một máy, một khoảnh khắc. Khớp trang phục, hướng nhìn, dáng người và tay cầm từng đạo cụ. Chừa khoảng cho chuyển động đầu tiên. Không dựng lại lưới của sheet.',
      );
    add(
      'Match the visual medium and texture of the supplied frames. Clean edges with no labels, subtitles or watermark.',
      'Giữ chất liệu hình ảnh và bề mặt như khung phim đã cung cấp. Viền sạch, không nhãn, phụ đề hoặc watermark.',
    );
    return out;
  }
}
function imgPrompt(a, frames, id, script) {
  return imageBlocks(a, id, script)
    .map((r) => r.en)
    .join('\n');
}
const editVI = [
  'Giữ máy cùng phía đã xác lập của trục hành động.',
  'Cận phản ứng, giữ rõ hướng nhìn của người nói.',
  'Chỉ tiến máy chậm sau khi cả hai đã ổn định hướng nhìn.',
  'Giữ nguyên lời thoại và người nói.',
  'Khớp đường hàm, mắt và đường chân tóc theo ảnh cận mặt.',
  'Làm rõ chất liệu bề mặt và đường may dưới ánh sáng hiện tại.',
  'Khớp bảng màu, tương phản và màu vùng tối từ nguồn.',
  'Làm mềm đèn chính bằng tán sáng rộng, giữ hướng chiếu.',
  'Làm rõ đường chỉ, vân da và độ mòn của trang phục gốc.',
  'Giữ bố cục, độ cao máy và khoảng cách giữa các chủ thể.',
];
const editPairs = Object.values(edits)
  .map((s, i) => [s, editVI[i]])
  .concat([
    ['Face detail —', 'Cận mặt —'],
    ['Body proportions —', 'Tỉ lệ —'],
    ['Outfit and material —', 'Trang phục và chất liệu —'],
    ['Lighting —', 'Ánh sáng —'],
    ['Retain all three views of one woman on grey.', 'Giữ đủ ba góc của cùng một người nữ trên nền xám.'],
    [
      'One creature across front, rear and head-detail views on grey.',
      'Một sinh vật duy nhất gồm góc trước, sau và cận đầu trên nền xám.',
    ],
    ['Retain the empty space and connected floor.', 'Giữ không gian trống và nền liền mạch.'],
    ['Keep both subjects on their established sides.', 'Giữ cả hai ở đúng phía đã xác lập.'],
    ['Keep the three views of the same adult on grey.', 'Giữ ba góc của cùng người trưởng thành trên nền xám.'],
  ]);
function pairedRows(v, k) {
  const base =
    k === 'video'
      ? videoBlocks(v.id, v.order, +v.duration || 12, set('script').items[v.script - 1], v.ratio || 'auto', framed(v))
      : imageBlocks(+k[2], v.id, set('script').items[v.script - 1]);
  if (v.parallel?.map((r) => r.en).join('\n') === v.prompt) return structuredClone(v.parallel);
  return v.prompt.split('\n').map((en, n) => {
    const saved = v.parallel?.[n];
    let match = base.find((r) => r.en === en);
    if (saved?.en === en && saved.vi) return { ...saved, type: match?.type || saved.type || 'text' };
    if (match) return { ...match };
    let rest = en,
      extra = [];
    for (let [x, y] of editPairs)
      if (rest.includes(x)) {
        extra.push(y);
        rest = rest
          .replace(x + ' ', '')
          .replace(x, '')
          .trimEnd();
      }
    match = base.find((r) => r.en === rest);
    let vi = match?.vi || '';
    if (extra.length) {
      const e = extra.join(' ');
      if (vi) vi = vi.replace(/^(.*?s {2})/, (_, t) => t + e + ' ');
      else if (!rest.trim()) vi = e;
    }
    return { en, vi, type: match?.type || 'text' };
  });
}
let reading = [],
  readingOrder;
function readText(lang) {
  return reading.map((r) => r[lang] || (!r.en ? '' : '[Cần dịch]')).join('\n');
}
function openReader() {
  const v = draft,
    k = activeKey();
  reading = pairedRows(v, k);
  readingOrder = k === 'video' ? v.order.slice() : null;
  const shots = reading.filter((r) => r.type === 'shot');
  const columns = [
    ['en', 'English', 'Prompt gốc'],
    ['vi', 'Tiếng Việt', 'Đối chiếu'],
  ];
  const nav = ['Tất cả', 'Tham chiếu', ...shots.map((r, i) => 'Shot ' + (i + 1))];
  const title = recipe(v, k);
  modal(
    'Super Prompt · ' + title,
    '<div class="readTools"><div class="jumpList">' +
      nav.map((x, i) => btn(x, 'jump:' + i, '', 'mini ghost')).join('') +
      '</div><small id="size"></small></div>' +
      '<div class="readHead">' +
      columns
        .map(
          ([id, name, sub]) =>
            '<div><b>' +
            name +
            '</b><small>' +
            sub +
            '</small>' +
            sq('copy', 'copy:' + id, 'Sao chép ' + name) +
            '</div>',
        )
        .join('') +
      '</div>' +
      '<div class="readBody explain" tabindex="0" aria-label="Đối chiếu song ngữ">' +
      reading
        .map(
          (r, i) =>
            '<div class="readRow lang-' +
            r.type +
            '" data-index="' +
            i +
            '">' +
            columns
              .map(
                ([id, name]) =>
                  '<div><label>' +
                  name +
                  '</label><textarea rows="1" spellcheck="false" aria-label="' +
                  name +
                  ' · dòng ' +
                  (i + 1) +
                  '" data-col="' +
                  id +
                  '" placeholder="' +
                  (id === 'vi' ? 'Nhập bản dịch cho phần vừa sửa…' : 'Nhập prompt…') +
                  '">' +
                  esc(r[id]) +
                  '</textarea></div>',
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '</div>' +
      '<div class="readStatus"><small id="translateStatus" role="status"></small><small>' +
      esc(asName(lookupModel(v.id, kind(k)))) +
      ' · V' +
      v.n +
      '</small></div>' +
      '<div class="bar readBottom">' +
      btn('Tải song ngữ', 'both', 'download') +
      '<div class="row">' +
      btn('Dịch lại', 'retryPair', 'languages') +
      btn('Viết lại', 'editLarge', 'sparkles') +
      btn('Áp dụng', 'applyPair', 'check', 'primary') +
      '</div></div>',
    true,
  );
  dialog.classList.add('reader');
  dialog.querySelector('h2').insertAdjacentHTML('beforeend', '<span class="edition">v1.2</span>');
  const recalc = () => {
    $('#size').textContent = readText('en').length.toLocaleString('vi-VN') + ' ký tự EN';
    const missing = reading.filter((r) => r.en.trim() && !r.vi.trim()).length;
    const warnings = issues({ ...v, prompt: readText('en') }, k);
    const status = $('#translateStatus');
    status.className = missing || warnings.length ? 'gold' : '';
    status.textContent = missing
      ? missing + ' dòng cần đối chiếu. Sửa trực tiếp ở cột Việt.'
      : warnings.length
        ? warnings.join(' ')
        : idea().pair
          ? 'Phóng tác · Cần duyệt sheet nhân vật mới.'
          : 'Hai cột cuộn cùng nhau. Chọn một dòng để chỉnh.';
    $('[data-act=applyPair]').disabled =
      !readText('en').trim() ||
      !!(k === 'video' && lockedChanged(readText('en'), v.prompt, set('script').items[v.script - 1]));
  };
  const body = $('.readBody');
  function resize() {
    const fields = [...body.querySelectorAll('textarea')];
    fields.forEach((t) => (t.style.height = '1px'));
    const sizes = fields.map((t) => t.scrollHeight + 2);
    fields.forEach((t, i) => (t.style.height = sizes[i] + 'px'));
  }
  const observer = new ResizeObserver(() => {
    if (body.isConnected) resize();
    else observer.disconnect();
  });
  observer.observe(body);
  dialog.addEventListener('close', () => observer.disconnect(), { once: true });
  body.oninput = (e) => {
    const t = e.target,
      idx = +t.closest('.readRow').dataset.index,
      r = reading[idx];
    r[t.dataset.col] = t.value;
    r.edited = t.dataset.col;
    const col = t.dataset.col,
      other = col === 'en' ? 'vi' : 'en',
      target = t.closest('.readRow').querySelector('[data-col=' + other + ']');
    const status = $('#translateStatus'),
      apply = $('[data-act=applyPair]');
    const row = t.closest('.readRow');
    row.dataset.sync = 'pending';
    queueTranslation(
      r,
      col,
      t.value,
      state.prefs[2],
      () => body.isConnected && dialog.open && reading[idx] === r,
      (value) => {
        if (value == null) row.dataset.sync = 'failed';
        else {
          delete row.dataset.sync;
          delete r.edited;
          target.value = r[other] = value;
          target._colour?.();
          resize();
        }
        recalc();
        if (body.querySelector('[data-sync=pending]')) {
          status.textContent = 'Đang dịch Việt ↔ Anh…';
          apply.disabled = true;
        } else if (body.querySelector('[data-sync=failed]'))
          status.textContent = 'Chưa dịch được dòng đánh dấu. Bấm Dịch lại.';
        $('[data-act=retryPair]').hidden = !body.querySelector('[data-sync=failed]');
      },
    );
    t.style.height = '1px';
    t.style.height = t.scrollHeight + 2 + 'px';
    recalc();
    status.textContent = 'Đang dịch Việt ↔ Anh…';
    apply.disabled = true;
  };
  resize();
  recalc();
  jumpTo(0);
  paintTokens();
  $('[data-act=retryPair]').hidden = true;
  retryPairs();
}
function jumpTo(i) {
  const b = $('.readBody'),
    row = i === 0 ? null : i === 1 ? b.querySelector('.lang-ref') : b.querySelectorAll('.lang-shot')[i - 2];
  b.querySelectorAll('.targetBeat').forEach((e) => e.classList.remove('targetBeat'));
  if (row) row.classList.add('targetBeat');
  b.scrollTop = row ? b.scrollTop + row.getBoundingClientRect().top - b.getBoundingClientRect().top - 1 : 0;
  dialog.querySelectorAll('.jumpList button').forEach((x, n) => x.classList.toggle('activeJump', n === i));
}
// Sends every line whose other language is still behind.
function retryPairs() {
  reading.forEach((r, i) => {
    if (r.edited)
      $('.readRow[data-index="' + i + '"] [data-col=' + r.edited + ']').dispatchEvent(
        new Event('input', { bubbles: true }),
      );
  });
}
function readerAction(a, s) {
  if (a === 'retryPair') {
    retryPairs();
    return true;
  }
  if (a === 'jump') {
    jumpTo(+s);
    return true;
  }
  if (a === 'copy') {
    const value = readText(s);
    (async () => {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const field = document.createElement('textarea');
        field.value = value;
        dialog.append(field);
        field.select();
        let ok = document.execCommand('copy');
        field.remove();
        if (!ok) {
          $('#translateStatus').textContent = 'Trình duyệt chặn sao chép. Hãy tải tệp song ngữ.';
          return;
        }
      }
      if ($('#translateStatus'))
        $('#translateStatus').textContent = 'Đã sao chép ' + (s === 'en' ? 'prompt tiếng Anh' : 'bản Việt');
    })();
    return true;
  }
  if (a === 'both') {
    const file = document.createElement('a');
    file.download = 'Hook-' + num(state.h) + '-' + activeKey() + '-EN-VI.md';
    file.href = URL.createObjectURL(
      new Blob(
        ['# ' + stamp(draft) + '\n\n## English\n\n' + readText('en') + '\n\n## Tiếng Việt\n\n' + readText('vi') + '\n'],
        { type: 'text/markdown;charset=utf-8' },
      ),
    );
    file.click();
    setTimeout(() => URL.revokeObjectURL(file.href), 1000);
    return true;
  }
  if (a === 'applyPair' || a === 'editLarge') {
    if ($('[data-act=applyPair]').disabled) {
      $('#translateStatus').textContent = 'Kiểm tra phần trống hoặc shot đã khóa.';
      return true;
    }
    draft.prompt = readText('en');
    draft.parallel = reading.map((r) => ({ ...r }));
    reconcileOrder(draft, readingOrder);
    dialog.close();
    render(false);
    if (a === 'editLarge') editRequest();
    else toast('Đã áp dụng bản song ngữ vào nháp');
    return true;
  }
  return false;
}
