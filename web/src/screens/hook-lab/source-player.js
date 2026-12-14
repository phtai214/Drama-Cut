// Player nhỏ cho hook A/B: phát thẳng tập gốc qua /api/media, chỉ trong đoạn nguồn [t, end], hết đoạn thì về đầu
// và dừng. Thời gian hiện theo giây trong đoạn (0:00 / 0:27) và giây gốc của tập.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { formatDuration } from '../../lib/format.js';
import { sec } from './hook-model.js';
import { mediaUrl, ensureProxy, hasProxy } from '../../lib/media-proxy.js';

export function sourcePlayer(hk) {
  const s = hk.source;
  const len = s.end - s.t;
  const video = h('video.hl-player__video', { preload: 'metadata', playsInline: true, muted: false, src: `${mediaUrl(hk.media.path)}#t=${s.t}` });
  const playIcon = h('span.hl-player__icon', {}, icon('Play'));
  const btn = h('button.btn.btn--secondary.btn--sm.btn--icon.hl-player__play', { type: 'button', 'aria-label': t('hooklab.play'), dataset: { tip: t('hooklab.play') } }, playIcon);
  const time = h('span.hl-player__time.mono');
  const bar = h('span.hl-player__bar', {}, h('span.hl-player__fill'));
  const where = h('span.hl-player__src.mono', {}, `${s.ep} @ ${sec(s.t)}–${sec(s.end)}`);
  const codecMsg = h('p.hl-player__codec', { hidden: true, role: 'alert' });
  const say = (key, vars) => {
    codecMsg.hidden = false;
    codecMsg.textContent = t(key, vars);
    codecMsg.dataset.i18n = key;
    if (vars) codecMsg.dataset.i18nVars = JSON.stringify(vars);
    else delete codecMsg.dataset.i18nVars;
  };
  // Tập gốc trình duyệt không đọc (HEVC…): tự dựng bản xem H.264 rồi phát bằng bản đó; dựng lỗi mới báo lỗi codec
  let fixing = false;
  async function codecError() {
    if (fixing) return;
    if (hasProxy(hk.media.path)) return say('hooklab.codecError');
    fixing = true;
    say('studio.proxyMaking');
    try {
      await ensureProxy(hk.media.path, { onPct: (p) => say('studio.proxyMakingPct', { n: Math.round(p * 100) }) });
      codecMsg.hidden = true;
      video.src = `${mediaUrl(hk.media.path)}#t=${s.t}`;
    } catch {
      say('hooklab.codecError');
    } finally {
      fixing = false;
    }
  }

  const local = () => Math.min(len, Math.max(0, video.currentTime - s.t));
  function paint() {
    time.textContent = `${formatDuration(local())} / ${formatDuration(len)}`;
    bar.style.setProperty('--pct', `${(local() / len) * 100}%`);
    const playing = !video.paused;
    playIcon.replaceChildren(icon(playing ? 'Pause' : 'Play'));
    const label = t(playing ? 'hooklab.pause' : 'hooklab.play');
    btn.setAttribute('aria-label', label);
    btn.dataset.tip = label;
  }

  btn.addEventListener('click', () => {
    if (video.paused) {
      if (video.currentTime < s.t || video.currentTime >= s.end) video.currentTime = s.t;
      video.play().catch(() => paint());
    } else video.pause();
  });
  video.addEventListener('loadedmetadata', () => {
    video.currentTime = s.t;
    if (video.videoWidth === 0) codecError();
  });
  video.addEventListener('error', () => [3, 4].includes(video.error?.code) && codecError());
  video.addEventListener('timeupdate', () => {
    if (video.currentTime >= s.end) {
      video.pause();
      video.currentTime = s.t;
    }
    paint();
  });
  video.addEventListener('play', paint);
  video.addEventListener('pause', paint);
  // Bấm vào thanh: tua trong đoạn
  bar.addEventListener('pointerdown', (e) => {
    const r = bar.getBoundingClientRect();
    video.currentTime = s.t + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * len;
  });
  paint();

  const el = h('div.hl-player', {}, [
    h('div.hl-player__frame', {}, [video, codecMsg]),
    h('div.hl-player__controls', {}, [btn, bar, time]),
    where,
  ]);
  el.video = video;
  return el;
}
