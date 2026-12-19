// "Video ảo" của Studio: phát thẳng video gốc theo các đoạn của timeline, không cần dựng preview bằng ffmpeg,
// nên sửa plan (cắt, kéo mép, xóa) là phát được ngay bản mới. Hai thẻ <video> luân phiên: thẻ đang phát + thẻ chờ
// đã tua sẵn tới đầu đoạn kế tiếp, tới điểm cắt thì đổi thẻ. Sub vẽ chồng theo câu đã re-time của builder.
// Phần tử trả về có đúng nhóm API player.js dùng của <video> (currentTime, paused, playbackRate, play/pause, sự kiện)
// với currentTime là giây TIMELINE (không phải giây nguồn).
import { h } from '../../lib/dom.js';
import { t as tr } from '../../lib/i18n.js';
import { cueAt } from './studio-model.js';
import { ensureProxy, hasProxy } from '../../lib/media-proxy.js';

// Nửa frame trước điểm cắt thì sang đoạn kế (rAF ~16ms, đủ cho xem lại)
const EDGE = 0.5;
const SEEK_WAIT_MS = 2000;

// Giây nguồn mỗi giây timeline: Interpret (23.976 trong sequence 24) chạy nhanh hơn 1 chút, realtime giữ 1×
export const sourceRate = (seg, fps) => (seg.realtime ? 1 : fps / seg.cfps);
export const sourceAt = (seg, x, fps) => seg.srcIn + (x - seg.recIn) * sourceRate(seg, fps);
export const segmentIndexAt = (tl, x) => (tl?.segments ?? []).findIndex((s) => x >= s.recIn && x < s.recOut);

// burned (F20): phim sub cứng: sub đã in trong hình, không vẽ thêm lớp sub OCR đè lên
export function liveVideo({ fps, mediaUrl, burned = false }) {
  const layers = [0, 1].map(() => h('video.lv__layer', { playsInline: true, preload: 'auto', disablePictureInPicture: true }));
  const sub = h('p.lv__sub', { 'aria-live': 'off' });
  const lead = h('p.lv__lead', { hidden: true });
  // File gốc trình duyệt không giải mã được (HEVC…): tự xin bản xem H.264 rồi phát tiếp; dựng lỗi mới báo lỗi codec
  const codec = h('p.lv__codec', { hidden: true, role: 'alert' });
  const el = h('div.pl__video.lv', {}, [...layers, lead, sub, codec]);
  const say = (key, vars) => {
    codec.hidden = false;
    codec.textContent = tr(key, vars);
    // Đổi ngôn ngữ giữa chừng thì i18n tự viết lại theo key + vars
    codec.dataset.i18n = key;
    if (vars) codec.dataset.i18nVars = JSON.stringify(vars);
    else delete codec.dataset.i18nVars;
  };
  const fixing = new Set();
  async function useProxy(file) {
    if (fixing.has(file)) return;
    fixing.add(file);
    say('studio.proxyMaking');
    try {
      await ensureProxy(file, { onPct: (p) => say('studio.proxyMakingPct', { n: Math.round(p * 100) }) });
      // Các tập khác của timeline nhiều khả năng cùng codec: dựng sẵn nền để phát liền mạch
      for (const f of new Set(Object.values(sources))) ensureProxy(f).catch(() => {});
      codec.hidden = true;
      layers.forEach((v) => { if (sources[v.dataset.clip] === file) delete v.dataset.clip; });
      if (tl) place(pos);
    } catch {
      say('studio.codecError');
    } finally {
      fixing.delete(file);
    }
  }
  for (const v of layers) {
    const unplayable = () => {
      const file = sources[v.dataset.clip];
      if (file && !hasProxy(file)) useProxy(file);
      else say('studio.codecError');
    };
    v.addEventListener('error', () => [3, 4].includes(v.error?.code) && unplayable());
    // Chỉ giải mã được tiếng: có metadata nhưng không có hình
    v.addEventListener('loadedmetadata', () => v.videoWidth === 0 && v.duration > 0 && unplayable());
  }

  let tl = null;
  let sources = {};
  let pos = 0;
  let paused = true;
  let rate = 1;
  let active = 0;
  let segIdx = -1;
  let seeking = false;
  let raf = 0;
  let last = 0;
  let seekToken = 0;

  const emit = (type) => el.dispatchEvent(new Event(type));
  const len = () => tl?.len ?? 0;
  const seg = (i) => tl?.segments[i] ?? null;

  // Đặt một thẻ video vào đoạn i tại giây timeline x (đổi file chỉ khi khác clip)
  function cue(v, i, x) {
    const s = seg(i);
    if (!s) return;
    const url = mediaUrl(sources[s.clip]);
    if (v.dataset.clip !== s.clip) {
      v.dataset.clip = s.clip;
      v.src = url;
    }
    v.currentTime = Math.max(0, sourceAt(s, x, fps));
    v.playbackRate = rate * sourceRate(s, fps);
  }
  const standby = () => layers[1 - active];

  function show() {
    layers.forEach((v, i) => v.classList.toggle('is-on', i === active && segIdx >= 0));
    const inLead = segIdx < 0 && tl && pos < (tl.segments[0]?.recIn ?? 0);
    lead.hidden = !inLead;
    if (inLead) lead.textContent = tr('studio.aiHook', { n: Math.round(tl.leadIn) });
  }
  function drawSub() {
    const c = tl && !burned ? cueAt(tl, pos) : null;
    sub.textContent = c ? c.t : '';
  }
  const preloadNext = () => seg(segIdx + 1) && cue(standby(), segIdx + 1, seg(segIdx + 1).recIn);

  // Tua tới giây timeline x: thẻ đang phát vào đúng đoạn, thẻ chờ tua sẵn đoạn kế
  function place(x) {
    pos = Math.max(0, Math.min(len(), x));
    segIdx = segmentIndexAt(tl, pos);
    layers.forEach((v) => v.pause());
    const token = ++seekToken;
    if (segIdx >= 0) {
      const v = layers[active];
      seeking = true;
      cue(v, segIdx, pos);
      let fired = false;
      const done = () => {
        if (fired || token !== seekToken) return;
        fired = true;
        seeking = false;
        emit('seeked');
        if (!paused) v.play().catch(refused);
      };
      // Chờ seeked của lần tua này; file mới đổi src tua về 0 có thể không bắn seeked → chờ loadeddata/lỗi,
      // và không bao giờ kẹt quá SEEK_WAIT_MS (file thiếu, server tắt)
      v.addEventListener('seeked', done, { once: true });
      if (v.readyState === 0) {
        v.addEventListener('loadeddata', done, { once: true });
        v.addEventListener('error', done, { once: true });
      }
      setTimeout(done, SEEK_WAIT_MS);
    } else {
      seeking = false;
      queueMicrotask(() => token === seekToken && emit('seeked'));
    }
    preloadNext();
    show();
    drawSub();
    emit('timeupdate');
  }

  // Sang đoạn i (đang phát): đổi thẻ, thẻ cũ thành thẻ chờ cho đoạn sau nữa
  function advance(i) {
    const old = layers[active];
    if (segIdx >= 0) active = 1 - active;
    segIdx = i;
    const v = layers[active];
    const s = seg(i);
    // Thẻ chờ chưa đúng chỗ (vd. vừa đổi timeline) thì tua lại
    if (v.dataset.clip !== s.clip || Math.abs(v.currentTime - s.srcIn) > 0.25) cue(v, i, s.recIn);
    v.playbackRate = rate * sourceRate(s, fps);
    v.play().catch(refused);
    if (old !== v) old.pause();
    show();
    preloadNext();
  }

  function tick(now) {
    raf = 0;
    if (paused || !tl) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (segIdx < 0) {
      // Khoảng trống đầu (hook AI loại C): đồng hồ tự chạy, màn đen
      pos += dt * rate;
      const first = tl.segments[0];
      if (first && pos >= first.recIn) advance(0);
    } else if (!seeking) {
      const s = seg(segIdx);
      const v = layers[active];
      pos = s.recIn + (v.currentTime - s.srcIn) / sourceRate(s, fps);
      if (pos >= s.recOut - EDGE / fps || v.ended) {
        if (seg(segIdx + 1)) advance(segIdx + 1);
        else {
          pos = len();
          stop();
          emit('ended');
        }
      }
    }
    drawSub();
    emit('timeupdate');
    raf = requestAnimationFrame(tick);
  }

  // Trình duyệt từ chối phát (chưa có thao tác của người dùng, file lỗi): báo dừng thay vì đứng im mà vẫn "đang phát"
  function refused() {
    if (!paused) stop();
    return false;
  }

  function stop() {
    paused = true;
    layers.forEach((v) => v.pause());
    cancelAnimationFrame(raf);
    raf = 0;
    emit('pause');
  }

  Object.defineProperties(el, {
    currentTime: {
      get: () => pos,
      set: (x) => {
        place(x);
      },
    },
    duration: { get: len },
    paused: { get: () => paused },
    seeking: { get: () => seeking },
    ended: { get: () => Boolean(tl) && pos >= len() },
    readyState: { get: () => (tl ? 4 : 0) },
    currentSrc: { get: () => (tl ? 'live' : '') },
    playbackRate: {
      get: () => rate,
      set: (r) => {
        rate = r;
        const s = seg(segIdx);
        if (s) layers[active].playbackRate = rate * sourceRate(s, fps);
      },
    },
  });

  el.play = async () => {
    if (!tl) return;
    if (pos >= len() - 1 / fps) place(0);
    paused = false;
    last = 0;
    if (segIdx >= 0 && !seeking) {
      const ok = await layers[active].play().then(() => true, refused);
      if (!ok) return;
    }
    emit('play');
    raf ||= requestAnimationFrame(tick);
  };
  el.pause = () => {
    if (!paused) stop();
  };

  // next: timeline (đoạn đã gộp + câu sub); files: clip → đường dẫn tuyệt đối. keep: giữ vị trí (plan vừa sửa)
  el.setTimeline = (next, files, { keep = false } = {}) => {
    // Plan vừa sửa mà đoạn đang phát vẫn cùng file, cùng chỗ nguồn (cắt/sửa ở đoạn khác): chỉ đổi danh sách đoạn,
    // không tua lại thẻ đang phát → phát liền, không khựng
    if (keep && tl && segIdx >= 0 && !seeking) {
      const i = segmentIndexAt(next, pos);
      const s = next.segments[i];
      const v = layers[active];
      if (s && v.dataset.clip === s.clip && Math.abs(sourceAt(s, pos, fps) - v.currentTime) < 0.1) {
        tl = next;
        sources = files;
        segIdx = i;
        preloadNext();
        drawSub();
        emit('loadedmetadata');
        return;
      }
    }
    const wasPlaying = !paused;
    if (wasPlaying) stop();
    tl = next;
    sources = files;
    place(keep ? pos : 0);
    emit('loadedmetadata');
    emit('loadeddata');
    if (wasPlaying && keep) el.play();
  };
  el.clear = () => {
    stop();
    tl = null;
    layers.forEach((v) => {
      v.removeAttribute('src');
      delete v.dataset.clip;
      v.load();
    });
    show();
    drawSub();
  };
  return el;
}
