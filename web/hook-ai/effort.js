'use strict';
// Levels verified against Codex models_cache and agy models. Shared with both CLI adapters.
function levels(name) {
  const all = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
  return all.slice(0, name.startsWith('Gemini') ? (name.endsWith('Carbon') ? 3 : 4) : name.endsWith('Luna') ? 5 : 6);
}
function levelName(e) {
  return { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' }[e] || 'Medium';
}
if (typeof module !== 'undefined') module.exports = { levels };
let choice;
function effortBadge(e) {
  return '<span class="effort">' + levelName(e) + '</span>';
}
function chooseWriter(slot) {
  choice = {
    slot,
    name: slot === 'idea' ? ideaWriter().writer : slot == null ? draft.writer : state.prefs[slot],
    level: (slot === 'idea' ? ideaWriter().effort : slot == null ? draft.effort : state.efforts[slot]) || 'medium',
  };
  writerPanel();
}
function writerPanel() {
  const { slot, name, level } = choice,
    provider = +name.startsWith('Gemini'),
    group = Object.entries(writers)[provider];
  const info = {
    low: 'Phản hồi nhanh cho chỉnh sửa nhỏ.',
    medium: 'Cân bằng tốc độ và độ chi tiết.',
    high: 'Dành thêm thời gian cho mạch truyện và raccord.',
    xhigh: 'Phù hợp khi cần đối chiếu nhiều cảnh.',
    max: 'Suy luận sâu hơn, có thể tốn thêm hạn mức.',
    ultra: 'Mức cao nhất, có thể chờ lâu hơn.',
  };
  modal(
    slot === 'idea'
      ? 'Model viết ý tưởng và kịch bản'
      : slot == null
        ? 'Model & effort'
        : ['Phân tích phim', 'Đề xuất hook', 'Viết Super Prompt'][slot],
    '<div class="writerPanel"><div class="segments">' +
      Object.keys(writers)
        .map(
          (p, i) =>
            '<button aria-pressed="' +
            (i === provider) +
            '" data-act="family:' +
            i +
            '">' +
            wIcon(Object.values(writers)[i][0]) +
            p +
            '</button>',
        )
        .join('') +
      '</div>' +
      sharedMeter(provider) +
      '<div class="writerList">' +
      group[1]
        .map(
          (x) =>
            '<button class="pickwriter ' +
            (x === name ? 'picked' : '') +
            '" aria-pressed="' +
            (x === name) +
            '" data-act="setwriter:' +
            slot +
            ':' +
            x +
            '"><span class="grow">' +
            x +
            '</span>' +
            (x === name ? ico('check') : '') +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="bar"><b class="row">' +
      ico('gauge') +
      'Effort</b><small>' +
      name +
      '</small></div><div class="segments levels">' +
      levels(name)
        .map(
          (l) =>
            '<button aria-pressed="' + (level === l) + '" data-act="level:' + l + '">' + levelName(l) + '</button>',
        )
        .join('') +
      '</div><small class="effortHelp">' +
      info[level] +
      '</small><div class="bar">' +
      btn('Hủy', slot == null ? 'close' : 'connect', '', 'ghost') +
      btn('Áp dụng', 'useWriter', 'check', 'primary') +
      '</div></div>',
  );
  dialog.classList.add('writerDialog');
  $('.writerList .picked')?.scrollIntoView({ block: 'nearest' });
}
function effortAct(a, s, z) {
  if (!choice) return false;
  let { slot, name, level } = choice;
  switch (a) {
    case 'family':
      if (+s === +name.startsWith('Gemini')) return true;
      choice.name = choice['name' + s] || Object.values(writers)[+s][0];
      break;
    case 'setwriter':
      choice.name = z;
      break;
    case 'level':
      choice.level = s;
      break;
    case 'useWriter':
      if (slot === 'idea') {
        state.film.ideaWriter = { writer: name, effort: level };
        dialog.close();
        render(false);
      } else if (slot == null) {
        draft.writer = name;
        draft.effort = level;
        draft.writerPicked = true;
        dialog.close();
        render(false);
      } else {
        state.prefs[slot] = name;
        state.efforts[slot] = level;
        connections();
      }
      save();
      return true;
    default:
      return false;
  }
  choice['name' + Number(name.startsWith('Gemini'))] = name;
  if (!levels(choice.name).includes(choice.level)) choice.level = 'medium';
  const top = $('.writerList').scrollTop;
  writerPanel();
  if (a === 'level' || a === 'setwriter') $('.writerList').scrollTop = top;
  $('dialog [data-act="' + (a === 'level' ? 'level:' + s : 'setwriter:' + slot + ':' + choice.name) + '"]')?.focus({
    preventScroll: true,
  });
  return true;
}
function rewriteLevel() {
  const name = $('#engine').value,
    l = $('#rewriteEffort');
  l.hidden = !name;
  if (!name) return;
  const selected = levels(name).includes(draft.effort) ? draft.effort : 'medium';
  l.innerHTML = levels(name)
    .map((t) => '<option value="' + t + '" ' + (selected === t ? 'selected' : '') + '>' + levelName(t) + '</option>')
    .join('');
}
