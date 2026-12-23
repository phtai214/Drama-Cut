'use strict';
// Reads one account's limits. "Out" means the next request will be refused, "low" is only a heads-up.
function quotaState(m, { credit = false, alertPct = 15, alertCr = 200, now = Date.now() } = {}) {
  if (!m) return { out: false, low: false, until: null, left: null };
  if (credit) {
    const left = Number(m.credits);
    return { out: left <= 0, low: left > 0 && left <= alertCr, until: null, left };
  }
  // A window whose reset time has passed is open again, even before the next reading.
  const live = (m.rows || []).filter((r) => !(r.left <= 0 && r.resets && r.resets <= now));
  const empty = live.filter((r) => r.left <= 0);
  const paid = Number(m.credits) > 0;
  const lows = live.filter((r) => r.left > 0 && r.left <= alertPct);
  return {
    out: empty.length > 0 && !paid,
    paid: empty.length > 0 && paid,
    low: lows.length > 0,
    until: empty.length && empty.every((r) => r.resets) ? Math.max(...empty.map((r) => r.resets)) : null,
    left: live.length ? Math.min(...live.map((r) => r.left)) : null,
    tight: empty[0] || lows.sort((a, b) => a.left - b.left)[0] || null,
  };
}
function quotaWarning(q, credit) {
  if (q.out) return credit ? 'Đã hết credit' : 'Đã hết hạn mức';
  if (q.paid) return 'Hết hạn mức gói · Đang dùng credit';
  if (q.low) return credit ? 'Sắp hết credit' : 'Hạn mức sắp hết';
  return '';
}
if (typeof module !== 'undefined') module.exports = { quotaState, quotaWarning };

const writerAccount = (name) => +name.startsWith('Gemini');
function backTime(t) {
  if (!t) return '';
  const min = Math.max(1, Math.ceil((t - Date.now()) / 60000));
  const wait = min < 60 ? min + ' phút' : min < 1440 ? Math.floor(min / 60) + ' giờ ' + (min % 60) + ' phút' : '';
  return 'Mở lại ' + clock(t) + (wait ? ' (còn ' + wait + ')' : '');
}
// Each writer picker shows the same note, so an exhausted account is visible before anything is sent.
const quotaSlots = {
  draft: [() => draft.writer, (name) => ((draft.writer = name), (draft.writerPicked = true), render(false))],
  idea: [
    () => ideaWriter().writer,
    (name) => {
      state.film.ideaWriter = { writer: name, effort: 'medium' };
      if ($('#ideasInfo')) {
        $('#ideasInfo').textContent = 'Gửi ghi chú phim và ý tưởng cũ cho ' + name + ' · Một lượt văn bản.';
        paintQuotaNotes();
      } else render(false);
    },
  ],
  prompt: [() => $('#promptWriter')?.value, (name) => pickWriter('#promptWriter', name)],
  redo: [() => $('#engine')?.value, (name) => pickWriter('#engine', name)],
};
function pickWriter(id, name) {
  const el = $(id);
  el.value = name;
  (el.onchange || el.oninput)?.call(el);
  paintQuotaNotes();
}
const quotaNote = (slot) => '<div class="quotaNote" data-quota="' + slot + '" role="status" hidden></div>';
function paintQuotaNotes() {
  let changed = false;
  for (const el of document.querySelectorAll('[data-quota]')) {
    const name = quotaSlots[el.dataset.quota][0]();
    const i = name ? writerAccount(name) : -1,
      q = i < 0 ? {} : meter(i),
      other = i ? 'GPT-6.3 Astra' : 'Gemini 4 Neon';
    el.hidden = !q.out;
    const html = !q.out
      ? ''
      : '<span>' +
        ico('triangle-alert') +
        '<span><b>' +
        (i ? 'Gemini' : 'ChatGPT') +
        ' đã hết hạn mức</b><small>' +
        esc(backTime(q.until)) +
        '</small></span></span>' +
        (meter(1 - i).m && !meter(1 - i).out ? btn('Đổi sang ' + other, 'swapWriter:' + el.dataset.quota, 'repeat-2', 'mini enabled') : '');
    // Skip identical markup so the periodic refresh never steals focus.
    if (el.dataset.html === html) continue;
    el.dataset.html = html;
    el.innerHTML = html;
    changed = true;
  }
  if (changed) refresh();
}
// Price and balance beside the button that spends them.
function paintCreateHint() {
  const hint = $('.controls .uploadHint');
  if (!hint) return;
  const wallet = currentMeters()[2]?.credits,
    { cost, checking: waiting } = estimate(draft, activeKey()),
    short = cost != null && wallet != null && wallet < cost;
  const box = (cls, label, value) => '<span class="' + cls + '">' + label + '<b>' + value + ' cr</b></span>';
  const html =
    cost == null
      ? '<small>' +
        (meter(2).out
          ? 'Đã hết credit Higgsfield · Nạp thêm trước khi tạo'
          : waiting
            ? 'Đang lấy giá Higgsfield…'
            : 'Gửi prompt và ref đến Higgsfield · Dùng credit khi tạo') +
        '</small>'
      : '<span class="creditLine' +
        (short ? ' short' : '') +
        '">' +
        box('spend', 'Lần này tốn', money(cost)) +
        (wallet == null
          ? ''
          : short
            ? box('left', 'Chỉ còn', money(wallet))
            : box('left', 'Còn lại', money(wallet - cost))) +
        '</span>' +
        (short
          ? '<small>Không đủ credit. Nạp thêm hoặc chọn model rẻ hơn.</small>'
          : '');
  if (hint.dataset.html !== html) {
    hint.dataset.html = html;
    hint.innerHTML = html;
  }
  hint.classList.toggle('red', meter(2).out || short);
}
function quotaAct(a, slot) {
  if (a !== 'swapWriter') return false;
  const [read, write] = quotaSlots[slot],
    name = writerAccount(read()) ? 'GPT-6.3 Astra' : 'Gemini 4 Neon';
  write(name);
  save();
  toast('Đã đổi sang ' + name);
  return true;
}
