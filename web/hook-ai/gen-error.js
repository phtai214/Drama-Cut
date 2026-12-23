'use strict';
// Says why a generation failed, what happened to the credits, and what to do next.
const failKinds = {
  nsfw: {
    title: 'Bộ lọc nội dung đã chặn cảnh này',
    why: 'Tool đã gửi đúng, nhưng Higgsfield đánh giá cảnh là nhạy cảm nên không tạo.',
    fix: 'Giảm cảnh thân mật rồi gen lại. Gen lại y nguyên nhiều khả năng vẫn bị chặn.',
  },
  failed: {
    title: 'Higgsfield tạo không thành công',
    why: 'Tác vụ đã được nhận nhưng model dừng giữa chừng.',
    fix: 'Gen lại một lần. Nếu vẫn lỗi, đổi model hoặc bớt ảnh ref.',
  },
  balance: {
    title: 'Không đủ credit',
    why: 'Số dư Higgsfield thấp hơn giá của lượt này.',
    fix: 'Giảm độ phân giải, số giây hoặc nạp thêm credit rồi gen lại.',
  },
  busy: {
    title: 'Đang có quá nhiều lượt gửi',
    why: 'Studio đã dùng hết số luồng gửi cùng lúc.',
    fix: 'Đợi một lượt xong rồi gen lại.',
  },
  changed: {
    title: 'Giá vừa thay đổi',
    why: 'Higgsfield báo giá mới nên Studio chưa gửi.',
    fix: 'Xem lại giá rồi gen lại.',
  },
  unknown: {
    title: 'Chưa rõ Higgsfield đã nhận chưa',
    why: 'Kết nối ngắt trước khi có mã tác vụ.',
    fix: 'Xem mục Assets trên Higgsfield trước. Chỉ gen lại khi chưa thấy video hoặc ảnh ở đó.',
  },
  network: {
    title: 'Mất kết nối khi theo dõi',
    why: 'Studio không đọc được trạng thái của tác vụ đã gửi.',
    fix: 'Bấm Kiểm tra lại trước. Tác vụ có thể vẫn đang chạy.',
  },
  mapping: {
    title: 'Ảnh ref và prompt chưa khớp',
    why: 'Số thẻ @image trong prompt khác số ảnh đã gắn.',
    fix: 'Kiểm tra ảnh ref và các thẻ @image rồi gen lại.',
  },
  clips: {
    title: 'Video ref chưa hợp lệ',
    why: 'Model không nhận số video hoặc loại video ref này.',
    fix: 'Bỏ bớt video ref hoặc đổi model.',
  },
  upload: {
    title: 'Không tải được ảnh ref lên',
    why: 'Higgsfield không nhận một ảnh ref.',
    fix: 'Thêm lại ảnh đó rồi gen lại.',
  },
  price: {
    title: 'Chưa lấy được giá',
    why: 'Model không nhận thiết lập hiện tại.',
    fix: 'Đổi độ phân giải, tỉ lệ hoặc số giây.',
  },
  cli: {
    title: 'Không gửi được tới Higgsfield',
    why: 'Lệnh Higgsfield trên máy báo lỗi.',
    fix: 'Kiểm tra mạng và đăng nhập Higgsfield rồi gen lại.',
  },
  local: { title: 'Chưa gửi được', why: '', fix: 'Sửa phần trên rồi gen lại.' },
  other: {
    title: 'Không tạo được',
    why: 'Kiểm tra model, ref và kết nối Higgsfield.',
    fix: 'Sửa thiết lập rồi gen lại.',
  },
};
const sensitiveCues = [
  [/\b(kiss\w*|lips?|making out)\b/i, 'hôn, môi sát nhau'],
  [/\b(drunk|tipsy|tipsiness|wine|alcohol)\b/i, 'rượu, say'],
  [/\b(lingerie|bikini|naked|nude|undress\w*|cleavage|underwear|shirtless)\b/i, 'trang phục hở'],
  [/\b(bed|thighs?|straddl\w*|seduc\w*|sensual|moan\w*)\b/i, 'động tác gợi cảm'],
  [/\b(blood\w*|gore|stab\w*|wound\w*|corpse)\b/i, 'máu, thương tích'],
];
const cuesIn = (prompt) => sensitiveCues.filter(([re]) => re.test(prompt || '')).map(([, name]) => name);
const failCode = (j) => (failKinds[j.code] ? j.code : j.id ? 'failed' : 'other');
const modelName = (id, k) => (id ? asName(lookupModel(id, kind(k))) : '');
const jobModel = (j) => j.model || j.snapshot?.id || state.sets[j.h + ':' + j.k]?.items?.[j.output - 1]?.id || '';
function setFail(j, code, x = {}) {
  j.status = 'failed';
  j.code = failKinds[code] ? code : 'other';
  j.detail = x.detail || '';
  j.reason = code === 'local' ? x.localIssue : failKinds[j.code].title;
  delete j.dismissed;
}
function refundTag(j) {
  if (['unknown', 'network'].includes(j.code)) return '';
  if (j.refunded > 0) return tag('Đã hoàn ' + money(j.refunded) + ' cr', 'undo-2', 'green');
  if (j.id && j.price != null) return tag('Chưa thấy hoàn ' + money(j.price) + ' cr', 'clock', 'gold');
  return tag('Chưa trừ credit', 'check', 'green');
}
function failCard(j) {
  const code = failCode(j),
    info = failKinds[code],
    video = j.k === 'video',
    cues = code === 'nsfw' ? cuesIn(j.snapshot?.prompt) : [],
    tried = [
      ...new Set(
        state.jobs
          .filter((x) => x.h === j.h && x.k === j.k && x.code === 'nsfw')
          .map((x) => modelName(jobModel(x), x.k)),
      ),
    ].filter(Boolean);
  const again = (primary) => btn('Gen lại', 'genAgain', 'rotate-ccw', primary ? 'primary' : 'mini enabled');
  return (
    '<section class="failCard jobInfo" role="alert"><div class="failTop"><span class="failIcon">' +
    ico(code === 'nsfw' ? 'shield-alert' : 'circle-alert') +
    '</span><div><h3>' +
    esc(info.title) +
    '</h3><small>' +
    [video ? 'Video' : 'Ảnh', modelName(jobModel(j), j.k), clock(j.since)].filter(Boolean).map(esc).join(' · ') +
    '</small></div>' +
    refundTag(j) +
    sq('x', 'dismissFail:' + state.jobs.indexOf(j), 'Ẩn thông báo') +
    '</div><dl><div><dt>Lý do</dt><dd>' +
    esc(code === 'local' ? j.reason : info.why) +
    (cues.length
      ? ' Higgsfield không nói rõ chi tiết. Trong prompt có: ' +
        cues.map((c) => '<mark>' + esc(c) + '</mark>').join(' ')
      : '') +
    '</dd></div><div><dt>Cách sửa</dt><dd>' +
    (tried.length > 1
      ? '<b>' + tried.map(esc).join('</b> và <b>') + '</b> đều chặn, nên đổi model ít tác dụng. '
      : '') +
    esc(info.fix) +
    '</dd></div></dl><div class="failActions">' +
    (code === 'nsfw'
      ? btn('Viết lại nhẹ hơn', 'softenGen', 'sparkles', 'primary') + again()
      : j.id && code === 'network'
        ? btn('Kiểm tra lại', 'retryStatus:' + state.jobs.indexOf(j), 'refresh-cw', 'primary') + again()
        : again(true)) +
    btn('Đổi model', 'models', 'layers', 'mini enabled') +
    (j.id || j.detail
      ? '<details><summary>Chi tiết kỹ thuật</summary><p>' +
        [j.detail, j.raw && 'Trạng thái ' + j.raw, j.id && 'Mã ' + j.id].filter(Boolean).map(esc).join('<br>') +
        '</p></details>'
      : '') +
    '</div></section>'
  );
}
// Asks for a scene that really is milder. It does not hide the same scene behind other words.
function softenGen() {
  editRequest();
  const box = $('#request');
  if (!box) return;
  box.value =
    'Làm cảnh nhẹ hơn thật sự để hợp mọi khán giả. Hai nhân vật trưởng thành giữ khoảng cách rõ, không hôn, không chạm môi, không vuốt mặt hay kéo cà vạt. Bỏ rượu và chi tiết say. Trang phục kín đáo, chỉnh tề. Giữ xung đột, cú lật, nhịp cắt và cảnh nối về phim bằng ánh mắt, hành động và sự cố bất ngờ.';
  box.dispatchEvent(new Event('input', { bubbles: true }));
  $('#aiWrite')?.focus();
}
// Refunds can arrive a little after the failure.
function watchRefund(j, waits = [15000, 60000, 240000]) {
  if (j.refunded > 0 || !waits.length) return;
  setTimeout(async () => {
    try {
      const x = await postHF('status', { id: j.id });
      if (x.refunded > 0) {
        j.refunded = x.refunded;
        creditReturned();
        jobUpdate(j);
        return;
      }
    } catch {
      /* Try again at the next interval. */
    }
    watchRefund(j, waits.slice(1));
  }, waits[0]);
}
// Failures saved before reasons were recorded are read once more.
async function explainOldFailures() {
  for (const j of state.jobs.filter((x) => x.status === 'failed' && x.id && !x.code).slice(-8)) {
    try {
      const x = await postHF('status', { id: j.id });
      if (x.state !== 'failed') continue;
      setFail(j, x.reason === 'nsfw' ? 'nsfw' : 'failed', x);
      j.raw = x.reason;
      j.refunded = x.refunded;
      jobUpdate(j);
    } catch {
      return;
    }
  }
}
function failAction(a, s) {
  if (a === 'softenGen') softenGen();
  else if (a === 'genAgain') {
    const b = $('[data-act=regen]');
    if (b?.disabled) toast(inputIssue(draft, activeKey()) || 'Kiểm tra ref và thiết lập rồi gen lại.');
    else b?.click();
  } else if (a === 'dismissFail') {
    state.jobs[+s].dismissed = true;
    save();
    $('.failCard')?.remove();
  } else return false;
  return true;
}
function queueList() {
  const row = (j) => {
    const id = jobModel(j),
      failed = j.status === 'failed' || j.status === 'stopped';
    return (
      '<li class="' +
      (failed ? 'bad' : busy(j) ? 'live' : '') +
      '">' +
      emblem(lookupModel(id, kind(j.k)) || { id }) +
      '<div class="queueName"><b>Hook ' +
      num(j.h) +
      ' · ' +
      kindName(j.k) +
      '</b><small>' +
      esc(modelName(id, j.k) || 'Higgsfield') +
      '</small></div><span class="queueVersion">V' +
      j.base +
      (j.output ? ' → V' + j.output : '') +
      '</span><span class="queueState">' +
      (busy(j)
        ? '<span class="taskSpin"></span>Đang chạy'
        : failed
          ? ico('circle-alert') + 'Lỗi'
          : ico('check') + 'Xong') +
      '</span><b class="queueCost">' +
      (j.price == null ? '—' : j.refunded > 0 ? '<s>' + money(j.price) + ' cr</s>' : money(j.price) + ' cr') +
      '</b>' +
      (failed
        ? '<p>' +
          esc(j.reason || '') +
          (j.refunded > 0 ? ' · Đã hoàn ' + money(j.refunded) + ' cr' : '') +
          (j.id ? btn('Kiểm tra lại', 'retryStatus:' + state.jobs.indexOf(j), 'refresh-cw', 'mini') : '') +
          '</p>'
        : '') +
      '</li>'
    );
  };
  modal(
    'Hàng đợi',
    state.jobs.length
      ? '<ol class="queueList">' + [...state.jobs].reverse().map(row).join('') + '</ol>'
      : '<p>Chưa có tác vụ. Chọn hook để tạo phiên bản mới.</p>',
  );
}
