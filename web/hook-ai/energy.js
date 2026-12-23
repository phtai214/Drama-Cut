'use strict';
const hosted = true;
let meters = [null, null, null],
  checking = false;
const money = (n) => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 6 });
const clock = (t) =>
  new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const sourceNames = ['ChatGPT · Codex', 'Gemini · Antigravity', 'Higgsfield'];
const symbols = ['openai', 'gemini-color', 'higgsfield'];
const quoteSet = new Map(),
  fetching = new Set();
const readLocal = async (path) =>
  (await fetch('/api/hook-ai' + path, { headers: { 'X-Hook-Lab': 'studio' }, cache: 'no-store' })).json();
state.alertPct ??= 15;
state.alertCr ??= 200;
const currentMeters = () => meters;
function meter(i) {
  let m = currentMeters()[i],
    hf = i === 2,
    credits = m?.credits;
  const rows = [...(m?.rows || [])].sort(
      (a, b) =>
        Number(b.minutes === 300 || b.label?.endsWith('5 giờ')) -
        Number(a.minutes === 300 || a.label?.endsWith('5 giờ')),
    ),
    q = quotaState(m, { credit: hf, alertPct: state.alertPct, alertCr: state.alertCr });
  const pct = hf
    ? m
      ? Math.min(100, (100 * credits) / Math.max(1, state.baseline || credits))
      : null
    : q.out
      ? 0
      : (rows[0]?.left ?? m?.percent);
  let amount = !m ? '—' : hf ? money(credits) + ' cr' : money(pct) + '%';
  let time = !m
    ? checking
      ? 'Đang kiểm tra…'
      : 'Chưa có dữ liệu'
    : (m.snapshot ? 'Bản ghi ' : 'Đã đọc ') + clock(m.at);
  const warning = quotaWarning(q, hf),
    { out, low, until } = q;
  const hint = hf
    ? m
      ? 'Số dư chung · Mốc ' + money(state.baseline || credits) + ' cr'
      : 'Cần Higgsfield CLI'
    : m
      ? rows.map((x) => x.label + ' còn ' + money(x.left) + '%').join(' · ')
      : i
        ? 'Cần agy usage'
        : 'Cần Codex CLI';
  const track =
    '<span class="track ' +
    (pct == null ? 'empty' : '') +
    '"><i style="width:' +
    Math.max(0, Math.min(100, pct || 0)) +
    '%"></i></span>';
  return { m, warning, out, low: low || out || q.paid, until, rows, time, amount, hint, track };
}
function miniMeters() {
  return (
    '<button class="energy" data-act="connect" aria-label="Kết nối AI và hạn mức">' +
    symbols
      .map((x, i) => {
        let { warning, out, until, time, amount, hint, track } = meter(i);
        return (
          '<span class="cell c' +
          i +
          (out ? ' out' : '') +
          (aiUsing[i] ? ' using' : '') +
          '">' +
          logo(x) +
          '<span class="digits">' +
          amount +
          track +
          '</span>' +
          (warning ? '<i class="warnDot"></i>' : '') +
          '<span class="hint" role="tooltip"><b>' +
          sourceNames[i] +
          '</b>' +
          (warning ? '<strong>' + ico('triangle-alert') + warning + '</strong>' : '') +
          (until ? '<em>' + backTime(until) + '</em>' : '') +
          esc(hint) +
          '<small>' +
          time +
          '</small></span></span>'
        );
      })
      .join('') +
    (meters[2]?.snapshot && !checking ? '<span class="flag">Đã lưu</span>' : '') +
    ico('chevron-down') +
    '</button>'
  );
}
function connections() {
  logView.tab = 'quota';
  modal(
    'Kết nối AI',
    '<div class="stack energyPanel"><div class="usageTabs" role="tablist" aria-label="Kết nối AI">' +
      '<button role="tab" data-act="usageTab:quota" aria-controls="quotaTab" aria-selected="true">' +
      ico('gauge') +
      'Hạn mức tài khoản</button><button role="tab" data-act="usageTab:log" aria-controls="logTab" aria-selected="false">' +
      ico('history') +
      'Nhật ký sử dụng</button></div><div id="logTab" role="tabpanel" hidden></div>' +
      '<div id="quotaTab" role="tabpanel"><div class="bar"><b>Còn lại</b>' +
      btn(checking ? 'Đang đọc' : 'Làm mới', 'refreshUsage', 'refresh-cw', 'mini ghost') +
      '</div><section id="meterDetails">' +
      details() +
      '</section>' +
      '<div class="bar alertSettings"><div class="row">' +
      ico('bell') +
      'Báo khi còn</div><div class="row"><label><select id="lowPct">' +
      opts([5, 10, 15, 20, 25, 30], state.alertPct) +
      '</select> %</label><label><select id="lowCr">' +
      opts([20, 50, 100, 200, 500, 1000], state.alertCr) +
      '</select> cr</label></div></div>' +
      '<div class="defaults"><h3>Model mặc định</h3>' +
      state.prefs
        .map(
          (m, i) =>
            '<button class="pref" data-act="pref:' +
            i +
            '"><span>' +
            ['Phân tích phim', 'Đề xuất hook', 'Viết Super Prompt'][i] +
            '</span>' +
            wIcon(m) +
            '<b>' +
            m +
            '</b>' +
            effortBadge(state.efforts[i]) +
            ico('chevron-down') +
            '</button>',
        )
        .join('') +
      '</div><small>Tự làm mới mỗi phút và sau mỗi lượt AI. Mỗi nguồn có giờ cập nhật riêng.</small></div></div>',
  );
}
function details() {
  return symbols
    .map((x, i) => {
      let { m, warning, out, low, until, time, amount, hint, track, rows } = meter(i);
      let note =
        i === 2 || !m
          ? esc(hint) + (i === 2 ? freeSummary(m) : '')
          : rows
              .map((r) => esc(r.label) + ' · ' + money(r.left) + '%' + (r.resets ? ' ↻ ' + clock(r.resets) : ''))
              .join('<br>');
      return (
        '<div class="quota c' +
        i +
        (out ? ' out' : '') +
        '">' +
        logo(x) +
        '<div class="grow"><div class="bar"><b>' +
        sourceNames[i] +
        '</b>' +
        (low ? '<small class="' + (out ? 'red' : 'gold') + '">' + warning + '</small>' : '') +
        '<b class="amount">' +
        amount +
        '</b></div>' +
        track +
        (until ? '<small class="red">' + backTime(until) + '</small>' : '') +
        '<div class="bar"><small>' +
        note +
        (i !== 2 && m?.credits != null ? ' · ' + money(m.credits) + ' cr' : '') +
        '</small>' +
        '<small>' +
        time +
        '</small>' +
        '</div></div></div>'
      );
    })
    .join('');
}
function redrawMeters() {
  const el = $('.energy');
  // A running credit animation owns the meter until it ends.
  if (el && !rolling()) el.outerHTML = miniMeters();
  if (dialog.open && $('#meterDetails')) {
    $('#meterDetails').innerHTML = details();
    let b = $('[data-act=refreshUsage]');
    if (b) b.textContent = checking ? 'Đang đọc…' : 'Làm mới';
  }
  paintQuotaNotes();
  updatePrices();
  refresh();
}
async function readUsage() {
  if (!ready || checking) return;
  checking = true;
  redrawMeters();
  const before = [0, 1, 2].map((i) => meterValue(i));
  try {
    const list = await readLocal('/usage');
    meters = meters.map((m, i) => list?.[i] || (m ? { ...m, snapshot: true } : null));
    if (meters[2]) meters[2].credits = settledCredit(meters[2].credits);
    if (meters[2]) state.baseline = Math.max(state.baseline || 0, meters[2].credits);
  } catch {
    meters = meters.map((m) => (m ? { ...m, snapshot: true } : null));
  }
  checking = false;
  redrawMeters();
  flashChanges(before);
}
function energyAct(a) {
  switch (a) {
    case 'refreshUsage':
      readUsage();
      break;

    default:
      return false;
  }
  return true;
}
document.addEventListener('change', (e) => {
  let id = e.target.id;
  if (id === 'lowPct' || id === 'lowCr') {
    state[id === 'lowPct' ? 'alertPct' : 'alertCr'] = +e.target.value;
    save();
    redrawMeters();
  }
  if (['res', 'ratio', 'duration'].includes(e.target.dataset.field)) updatePrices();
});

const quoteId = (v, k) => (v.id === 'auto' ? (kind(k) === 'video' ? 'seedance_2_5' : 'nano_banana_3') : v.id);
const quoteKey = (v, k) => [kind(k), quoteId(v, k), v.res, v.ratio, v.duration || '', v.mode || 'refs'].join(':');
// The last listed price, even while a newer one is being read.
const knownCost = (v, k) => quoteSet.get(quoteKey(v, k))?.cost ?? 0;
function estimate(v, k) {
  const type = kind(k),
    id = quoteId(v, k),
    signature = quoteKey(v, k);
  const live = quoteSet.get(signature);
  if (v.id !== 'auto' && (k !== 'video' || modeOK(v))) {
    if (live && Date.now() - live.at < 10000) return live;
    if (!fetching.has(signature)) {
      const request = { type, id, ratio: v.ratio, res: v.res, duration: v.duration || '', mode: v.mode || 'refs' };
      fetching.add(signature);
      new Promise((resolve) => setTimeout(resolve, 120))
        .then(() => readLocal('/quote?' + new URLSearchParams(request)))
        .then((x) => {
          quoteSet.set(signature, { ...x, at: Date.now(), cost: x?.cost ?? null, live: !!x });
        })
        .catch(() => quoteSet.set(signature, { at: Date.now(), cost: null }))
        .finally(() => {
          fetching.delete(signature);
          updatePrices();
          refresh();
        });
    }
    return { cost: null, checking: true };
  }
  return { cost: null };
}
function summary(prices) {
  let cost = prices.every((x) => x.cost != null) ? prices.reduce((a, b) => a + b.cost, 0) : null;
  let wallet = currentMeters()[2]?.credits;
  let after = wallet != null && cost != null ? wallet - cost : null;
  const low = after != null && after <= state.alertCr;
  let title = prices.some((p) => p.checking) ? 'Đang báo giá…' : cost == null ? 'Chưa có báo giá' : money(cost) + ' cr';
  const origin = prices.every((p) => p.live) ? 'Higgsfield · Chưa kèm ref' : 'Higgsfield';
  let note =
    after == null
      ? prices.some((p) => p.checking)
        ? 'Đang đối chiếu…'
        : 'Kiểm tra lại khi đủ ảnh'
      : after < 0
        ? 'Thiếu ' + money(-after) + ' cr'
        : (low ? 'Sắp hết · ' : '') + 'Còn ' + money(after) + ' cr';
  return {
    cost,
    title,
    low,
    after,
    html:
      '<div class="priceBox"><div class="bar"><span class="row">' +
      ico('zap') +
      (prices.length > 1 ? 'Tổng dự kiến' : 'Dự kiến') +
      '</span><b>' +
      title +
      '</b></div><div class="bar"><small>' +
      origin +
      '</small><small class="' +
      (low ? 'gold' : '') +
      '">' +
      note +
      '</small></div></div>',
  };
}
function updatePrices() {
  if (ready && (step === 3 || step === 4)) paintCreateHint();
  if (!ready || step !== 5) return;
  const k = state.tab;
  const listed = [...document.querySelectorAll('[data-bill]')];
  for (let el of listed) {
    let n = +el.dataset.bill,
      price = estimate(forHook(n, k), k);
    el.textContent = price.cost == null ? 'Chưa rõ giá' : '≈ ' + money(price.cost) + ' cr';
  }
  if ($('#boardTotal'))
    $('#boardTotal').textContent = selectedVisible().length
      ? 'Dự kiến · ' + summary(selectedVisible().map((i) => estimate(forHook(i, k), k))).title
      : 'Chưa chọn hook';
}
setInterval(() => {
  if (!document.hidden) {
    readUsage();
    updatePrices();
  }
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) readUsage();
});

function sharedMeter(i) {
  let { amount, track, out, low, until, m, rows } = meter(i);
  return (
    '<div class="bar groupQuota c' +
    i +
    '"><small class="' +
    (out ? 'red' : low ? 'gold' : '') +
    '">' +
    (out
      ? 'Đã hết hạn mức · ' + backTime(until)
      : m
        ? 'Còn ' + amount + ' · ' + esc(rows[0]?.label)
        : 'Chưa có hạn mức') +
    '</small>' +
    track +
    '</div>'
  );
}
function modelCost(m) {
  return offerChip(m);
}
