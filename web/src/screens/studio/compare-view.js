// So sánh B1 | B2 (F13): vừa một màn, không cuộn trang. Hai player hai bên + cột điều khiển chung ở giữa
// (phát cả hai, khóa đồng bộ, chọn tiếng nghe, bảng chênh lệch), hai timeline chồng nhau cùng tỉ lệ, chung một thước.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { formatDuration } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';

const state = { locked: true, audio: 'both' };
export const compareLocked = () => state.locked;

// Số liệu hai body cạnh nhau (hàm thuần): độ dài, số đoạn, câu sub, khoảng tập
export function compareStats(pair) {
  const eps = (tl) => {
    const labels = [...new Set(tl.segments.map((s) => s.label))];
    return labels.length ? `${labels[0]}–${labels.at(-1)}` : '–';
  };
  return [
    { key: 'length', a: formatDuration(pair[0].len), b: formatDuration(pair[1].len), diff: pair[1].len - pair[0].len },
    { key: 'cuts', a: String(pair[0].segments.length), b: String(pair[1].segments.length) },
    { key: 'cues', a: String(pair[0].cues.length), b: String(pair[1].cues.length) },
    { key: 'episodes', a: eps(pair[0]), b: eps(pair[1]) },
  ];
}

const muteDeck = (deck, muted) => deck.el.querySelectorAll('video').forEach((v) => { v.muted = muted; });

export function compareView({ pair, decks, togglePlay }) {
  const play = button({ variant: 'primary', icon: 'Play', labelKey: 'studio.playBoth', class: 'cmp__play', onClick: () => togglePlay() });
  const lock = button({ variant: 'secondary', size: 'sm', icon: state.locked ? 'Link2' : 'Unlink2', labelKey: 'studio.cmp.lock', class: 'cmp__lock', onClick: () => setLock(!state.locked) });
  const audio = segmented({
    labelKey: 'studio.cmp.audio', size: 'sm', value: state.audio,
    options: [{ value: 'a', label: pair[0].body ?? 'B1' }, { value: 'both', labelKey: 'studio.cmp.both' }, { value: 'b', label: pair[1].body ?? 'B2' }],
    onChange: (v) => setAudio(v),
  });

  function setLock(on) {
    state.locked = on;
    lock.setAttribute('aria-pressed', String(on));
    lock.querySelector('.lucide')?.replaceWith(icon(on ? 'Link2' : 'Unlink2'));
  }
  function setAudio(v) {
    state.audio = v;
    muteDeck(decks[0], v === 'b');
    muteDeck(decks[1], v === 'a');
  }
  setLock(state.locked);
  setAudio(state.audio);

  const stats = h('table.cmp__stats', {}, [
    h('thead', {}, h('tr', {}, [h('th'), h('th.mono', {}, pair[0].body ?? 'B1'), h('th.mono', {}, pair[1].body ?? 'B2')])),
    h('tbody', {}, compareStats(pair).map((r) => h('tr', {}, [
      i18nText(`studio.cmp.${r.key}`, 'th', { scope: 'row' }),
      h('td.mono', {}, r.a),
      h('td.mono', {}, [r.b, r.diff ? h('span.cmp__diff', {}, ` ${r.diff > 0 ? '+' : '−'}${formatDuration(Math.abs(r.diff))}`) : null]),
    ]))),
  ]);

  const center = h('div.cmp__center', {}, [
    play,
    h('div.cmp__group', {}, audio),
    lock,
    stats,
  ]);
  const top = h('div.cmp', {}, [decks[0].el, center, decks[1].el]);
  // Cột trái là tên body (thay nhãn track Body/Sub: hai body nhìn là biết)
  const tracks = h('div.cmp-tracks', {}, decks.map((d, i) => h('div.cmp-tracks__row', {}, [
    h('div.cmp-tracks__name', { title: pair[i].name }, [h('span.st-tag.mono', {}, pair[i].body ?? `B${i + 1}`), h('span.mono', {}, pair[i].name)]),
    d.timelineEl,
  ])));
  return {
    top,
    tracks,
    syncPlaying(playing) {
      play.querySelector('.lucide')?.replaceWith(icon(playing ? 'Pause' : 'Play'));
      play.querySelector('.btn__label').textContent = t(playing ? 'studio.pauseBoth' : 'studio.playBoth');
    },
  };
}
