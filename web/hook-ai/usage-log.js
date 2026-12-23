'use strict';
// The history tab beside the account limits: what ran, with which model, and what it used.
const taskNames = {
  analysis: ['Phân tích phim', 'scan-line'],
  ideas: ['Đề xuất ý tưởng', 'lightbulb'],
  script: ['Viết kịch bản', 'clapperboard'],
  rewrite: ['Viết lại, thêm beat', 'pencil'],
  frames: ['Trích khung', 'scan-face'],
  prompt: ['Viết lại prompt', 'wand-sparkles'],
  translate: ['Dịch Việt · Anh', 'languages'],
  image: ['Tạo ảnh', 'image'],
  video: ['Tạo video', 'video'],
};
const logRanges = [
  ['1', 'Hôm nay'],
  ['7', '7 ngày'],
  ['30', '30 ngày'],
  ['0', 'Tất cả'],
];
const logKinds = [
  ['all', 'Tất cả', Object.keys(taskNames)],
  ['analysis', 'Phân tích phim', ['analysis']],
  ['ideas', 'Ý tưởng', ['ideas']],
  ['script', 'Kịch bản', ['script', 'rewrite']],
  ['frames', 'Trích khung', ['frames']],
  ['prompt', 'Prompt & dịch', ['prompt', 'translate']],
  ['image', 'Ảnh', ['image']],
  ['video', 'Video', ['video']],
];
const logView = { tab: 'quota', range: '7', kind: 'all', unit: 'tokens', shown: 30, rows: null };
const familyOf = (engine) => (/^GPT/.test(engine) ? 'gpt' : 'gemini');
function logRows(data) {
  const text = data.text.map((x) => ({
    ...x,
    model: x.engine,
    label: x.engine,
    family: familyOf(x.engine),
    tokens: x.tokens?.total || 0,
    parts: x.tokens,
    cost: 0,
  }));
  const media = data.media.map((x) => {
    const j = state.jobs.find((job) => job.id === x.id);
    return {
      ...x,
      task: x.kind,
      label: x.display || modelName(x.model, x.kind) || x.model,
      film: x.film || (j && state.film?.name) || '',
      name: x.name || (j ? 'Hook ' + num(j.h) + ' · ' + kindName(j.k) : ''),
      tokens: 0,
      cost: Math.max(0, +((x.price || 0) - (x.refunded || 0)).toFixed(6)),
    };
  });
  return [...text, ...media].filter((r) => taskNames[r.task]).sort((a, b) => b.at - a.at);
}
function startOfDay(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d;
}
function logSince(range, now = Date.now()) {
  if (range === '0') return 0;
  const d = startOfDay(now);
  d.setDate(d.getDate() - (range - 1));
  return d.getTime();
}
const sumOf = (rows, k) => +rows.reduce((n, r) => n + (r[k] || 0), 0).toFixed(6);
const percentOf = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const logMark = (r) =>
  r.kind === 'text'
    ? '<span class="emblem">' + wIcon(r.model || '') + '</span>'
    : emblem(lookupModel(r.model, r.kind) || { id: r.model });
const logChips = (list, value, act) =>
  '<div class="logChips" role="group">' +
  list
    .map(
      ([k, name, count]) =>
        '<button data-act="' +
        act +
        ':' +
        k +
        '" aria-pressed="' +
        (k === value) +
        '">' +
        name +
        (Number.isFinite(count) ? '<i>' + count + '</i>' : '') +
        '</button>',
    )
    .join('') +
  '</div>';
const signed = (kind, text) => '<b class="signed ' + kind + '">' + text + '</b>';
function logEntry(r) {
  const label =
    r.state === 'failed'
      ? r.reason === 'nsfw'
        ? 'Bị chặn nội dung'
        : 'Lỗi'
      : { stopped: 'Đã dừng', running: 'Đang chạy' }[r.state] || '';
  const tokens = r.parts
    ? 'title="' +
      ['Gửi lên ' + money(r.parts.input + (r.parts.cached || 0)), 'AI trả về ' + money(r.parts.output)].join(' · ') +
      ' token"'
    : '';
  return (
    '<li>' +
    logMark(r) +
    '<div><strong>' +
    taskNames[r.task][0] +
    (label ? '<em class="' + r.state + '">' + label + '</em>' : '') +
    '</strong><small>' +
    esc([r.label, r.name, r.film].filter(Boolean).join(' · ')) +
    '</small></div><span class="used" ' +
    tokens +
    '>' +
    (r.tokens ? signed('token', '−' + countLabel(r.tokens) + ' token') : '') +
    (r.price ? signed('minus', '−' + money(r.price) + ' cr') : '') +
    (r.refunded ? signed('plus', '+' + money(r.refunded) + ' cr') : '') +
    (r.tokens || r.price ? '' : '<small>Không có số</small>') +
    '</span><time>' +
    new Date(r.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    '</time></li>'
  );
}
function dayName(t) {
  const back = Math.round((startOfDay(Date.now()) - startOfDay(t)) / 86400000);
  const date = new Date(t).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return (['Hôm nay', 'Hôm qua'][back] ? ['Hôm nay', 'Hôm qua'][back] + ' · ' : '') + date;
}
// One heading per day, with that day's totals for the chosen task.
function logDays(list) {
  const days = Map.groupBy(list, (r) => startOfDay(r.at).getTime());
  let left = logView.shown;
  return [...days]
    .map(([day, rows]) => {
      if (left <= 0) return '';
      const part = rows.slice(0, left),
        tokens = sumOf(rows, 'tokens'),
        cost = sumOf(rows, 'cost');
      left -= part.length;
      return (
        '<section><h4><span>' +
        dayName(day) +
        '</span><small>' +
        [rows.length + ' lượt', tokens && countLabel(tokens) + ' token', cost && money(cost) + ' cr']
          .filter(Boolean)
          .join(' · ') +
        '</small></h4><ol class="logList">' +
        part.map(logEntry).join('') +
        '</ol></section>'
      );
    })
    .join('');
}
function logPanel() {
  if (logView.failed && !logView.rows)
    return (
      '<p class="logEmpty">Không đọc được nhật ký.</p>' + btn('Thử lại', 'usageTab:log', 'refresh-cw', 'mini enabled')
    );
  if (!logView.rows) return '<p class="logEmpty" role="status"><span class="taskSpin"></span>Đang đọc nhật ký…</p>';
  const inRange = logView.rows.filter((r) => r.at >= logSince(logView.range)),
    kinds = logKinds
      .map(([k, name, tasks]) => [k, name, inRange.filter((r) => tasks.includes(r.task)).length])
      .filter(([k, , n]) => n || k === 'all' || k === logView.kind),
    wanted = logKinds.find(([k]) => k === logView.kind)[2],
    list = inRange.filter((r) => wanted.includes(r.task)),
    noGpt = !logView.rows.some((r) => r.family === 'gpt' && r.tokens);
  return (
    '<div class="bar logTop">' +
    logChips(logRanges, logView.range, 'logRange') +
    (logView.loading ? '<small role="status"><span class="taskSpin"></span>Đang cập nhật từ Higgsfield</small>' : '') +
    '</div>' +
    logTiles(inRange) +
    timeChart(inRange) +
    '<div class="taskCharts">' +
    tokenTasks(inRange) +
    creditModels(inRange) +
    '</div><div class="bar logHead"><h3>Lịch sử</h3>' +
    logChips(kinds, logView.kind, 'logKind') +
    '</div>' +
    (list.length ? '<div class="logDays">' + logDays(list) + '</div>' : '<p class="logEmpty">Chưa có lượt nào.</p>') +
    (list.length > logView.shown
      ? btn('Xem thêm ' + (list.length - logView.shown), 'logMore', 'chevron-down', 'mini enabled')
      : '') +
    (noGpt ? '<small class="logNote">GPT bắt đầu ghi token từ lượt chạy tiếp theo.</small>' : '')
  );
}
function paintUsageTab() {
  const log = logView.tab === 'log',
    panel = $('.energyPanel');
  if (!panel) return;
  panel
    .querySelectorAll('[role=tab]')
    .forEach((b) => b.setAttribute('aria-selected', b.dataset.act === 'usageTab:' + logView.tab));
  dialog.classList.toggle('logOpen', log);
  $('#quotaTab').hidden = log;
  $('#logTab').hidden = !log;
  if (log) $('#logTab').innerHTML = logPanel();
  refresh();
}
// What this machine already knows shows at once. The latest results and refunds follow.
async function loadLog() {
  if (logView.loading) return;
  logView.loading = true;
  logView.failed = false;
  try {
    let data = await readLocal('/usage-log');
    logView.rows = logRows(data);
    if (!data.fresh) {
      if (logView.tab === 'log') paintUsageTab();
      data = await readLocal('/usage-log?fresh=1');
      logView.rows = logRows(data);
    }
  } catch {
    logView.failed = true;
  }
  logView.loading = false;
  if (logView.tab === 'log') paintUsageTab();
}
function openUsageTab(tab) {
  logView.tab = tab;
  if (tab === 'log') loadLog();
  paintUsageTab();
}
function usageAction(a, s) {
  const field = { logRange: 'range', logKind: 'kind', logUnit: 'unit' }[a];
  if (a === 'usageTab') openUsageTab(s);
  else if (field) {
    logView[field] = s;
    logView.shown = 30;
    paintUsageTab();
    $('[data-act="' + a + ':' + s + '"]')?.focus({ preventScroll: true });
  } else if (a === 'logMore') {
    logView.shown += 60;
    paintUsageTab();
  } else return false;
  return true;
}
