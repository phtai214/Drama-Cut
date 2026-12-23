'use strict';
// Which episodes show each character and the setting of a hook. The film analysis already names them,
// so nobody has to watch the film again to know what to open. Everything runs on this page, without AI.
const properName = (text) => (text || '').match(/^\p{Lu}[\p{L}'-]*(?: \p{Lu}[\p{L}'-]*)*/u)?.[0] || '';
const hasWord = (text, word) =>
  new RegExp('(?<![\\p{L}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'iu').test(text);
const wordPairs = (text) => {
  const words = text.toLowerCase().match(/\p{L}+/gu) || [];
  return words.slice(1).map((w, i) => words[i] + ' ' + w);
};
// "Sena tóc đỏ thẳng" is a fine tile title, but a hint only needs "Sena".
const guideNames = (script) =>
  items().map((name, a) => {
    const short = properName(script.cast[a]?.[0]);
    return short && name.startsWith(short) ? short : name;
  });
function episodeNotes(film) {
  const notes = new Map();
  for (const r of film.rows || []) {
    const label = episodeLabel(r.name);
    notes.set(label, (notes.get(label) || '') + ' ' + r.story + ' ' + r.evidence);
  }
  return [...notes].map(([label, text]) => ({ label, text }));
}
function citedEpisodes(script, notes) {
  const cited = [...(script.anchor || '').matchAll(/(?:EP|Tập)[\s._-]*0*(\d+)/gi)].map((m) => 'EP' + m[1]),
    focus = script.brief?.source && episodeLabel(script.brief.source);
  return [...new Set([focus, ...cited])].filter((label) => notes.some((n) => n.label === label));
}
// Ranked episode labels for characters 0 and 1 and the setting. "named" says the analysis mentions the subject.
function episodeGuide(film, script) {
  const notes = episodeNotes(film),
    cited = citedEpisodes(script, notes),
    at = (label) => notes.findIndex((n) => n.label === label),
    home = at(cited[0]),
    far = (i) => (home < 0 ? i : Math.abs(i - home)),
    around = (labels) =>
      labels.flatMap((label) => [at(label) - 1, at(label) + 1].map((i) => notes[i]?.label)).filter(Boolean);
  const people = script.cast.map((c) => {
    const full = properName(c[0]) || properName(c[1]),
      first = full.split(' ')[0],
      seen = (word) => (word.length > 1 ? notes.filter((n) => hasWord(n.text, word)) : []);
    let found = seen(full);
    if (!found.length && first.length > 2) found = seen(first);
    // Nearby episodes come first: the character usually wears the same outfit there.
    const labels = found
      .map((n) => n.label)
      .sort((a, b) => cited.includes(b) - cited.includes(a) || far(at(a)) - far(at(b)));
    const base = labels.length ? labels : cited;
    return {
      named: !!labels.length,
      labels: [...new Set([...base, ...(base.length < 3 ? [...around(base), ...cited] : [])])],
    };
  });
  const place = new Set(wordPairs(script.place?.[1] || ''));
  const alike = notes
    .map((n, i) => ({ label: n.label, i, score: new Set(wordPairs(n.text).filter((p) => place.has(p))).size }))
    .filter((n) => n.score > 1)
    .sort((a, b) => b.score - a.score || far(a.i) - far(b.i))
    .slice(0, 3)
    .map((n) => n.label);
  return [...people, { named: !!cited.length, labels: [...new Set([...cited, ...alike, ...around(cited)])] }];
}
// EP2, EP4, EP5 → "EP2, EP4–5"
function spanEpisodes(labels) {
  const number = (label) => +(/^EP(\d+)$/.exec(label)?.[1] || NaN),
    plain = labels.filter((l) => isNaN(number(l))),
    runs = [];
  for (const n of labels
    .map(number)
    .filter((x) => !isNaN(x))
    .sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return [...runs.map(([a, b]) => 'EP' + a + (b > a ? '–' + b : '')), ...plain].join(', ');
}
// Opened videos in scan order: the hook's own episode, episodes just added on purpose, then an equal turn for
// each subject, then whatever else is open.
function autoEpisodes(film, script, wanted = []) {
  const open = new Map();
  for (const m of sourceVideos()) if (!open.has(episodeLabel(m.name))) open.set(episodeLabel(m.name), m);
  const guide = episodeGuide(film, script).map((g) => g.labels.filter((l) => open.has(l))),
    turns = Array.from({ length: autoLimit.episodes }, (_, i) => guide.map((g) => g[i])).flat(),
    cited = citedEpisodes(script, episodeNotes(film))[0],
    order = [...new Set([cited, ...wanted, ...turns, ...open.keys()])].filter((l) => open.has(l));
  return order.slice(0, autoLimit.episodes).map((l) => open.get(l));
}
// Episodes worth adding for one subject after a scan that did not include them.
function moreEpisodes(run, a) {
  const guide = episodeGuide(run.film, run.scriptData)[a];
  return guide.labels.filter((l) => !run.scanned.includes(l)).slice(0, 4);
}
function guideList(film, script) {
  const names = guideNames(script),
    open = new Set(sourceVideos().map((m) => episodeLabel(m.name))),
    guide = episodeGuide(film, script);
  if (!guide.some((g) => g.labels.length)) return '';
  return (
    '<dl class="autoGuide" aria-label="Tập nên mở">' +
    guide
      .map((g, a) => {
        const labels = sortEpisodes(g.labels.slice(0, 4));
        return (
          '<div><dt>' +
          ico(a === 2 ? 'map-pin' : 'user-round') +
          '<b>' +
          esc(names[a]) +
          '</b>' +
          (labels.length && !g.named ? '<small>Quanh cảnh của hook</small>' : '') +
          '</dt><dd>' +
          (labels
            .map((l) =>
              open.has(l)
                ? '<span class="open" title="Đã mở">' + ico('check') + esc(l) + '</span>'
                : '<span>' + esc(l) + '</span>',
            )
            .join('') || '<small>Chưa rõ tập</small>') +
          '</dd></div>'
        );
      })
      .join('') +
    '</dl>'
  );
}
const sortEpisodes = (labels) => [...labels].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
// One line to follow while picking files in the folder window.
function guideTotal(film, script) {
  const all = [...new Set(episodeGuide(film, script).flatMap((g) => g.labels.slice(0, 4)))];
  return 'Mở ' + all.length + ' tập là đủ · <b>' + esc(spanEpisodes(all)) + '</b>';
}
function frameHint() {
  const labels = state.film && state.a < 3 ? episodeGuide(state.film, sel('script'))[state.a].labels.slice(0, 4) : [];
  return labels.length
    ? 'Nên mở ' + esc(spanEpisodes(labels)) + ' để tìm ' + esc(guideNames(sel('script'))[state.a])
    : 'Chọn một hoặc nhiều tập để đối chiếu và lấy khung hình';
}
// What happens in each scanned episode, with its frame numbers, so the AI can tell who is who by what they do.
function scannedNotes(film, frames) {
  const notes = new Map(episodeNotes(film).map((n) => [n.label, n.text.trim().slice(0, 500)])),
    numbers = new Map();
  frames.forEach((f, i) => {
    const label = episodeLabel(f.name);
    numbers.set(label, [...(numbers.get(label) || []), i + 1]);
  });
  return [...numbers].map(([label, n]) => ({
    episode: label,
    frames: n[0] + '-' + n.at(-1),
    notes: notes.get(label) || '',
  }));
}
