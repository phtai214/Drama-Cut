'use strict';
// The figures above the history: totals, use over time, and which model each task runs on.
const families = [
  ['gpt', 'GPT', 'openai'],
  ['gemini', 'Gemini', 'gemini-color'],
];
function logTiles(rows) {
  const tokens = sumOf(rows, 'tokens'),
    media = rows.filter((r) => r.kind !== 'text'),
    videos = media.filter((r) => r.kind === 'video').length,
    back = sumOf(media, 'refunded');
  const tile = (mark, name, value, unit, note, left) =>
    '<div><span>' +
    mark +
    name +
    '</span><b>' +
    value +
    '<i>' +
    unit +
    '</i></b><small>' +
    note +
    '</small>' +
    (left == null
      ? ''
      : '<small class="tileLeft"><span class="track"><i style="width:' +
        Math.max(0, Math.min(100, left)) +
        '%"></i></span>Hạn mức còn ' +
        money(left) +
        '%</small>') +
    '</div>';
  return (
    '<div class="logTiles">' +
    families
      .map(([key, name, mark], i) => {
        const own = rows.filter((r) => r.family === key),
          used = sumOf(own, 'tokens'),
          left = meter(i).rows[0]?.left ?? currentMeters()[i]?.percent;
        return tile(
          logo(mark),
          name,
          countLabel(used),
          ' token',
          own.length
            ? own.length + ' lượt · ' + percentOf(used, tokens) + '% tổng token'
            : key === 'gpt'
              ? 'Ghi từ lượt chạy tiếp theo'
              : 'Chưa có lượt nào',
          left,
        );
      })
      .join('') +
    tile(
      logo('higgsfield'),
      'Credit',
      money(sumOf(rows, 'cost')),
      ' cr',
      back ? 'Đã được hoàn ' + money(back) + ' cr' : 'Không có lượt hoàn',
    ) +
    tile(ico('images'), 'Đã gen', media.length, ' lượt', videos + ' video · ' + (media.length - videos) + ' ảnh') +
    '</div>'
  );
}
// Hours for one day, days for a short range, weeks once there are too many days to read.
function timeSlots(rows, now = Date.now()) {
  const slots = [];
  if (logView.range === '1') {
    const day = startOfDay(now);
    for (let h = 0; h < 24; h++) slots.push([new Date(day).setHours(h), h + 'h', h + ':00–' + (h + 1) + ':00']);
  } else {
    const first = startOfDay(logView.range === '0' ? (rows.at(-1)?.at ?? now) : logSince(logView.range, now)),
      days = Math.round((startOfDay(now) - first) / 86400000) + 1,
      size = days > 45 ? 7 : 1;
    if (days < 7) first.setDate(first.getDate() - (7 - days));
    for (const d = first; d <= now; d.setDate(d.getDate() + size)) {
      const label = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
      slots.push([d.getTime(), label, (size > 1 ? 'Tuần từ ' : '') + label]);
    }
  }
  return slots.map(([from, label, title], i) => {
    const to = slots[i + 1]?.[0] ?? Infinity;
    return { label, title, rows: rows.filter((r) => r.at >= from && r.at < to) };
  });
}
function niceTop(n) {
  const unit = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 5, 10].map((x) => x * unit).find((x) => x >= n);
}
function timeChart(rows) {
  const token = logView.unit === 'tokens',
    show = (n) => (token ? countLabel(n) : money(n) + ' cr'),
    series = token ? families : [['credit', 'Credit']],
    slots = timeSlots(rows).map((s) => ({
      ...s,
      parts: series.map(([key]) =>
        token
          ? sumOf(
              s.rows.filter((r) => r.family === key),
              'tokens',
            )
          : sumOf(s.rows, 'cost'),
      ),
    })),
    total = (s) => s.parts.reduce((a, b) => a + b, 0),
    peak = Math.max(...slots.map(total)),
    top = peak ? niceTop(peak) : 1,
    every = Math.ceil(slots.length / 12);
  return (
    '<section class="chartCard"><div class="bar"><h3>' +
    (token ? 'Token' : 'Credit') +
    ' theo ' +
    (logView.range === '1' ? 'giờ' : 'ngày') +
    '</h3>' +
    (token
      ? '<ul class="legend">' +
        series.map(([key, name]) => '<li class="' + key + '">' + name + '</li>').join('') +
        '</ul>'
      : '') +
    logChips(
      [
        ['tokens', 'Token'],
        ['cost', 'Credit'],
      ],
      logView.unit,
      'logUnit',
    ) +
    '</div>' +
    (peak
      ? '<div class="plot"><div class="axis" aria-hidden="true"><span>' +
        show(top) +
        '</span><span>' +
        show(top / 2) +
        '</span><span>0</span></div><div class="columns">' +
        slots
          .map((s, i) => {
            const lines = series.map(([key, name], n) => [key, name, s.parts[n]]).filter(([, , n]) => n);
            return (
              '<div class="column' +
              (i > slots.length / 2 ? ' late' : '') +
              '" ' +
              (lines.length ? 'tabindex="0" ' : '') +
              'role="img" aria-label="' +
              s.title +
              ', ' +
              (lines.map(([, name, n]) => name + ' ' + show(n)).join(', ') || 'không dùng') +
              '"><div class="stackBar" style="height:' +
              (100 * total(s)) / top +
              '%">' +
              lines
                .map(([key, , n]) => '<i class="' + key + '" style="flex:' + n + '"></i>')
                .reverse()
                .join('') +
              '</div><small>' +
              (i % every ? '' : s.label) +
              '</small>' +
              (lines.length
                ? '<div class="chartTip"><b>' +
                  s.title +
                  '</b>' +
                  lines
                    .map(([key, name, n]) => '<span class="' + key + '">' + name + '<b>' + show(n) + '</b></span>')
                    .join('') +
                  '<em>' +
                  s.rows.filter((r) => (token ? r.tokens : r.cost)).length +
                  ' lượt</em></div>'
                : '') +
              '</div>'
            );
          })
          .join('') +
        '</div></div>'
      : '<p class="logEmpty">Chưa dùng ' + (token ? 'token' : 'credit') + ' trong khoảng này.</p>') +
    '</section>'
  );
}
function modelShares(rows, unit) {
  const whole = sumOf(rows, unit);
  return [...Map.groupBy(rows, (r) => r.label)]
    .map(([label, own]) => ({ first: own[0], label, runs: own.length, used: sumOf(own, unit) }))
    .sort((a, b) => b.used - a.used || b.runs - a.runs)
    .map((m) => ({ ...m, share: whole ? percentOf(m.used, whole) : percentOf(m.runs, rows.length) }));
}
const barRow = (head, value, runs, bar, foot) =>
  '<li><div class="barHead"><span>' +
  head +
  '</span><small>' +
  runs +
  ' lượt</small><b>' +
  value +
  '</b></div>' +
  bar +
  foot +
  '</li>';
function tokenTasks(rows) {
  const tasks = [
      ...Map.groupBy(
        rows.filter((r) => r.tokens),
        (r) => r.task,
      ),
    ]
      .map(([task, own]) => ({ task, own, used: sumOf(own, 'tokens') }))
      .sort((a, b) => b.used - a.used),
    top = tasks[0]?.used,
    whole = sumOf(rows, 'tokens');
  return (
    '<section class="chartCard"><div class="bar"><h3>Token theo tác vụ</h3></div>' +
    (tasks.length
      ? '<ul class="barList">' +
        tasks
          .map(({ task, own, used }) =>
            barRow(
              ico(taskNames[task][1]) + taskNames[task][0],
              countLabel(used) + '<i>' + (percentOf(used, whole) || '&lt;1') + '%</i>',
              own.length,
              '<div class="valueBar" aria-hidden="true"><div style="width:' +
                (100 * used) / top +
                '%">' +
                families
                  .map(([key]) => [
                    key,
                    sumOf(
                      own.filter((r) => r.family === key),
                      'tokens',
                    ),
                  ])
                  .filter(([, n]) => n)
                  .map(([key, n]) => '<i class="' + key + '" style="flex:' + n + '"></i>')
                  .join('') +
                '</div></div>',
              '<p>' +
                modelShares(own, 'tokens')
                  .map((m) => '<span>' + logMark(m.first) + esc(m.label) + '<b>' + m.share + '%</b></span>')
                  .join('') +
                '</p>',
            ),
          )
          .join('') +
        '</ul>'
      : '<p class="logEmpty">Chưa có lượt AI nào.</p>') +
    '</section>'
  );
}
function creditModels(rows) {
  const media = rows.filter((r) => r.kind !== 'text'),
    top = Math.max(...modelShares(media, 'cost').map((m) => m.used), 0);
  const group = (kind) => {
    const own = media.filter((r) => r.kind === kind);
    return own.length
      ? '<h4>' +
          ico(taskNames[kind][1]) +
          taskNames[kind][0] +
          '<b>' +
          money(sumOf(own, 'cost')) +
          ' cr</b></h4><ul class="barList">' +
          modelShares(own, 'cost')
            .map((m) =>
              barRow(
                logMark(m.first) + esc(m.label),
                money(m.used) + ' cr',
                m.runs,
                '<div class="valueBar" aria-hidden="true"><div' +
                  (m.used ? '' : ' hidden') +
                  ' style="width:' +
                  (top ? (100 * m.used) / top : 0) +
                  '%"><i class="credit"></i></div></div>',
                '',
              ),
            )
            .join('') +
          '</ul>'
      : '';
  };
  return (
    '<section class="chartCard"><div class="bar"><h3>Credit theo model</h3></div>' +
    (media.length ? group('video') + group('image') : '<p class="logEmpty">Chưa gen ảnh hoặc video nào.</p>') +
    '</section>'
  );
}
