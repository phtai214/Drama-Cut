// Thước thời lượng tập: mỗi tập rộng theo độ dài thật, tô --ep0…9 theo thứ tự (lặp vòng), nhánh phụ gạch chéo,
// mốc đổi fps là vạch --warn có nhãn. Rê chuột lên một tập → hover card (thumbnail, file, thời lượng, fps, SRT).
// Điểm nhấn của hướng "Sổ dựng", tiền thân timeline Studio (F08).
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { formatDuration, formatFps, fpsKey } from '../../lib/format.js';
import { attachHoverCard } from './hover-card.js';
import { i18nText } from './text.js';

// Nhãn cần chừng này px đệm hai bên; đoạn hẹp hơn thì ẩn nhãn (thước 35 tập trong Inspector 380px)
const LABEL_PAD = 6;
const MAX_MARKS = 3;

// Vị trí (0–1) các điểm fps khác tập trước, bỏ qua tập chưa đo
export function fpsMarks(episodes, total) {
  const marks = [];
  let acc = 0;
  let prev = null;
  for (const ep of episodes) {
    const k = fpsKey(ep.fps);
    if (prev && k && k !== prev) marks.push({ at: acc / total, fps: ep.fps });
    if (k) prev = k;
    acc += ep.dur ?? 0;
  }
  return marks.slice(0, MAX_MARKS);
}

function card(ep, thumbUrl) {
  const img = thumbUrl ? h('img.ruler-card__thumb', { src: thumbUrl, alt: '' }) : h('span.ruler-card__thumb.is-empty', {}, icon('ImageOff'));
  return h('div.ruler-card', {}, [
    img,
    h('dl.ruler-card__meta', {}, [
      h('dt.ruler-card__label.mono', {}, ep.label ?? '–'),
      h('dd.ruler-card__file.mono', {}, ep.file),
      h('dd.ruler-card__nums.mono', {}, `${formatDuration(ep.dur)} · ${formatFps(ep.fps)} fps`),
      h('dd.ruler-card__srt', {}, [icon('FileText'), h('span.mono', {}, ep.srt ?? t('series.noSrt'))]),
      ep.branch ? i18nText('series.branch', 'dd', { class: 'ruler-card__note' }) : null,
    ]),
  ]);
}

// thumbUrl(ep) → URL ảnh hoặc null
export function episodeRuler({ episodes, thumbUrl = () => null }) {
  const eps = episodes.filter((ep) => ep.dur);
  const total = eps.reduce((s, ep) => s + ep.dur, 0) || 1;
  let color = 0;
  const bar = h('div.ruler__bar', {}, eps.map((ep) => {
    const tone = ep.branch ? null : color++ % 10;
    const seg = h(`span.ruler__seg${ep.branch ? '.is-branch' : ''}`, { style: { flexGrow: String(ep.dur) }, dataset: { file: ep.file } },
      h('span.ruler__seg-label.mono', {}, ep.label ?? '?'));
    // Biến CSS phải gán bằng setProperty (Object.assign lên style bỏ qua tên có "--")
    if (tone != null) seg.style.setProperty('--seg', `var(--ep${tone})`);
    return seg;
  }));
  // Đo sau khi có layout và mỗi lần đổi cỡ: nhãn không vừa đoạn thì ẩn hẳn, không cắt dở thành "E"
  new ResizeObserver(() => {
    for (const label of bar.querySelectorAll('.ruler__seg-label')) {
      label.hidden = false;
      label.hidden = label.scrollWidth + LABEL_PAD > label.parentElement.clientWidth;
    }
  }).observe(bar);

  const marks = fpsMarks(eps, total).map((m) => h('span.ruler__mark', { style: { left: `${(m.at * 100).toFixed(3)}%` } },
    h('span.ruler__mark-label.mono', {}, `${formatFps(m.fps)} fps →`)));

  const firstFps = eps.find((ep) => ep.fps)?.fps;
  // Nhãn đọc màn hình nằm trong span ẩn có data-i18n-vars để đổi ngôn ngữ vẫn đúng
  const labelId = nextId('ruler');
  const el = h('figure.ruler', { role: 'img', 'aria-labelledby': labelId }, [
    i18nText('series.rulerAria', 'span', { id: labelId, class: 'visually-hidden' }, { n: eps.length, total: formatDuration(total) }),
    h('div.ruler__track', {}, [...marks, bar]),
    h('figcaption.ruler__axis.mono', {}, [h('span', {}, firstFps ? `0:00 · ${formatFps(firstFps)} fps` : '0:00'), h('span', {}, formatDuration(total))]),
  ]);
  if (marks.length) el.classList.add('has-marks');

  const byFile = new Map(eps.map((ep) => [ep.file, ep]));
  attachHoverCard(bar, '.ruler__seg', (seg) => {
    const ep = byFile.get(seg.dataset.file);
    return ep ? card(ep, thumbUrl(ep)) : null;
  });
  return el;
}
