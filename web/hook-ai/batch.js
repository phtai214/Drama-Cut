state.tab ??= 'video';
const busy = (j) => ['wait', 'running'].includes(j.status);
const jobFor = (i, k) => state.jobs.findLast((j) => j.h === i && j.k === k);
const kindName = (k) => (k === 'video' ? 'video' : ['sheet nhân vật', 'sheet thứ hai', 'bối cảnh', 'khung đầu'][+k[2]]);
const statusMsg = (j) =>
  j?.status === 'failed'
    ? 'Lỗi'
    : j?.live && j.status === 'done'
      ? 'Higgsfield'
      : !j
        ? 'Chưa chạy'
        : { done: 'Hoàn tất', wait: 'Đang chờ', running: 'Đang xử lý', stopped: 'Đã dừng', hold: 'Đã lưu riêng' }[
            j.status
          ];
function renderBoard() {
  const k = state.tab,
    panes = panePositions();
  $('main').innerHTML =
    head() +
    '<section class="front batch"><div class="bar"><div><h1>Xưởng đa luồng</h1><p>Chạy nhiều hook cùng lúc. Cấu hình và lịch sử của mỗi hook được lưu riêng.</p></div><div class="row"><label class="row"><span class="muted">Chạy cùng lúc</span><select id="parallel">' +
    opts([1, 2, 3, 4, 5, 6], state.parallel) +
    '</select></label>' +
    btn('Tạo ' + kindName(k) + ' · ' + state.group.length, 'batchRun', 'layers', 'primary') +
    '</div></div>' +
    '<div class="bar tabs"><div class="row">' +
    ['video', 'im0', 'im1', 'im2', 'im3']
      .map((x, i) =>
        btn(
          ['Video', 'Nhân vật 1', 'Nhân vật 2', 'Bối cảnh', 'Khung đầu'][i],
          'tab:' + i,
          i === 0 ? 'clapperboard' : i === 1 ? 'user-round' : i === 2 ? 'feather' : i === 3 ? 'mountain' : 'image',
          x === k ? 'active' : 'ghost',
        ),
      )
      .join('') +
    '</div><div class="row">' +
    btn('Chọn đủ ref', 'pickReady', 'circle-check-big', 'mini enabled', 'Chọn các hook đã đủ ref và chưa có kết quả') +
    btn(state.group.length === state.count ? 'Bỏ chọn tất cả' : 'Chọn tất cả', 'all', 'list-checks', 'ghost mini') +
    btn('Hàng đợi', 'queue', 'list-video', 'mini') +
    '</div></div>' +
    '<div class="boardGrid">' +
    visibleIds()
      .map((i) => within(i, () => filmCard(i, k)))
      .join('') +
    '</div></section>';
  boardTools();
  hydrateTiles();
  updatePrices();
  refresh();
  restorePanes(panes);
  paintTabRuns();
  save();
  checkBoard();
}
function refreshJobs(j) {
  save();
  flowHeader();
  paintJob();
  redrawMeters();
  if (step === 5) paintTabRuns();
  // A finished image is also a new reference on the cards of the other tabs.
  if (step !== 5 || !$('#job' + j.h) || (state.tab !== j.k && j.status !== 'done')) return;
  if (busy(j) && state.tab === j.k && $('#job' + j.h).dataset.run === runKey(j)) return;
  redrawCard(j.h);
  if (j.status === 'done' && state.tab === j.k) $('#job' + j.h).classList.add('justDone');
  settleCards();
  redrawMeters();
}
let plans = [];
async function planBatch(ids) {
  const k = state.tab,
    film = state.film,
    free = ids.filter((i) => !busy(jobFor(i, k) || {}));
  if (!free.length) return toast('Chọn một hook chưa chạy.');
  const all = free.map((h) =>
    within(h, () => {
      const snapshot = structuredClone(forHook(h, k));
      if (k === 'im3') updateOpeningRefs(snapshot);
      return { h, k, snapshot, base: snapshot.n, refs: mappedTiles(snapshot), title: sel('script').title };
    }),
  );
  await loadRefs(all.flatMap((p) => p.refs)).catch(() => {});
  if (step !== 5 || state.tab !== k || state.film !== film || dialog.open) return;
  // One unfinished hook must not hold back the others.
  for (const p of all) {
    p.issue = within(p.h, () => refIssue(p.snapshot, k));
    p.missing = within(p.h, () => missingRoles(p.snapshot, k).map((a) => guideNames(sel('script'))[a]));
  }
  plans = all.filter((p) => !p.issue);
  const held = all.filter((p) => p.issue);
  modal(
    'Duyệt ' + kindName(k) + ' · ' + plans.length + ' hook',
    '<div class="stack">' +
      (plans.length ? tag('Tối đa ' + state.parallel + ' luồng', 'layers', 'green') : '') +
      plans.map(planRow).join('') +
      (held.length
        ? '<div class="heldPlans"><b>Chưa chạy được · ' +
          held.length +
          ' hook</b>' +
          held
            .map(
              (p) =>
                '<div class="bar"><span><b>Hook ' +
                num(p.h) +
                '</b><small>' +
                esc(p.issue) +
                '</small></span>' +
                btn('Sửa', 'open:' + p.h, 'pencil', 'mini') +
                '</div>',
            )
            .join('') +
          '</div>'
        : '') +
      '<div class="batchBill stack" id="batchBill">' +
      (plans.length
        ? '<small>Gửi các tệp và prompt đã chọn đến thư viện Higgsfield để lấy giá từng hook. Chỉ chạy sau khi anh xác nhận tổng credit.</small>'
        : '') +
      '<div class="bar">' +
      btn(plans.length ? 'Hủy' : 'Đóng', 'close') +
      (plans.length ? btn('Gửi ref & kiểm tra giá', 'prepareBatch', 'cloud-upload', 'primary') : '') +
      '</div></div></div>',
    true,
  );
  hydrateTiles();
}
function planRow({ h, k, snapshot: v, title, refs, missing }) {
  return (
    '<div class="batchRow"><div class="bar"><b>Hook ' +
    num(h) +
    ' · ' +
    esc(title) +
    '</b><small id="price-' +
    h +
    '"></small>' +
    btn('Sửa', 'open:' + h, 'pencil', 'mini') +
    '</div><small>' +
    esc(stamp(v, k)) +
    ' · V' +
    v.n +
    '</small>' +
    (missing.length ? '<div class="planMissing gold">Còn thiếu ' + esc(missing.join(', ')) + '</div>' : '') +
    '<div class="confirmTiles">' +
    refs.map((t) => imageTag(t)).join('') +
    '</div>' +
    (k === 'video' ? clipSummary(v) : '') +
    '<details><summary>Xem prompt</summary><pre>' +
    esc(v.prompt) +
    '</pre></details></div>'
  );
}
const quoteLanes = 3;
async function prepareBatch() {
  const bill = $('#batchBill'),
    list = plans;
  if (!bill || !dialog.open || !list.length) return;
  bill.innerHTML = '<small role="status">Đang gửi ref và lấy giá…</small>';
  const valid = () => dialog.open && bill.isConnected && list === plans,
    waiting = [...list];
  let done = 0;
  async function lane() {
    for (let plan = waiting.shift(); plan && valid(); plan = waiting.shift()) {
      const { h, k, snapshot: v, refs } = plan,
        line = $('#price-' + h);
      line.className = '';
      line.textContent = 'Đang lấy giá…';
      delete plan.quote;
      try {
        const problem = within(h, () => refIssue(v, k));
        if (problem) throw Error(problem);
        const q = (plan.quote = await within(h, () => quoteInputs(v, k, refs)));
        line.textContent =
          money(q.cost) + ' cr' + (q.cost === 0 ? ' · Miễn phí' : q.discount ? ' · Giảm ' + q.discount + '%' : '');
      } catch (e) {
        line.className = 'gold';
        line.textContent = e.name === 'Error' ? e.message : 'Chưa lấy được giá. Chưa gen.';
      }
      if (valid()) bill.firstChild.textContent = 'Đã kiểm tra ' + ++done + ' / ' + list.length + ' hook…';
    }
  }
  await Promise.all(Array.from({ length: quoteLanes }, lane));
  if (!valid()) return;
  const priced = list.filter((p) => p.quote),
    skipped = list.length - priced.length,
    total = priced.reduce((n, p) => n + p.quote.cost, 0),
    insufficient = meters[2] && !meters[2].snapshot && meters[2].credits < total;
  bill.innerHTML =
    (priced.length
      ? '<b>Tổng cộng · ' +
        money(total) +
        ' cr · ' +
        priced.length +
        ' hook</b><small>' +
        (skipped ? 'Bỏ qua ' + skipped + ' hook chưa lấy được giá. ' : '') +
        'Giá được kiểm tra lại trước từng lượt. Nếu đổi giá, hook đó sẽ dừng. Giữ tab mở cho đến khi gửi xong.</small>'
      : '<b>Chưa lấy được giá</b><small>Kiểm tra kết nối Higgsfield rồi thử lại. Chưa gen.</small>') +
    '<div class="bar">' +
    btn('Hủy', 'close') +
    (skipped ? btn('Lấy giá lại', 'prepareBatch', 'refresh-cw') : '') +
    (!priced.length
      ? ''
      : insufficient
        ? tag('Số dư không đủ')
        : btn('Xác nhận gen · ' + money(total) + ' cr', 'confirmBatch', 'zap', 'primary')) +
    '</div>';
  refresh();
}
const queued = new Map();
function startBatch() {
  const list = plans.filter((p) => p.quote);
  if (
    !dialog.open ||
    !$('#batchBill [data-act=confirmBatch]') ||
    !list.length ||
    list.some((p) => busy(jobFor(p.h, p.k) || {}))
  )
    return;
  for (const plan of list) {
    const { h, k, base, snapshot, quote } = plan;
    const j = { h, k, base, snapshot, price: quote.cost, status: 'wait', since: Date.now(), live: true };
    queued.set(j, plan);
    state.jobs.push(j);
  }
  plans = [];
  dialog.close();
  renderBoard();
  pump();
}
function pump() {
  let free = state.parallel - state.jobs.filter((j) => busy(j) && !queued.has(j)).length,
    spent = 0;
  for (const [j, p] of queued) {
    if (free-- <= 0) break;
    queued.delete(j);
    j.held = p.quote.cost;
    spent += j.held;
    sendPlan(j, p);
  }
  spendCredit(spent);
}
async function sendPlan(j, p) {
  let q = p.quote;
  if (Date.now() - q.at >= 50000) {
    try {
      q = await within(p.h, () => quoteInputs(p.snapshot, p.k, p.refs));
    } catch {
      settleSpend(j, false);
      setFail(j, 'price');
      jobUpdate(j);
      return;
    }
    if (q.cost !== j.price) {
      settleSpend(j, false);
      setFail(j, 'changed');
      jobUpdate(j);
      return;
    }
  }
  await submitJob(j, q);
}
function boardAction(a, i) {
  let k = state.tab;
  switch (a) {
    case 'playCard': {
      let el = $('#job' + i + ' video');
      el.controls = true;
      el.parentNode.classList.add('playing');
      el.onended = () => {
        el.controls = false;
        el.parentNode.classList.remove('playing');
        el.load();
      };
      el.play().catch(() => toast('Không phát được video. Hãy thử tải MP4.'));
      break;
    }
    case 'tab':
      state.tab = ['video', 'im0', 'im1', 'im2', 'im3'][i];
      render();
      break;
    case 'open':
      dialog.close();
      state.h = i;
      state.a = k === 'video' ? 0 : +k[2];
      go(k === 'video' ? 4 : 3);
      break;
    case 'cardRef': {
      const h = Math.floor(i / 10),
        a = i % 10;
      state.h = h;
      state.a = a < 4 ? a : k === 'video' ? 0 : +k[2];
      go(a < 4 || k !== 'video' ? 3 : 4);
      break;
    }
    case 'freeRefs':
      releaseRefs(i);
      break;
    case 'pickReady':
      pickReady();
      break;
    case 'again':
      planBatch([i]);
      break;
    case 'batchRun':
      planBatch(selectedVisible());
      break;
    case 'prepareBatch':
      prepareBatch();
      break;
    case 'confirmBatch':
      startBatch();
      break;
    case 'stop': {
      let j = jobFor(i, k);
      if (j && queued.delete(j)) {
        j.status = 'stopped';
        delete j.snapshot;
        refreshJobs(j);
        pump();
      }
      break;
    }
    case 'queue':
      queueList();
      break;
    case 'dl':
      within(i, () => {
        step = k === 'video' ? 4 : 3;
        let prev = state.a;
        if (step === 3) state.a = +k[2];
        try {
          download(sel(k));
        } finally {
          state.a = prev;
          step = 5;
        }
      });
      break;
  }
}
