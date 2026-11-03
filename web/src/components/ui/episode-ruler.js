// Thước thời lượng tập: mỗi tập rộng theo độ dài thật, tô --ep0…9 theo thứ tự (lặp vòng), nhánh phụ gạch chéo,
// đoạn lệch fps so với số đông là vạch --warn phía trên có nhãn. Rê chuột lên một tập → hover card (thumbnail, file, thời lượng, fps, SRT).
// Điểm nhấn của hướng "Sổ dựng", tiền thân timeline Studio (F08).
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { formatDuration, formatFps, fpsKey } from '../../lib/format.js';
import { attachHoverCard } from './hover-card.js';
import { i18nText } from './text.js';

// Nhãn cần chừng này px đệm hai bên; đoạn hẹp hơn thì ẩn nhãn (thước 35 tập trong Inspector 380px)
const LABEL_PAD = 6;

// Nhãn gần nhau hơn khoảng này (tỉ lệ bề rộng thước) thì chỉ giữ nhãn trước, tránh chữ đè nhau
const LABEL_GAP = 0.2;

export function majorityFps(episodes) {
  const count = new Map();
  for (const ep of episodes) if (ep.fps) count.set(fpsKey(ep.fps), (count.get(fpsKey(ep.fps)) ?? 0) + 1);
  let best = null;
  for (const [k, n] of count) if (!best || n > best[1]) best = [k, n];
  return best ? episodes.find((ep) => fpsKey(ep.fps) === best[0]).fps : null;
}

// Đoạn tập liền nhau có fps khác số đông: [{ from, to, fps, at, width, label }] (at/width tỉ lệ 0–1)
export function fpsRuns(episodes, total) {
  const major = fpsKey(majorityFps(episodes));
  const runs = [];
  let acc = 0;
  for (const ep of episodes) {
    const k = fpsKey(ep.fps);
    const last = runs.at(-1);
    if (k && k !== major) {
      if (last && last.open && fpsKey(last.fps) === k) {
        last.to = ep.label;
        last.width += ep.dur / total;
      } else runs.push({ from: ep.label, to: ep.label, fps: ep.fps, at: acc / total, width: ep.dur / total, open: true });
    } else if (last) last.open = false;
    acc += ep.dur;
  }
  let lastLabel = -1;
  return runs.map((r) => {
    const label = lastLabel < 0 || r.at - lastLabel >= LABEL_GAP;
    if (label) lastLabel = r.at;
    return { from: r.from, to: r.to, fps: r.fps, at: r.at, width: r.width, label };
  });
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
    if (tone != null) {
      seg.style.setProperty('--seg', `var(--ep${tone})`);
      seg.style.setProperty('--seg-ink', `var(--ep-ink${tone})`);
    }
    return seg;
  }));
  // Đo sau khi có layout và mỗi lần đổi cỡ: nhãn không vừa đoạn thì ẩn hẳn, không cắt dở thành "E"
  new ResizeObserver(() => {
    for (const label of bar.querySelectorAll('.ruler__seg-label')) {
      label.hidden = false;
      label.hidden = label.scrollWidth + LABEL_PAD > label.parentElement.clientWidth;
    }
  }).observe(bar);

  // Vạch vàng mảnh phía trên đúng đoạn tập lệch fps so với số đông, nhãn "E1–E5 · 23.976 fps"
  const marks = fpsRuns(eps, total).map((r) => h('span.ruler__run', { style: { left: `${(r.at * 100).toFixed(3)}%`, width: `${(r.width * 100).toFixed(3)}%` } },
    r.label ? h('span.ruler__run-label.mono', {}, `${r.from === r.to ? r.from : `${r.from}–${r.to}`} · ${formatFps(r.fps)} fps`) : null));

  const mainFps = majorityFps(eps);
  // Nhãn đọc màn hình nằm trong span ẩn có data-i18n-vars để đổi ngôn ngữ vẫn đúng
  const labelId = nextId('ruler');
  const el = h('figure.ruler', { role: 'img', 'aria-labelledby': labelId }, [
    i18nText('series.rulerAria', 'span', { id: labelId, class: 'visually-hidden' }, { n: eps.length, total: formatDuration(total) }),
    h('div.ruler__track', {}, [...marks, bar]),
    h('figcaption.ruler__axis.mono', {}, [h('span', {}, '0:00'), mainFps ? h('span', {}, `${formatFps(mainFps)} fps`) : null, h('span', {}, formatDuration(total))]),
  ]);
  if (marks.length) el.classList.add('has-marks');

  const byFile = new Map(eps.map((ep) => [ep.file, ep]));
  attachHoverCard(bar, '.ruler__seg', (seg) => {
    const ep = byFile.get(seg.dataset.file);
    return ep ? card(ep, thumbUrl(ep)) : null;
  });
  return el;
}
