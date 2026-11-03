// Player preview 540p (nền đặc) + thanh điều khiển kính bên dưới (không đặt kính đè lên video đang phát):
// phát/dừng, J/K/L như Premiere, nhảy điểm cắt trước/sau, tốc độ. Báo thời gian qua onTime mỗi khung khi đang phát.
// Chrome không phát lùi được: J lùi bằng cách tua liên tục theo rAF (hơi giật, đủ để soát).
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { button } from '../../components/ui/button.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { recTc } from './studio-model.js';

const SPEEDS = ['0.5', '1', '1.5', '2'];
const SHUTTLE = [1, 2, 4];

export function player({ fps, onTime, onCut, compact = false }) {
  const video = h('video.pl__video', { playsInline: true, preload: 'auto', disablePictureInPicture: true });
  const overlay = h('div.pl__overlay');
  const playBtn = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Play', tooltipKey: 'studio.play', onClick: () => toggle() });
  const prev = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'SkipBack', tooltipKey: 'studio.prevCut', onClick: () => onCut?.(-1) });
  const next = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'SkipForward', tooltipKey: 'studio.nextCut', onClick: () => onCut?.(1) });
  const time = h('span.pl__time.mono');
  let speed = 1;
  const speedMenu = menuSelect({
    ariaKey: 'studio.speed',
    options: SPEEDS.map((v) => ({ value: v, label: `${v}×`, short: `${v}×` })),
    value: '1',
    onChange: (v) => { speed = Number(v); if (!reverse) video.playbackRate = speed; },
    variant: 'compact',
    align: 'end',
  });
  const controls = h('div.pl__controls', {}, [prev, playBtn, next, time, compact ? null : speedMenu]);
  const el = h(`div.pl${compact ? '.is-compact' : ''}`, {}, [h('div.pl__frame', {}, [video, overlay]), controls]);

  let len = 0;
  let raf = 0;
  let reverse = 0; // tốc độ lùi (J), 0 = không lùi
  let shuttle = 0;
  let lastNow = 0;
  let pendingScrub = null;

  const syncTime = () => {
    time.textContent = recTc(video.currentTime || 0, fps);
    time.title = recTc(len, fps);
    onTime?.(video.currentTime || 0);
  };
  const syncButton = () => {
    const playing = !video.paused || reverse > 0;
    playBtn.replaceChildren(icon(playing ? 'Pause' : 'Play'));
    playBtn.setAttribute('aria-pressed', String(playing));
  };

  function loop(now) {
    raf = 0;
    if (reverse > 0) {
      const dt = lastNow ? (now - lastNow) / 1000 : 0;
      video.currentTime = Math.max(0, video.currentTime - dt * reverse);
      if (video.currentTime <= 0) reverse = 0;
    }
    lastNow = now;
    syncTime();
    if (!video.paused || reverse > 0) raf = requestAnimationFrame(loop);
    else syncButton();
  }
  const startLoop = () => { lastNow = 0; raf ||= requestAnimationFrame(loop); };

  video.addEventListener('play', () => { syncButton(); startLoop(); });
  video.addEventListener('pause', syncButton);
  video.addEventListener('seeked', () => {
    if (pendingScrub != null) {
      const next = pendingScrub;
      pendingScrub = null;
      video.currentTime = next;
    }
    syncTime();
  });
  video.addEventListener('loadedmetadata', () => { len = video.duration || len; syncTime(); });

  const ready = () => Boolean(video.currentSrc) && !overlay.classList.contains('is-on');

  function stopReverse() {
    reverse = 0;
  }
  function toggle() {
    if (!ready()) return;
    stopReverse();
    shuttle = 0;
    video.playbackRate = speed;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }
  // J/K/L: L nhấn lặp → 1× 2× 4×; J lùi 1× 2× 4×; K dừng
  function jkl(key) {
    if (!ready()) return;
    if (key === 'k') {
      stopReverse();
      shuttle = 0;
      video.pause();
      video.playbackRate = speed;
      return syncButton();
    }
    const dir = key === 'l' ? 1 : -1;
    shuttle = Math.sign(shuttle) === dir ? Math.min(SHUTTLE.length, Math.abs(shuttle) + 1) * dir : dir;
    const rate = SHUTTLE[Math.abs(shuttle) - 1];
    if (dir > 0) {
      stopReverse();
      video.playbackRate = rate;
      video.play().catch(() => {});
    } else {
      video.pause();
      reverse = rate;
      syncButton();
      startLoop();
    }
  }

  return {
    el,
    video,
    // url null: chưa có preview → khung trống + trạng thái (đang render / lỗi)
    setSource(url, duration) {
      len = duration ?? len;
      stopReverse();
      if (!url) {
        video.removeAttribute('src');
        video.load();
      } else if (video.getAttribute('src') !== url) {
        video.src = url;
      }
      syncTime();
      syncButton();
    },
    setLength(duration) {
      len = duration;
      syncTime();
    },
    // Lớp phủ trạng thái (đang render / lỗi); null = bỏ
    setOverlay(node) {
      overlay.replaceChildren(node ?? '');
      overlay.classList.toggle('is-on', Boolean(node));
    },
    seek(sec) {
      stopReverse();
      if (video.currentSrc) video.currentTime = Math.max(0, Math.min(sec, len));
      else onTime?.(sec);
      syncTime();
    },
    // Kéo tua: chỉ một lần tua đang chạy, vị trí mới nhất chờ tới lúc tua xong (không dồn hàng trăm seek)
    scrub(sec) {
      stopReverse();
      if (!video.paused) video.pause();
      const target = Math.max(0, Math.min(sec, len));
      if (!video.currentSrc) return onTime?.(target);
      if (video.seeking) {
        pendingScrub = target;
        return;
      }
      video.currentTime = target;
    },
    stepFrame(dir) {
      if (!ready()) return;
      video.pause();
      video.currentTime = Math.max(0, Math.min(len, video.currentTime + dir / fps));
    },
    toggle,
    jkl,
    pause() {
      stopReverse();
      video.pause();
    },
    play() {
      if (ready()) video.play().catch(() => {});
    },
    get time() {
      return video.currentTime || 0;
    },
    get playing() {
      return !video.paused;
    },
  };
}
