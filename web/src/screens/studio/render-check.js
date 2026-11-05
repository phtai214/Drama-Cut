// "Render bản kiểm" (nợ F08/F09): dựng file 540p có sub burn của timeline đang mở bằng route preview có sẵn,
// để xem lại đúng như bản xuất (font sub, ngắt dòng) và để có bản H.264 phát được khi video gốc là codec trình
// duyệt không đọc (HEVC). Có sẵn (cùng hash đoạn + sub) thì phát ngay; đang dựng thì hiện tiến độ theo SSE.
import { h } from '../../lib/dom.js';
import { api } from '../../lib/api.js';
import { button } from '../../components/ui/button.js';
import { openModal } from '../../components/ui/modal.js';
import { alert } from '../../components/ui/alert.js';
import { i18nText } from '../../components/ui/text.js';
import { mediaUrl } from './studio-data.js';

const enc = encodeURIComponent;
const FFMPEG_FULL = 'brew install ffmpeg-full';

export function openRenderCheck({ jobId, name, events }) {
  const bar = h('span.progress__bar', { style: { width: '0%' } });
  const pctText = h('span.progress__value.mono', {}, '0%');
  const body = h('div.rc', {}, [
    i18nText('studio.render.wait', 'p', { class: 'modal__desc' }),
    h('div.progress', {}, [h('span.progress__track', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': name }, bar), pctText]),
  ]);
  const offs = [];
  const modal = openModal({
    titleKey: 'studio.render.title',
    descKey: 'studio.render.desc',
    body,
    footer: [button({ labelKey: 'ui.close', variant: 'ghost', onClick: () => modal.close() })],
    onClose: () => offs.forEach((off) => off?.()),
  });
  modal.el.querySelector('.modal__title').append(h('span.rc__name.mono', {}, ` · ${name}`));

  const setPct = (p) => {
    const v = Math.round(Math.max(0, Math.min(1, p)) * 100);
    bar.style.width = `${v}%`;
    bar.parentElement.setAttribute('aria-valuenow', String(v));
    pctText.textContent = `${v}%`;
  };
  const showVideo = (file) => body.replaceChildren(h('video.rc__video', { src: mediaUrl(file), controls: true, autoplay: true, playsInline: true }));
  const showError = (code) => body.replaceChildren(code === 'PREVIEW_NO_LIBASS'
    ? alert({ tone: 'warn', titleKey: 'studio.render.noLibass', body: h('code.mono', {}, FFMPEG_FULL) })
    : alert({ tone: 'err', titleKey: 'studio.render.failed' }));

  offs.push(events?.on('preview-progress', (d) => d.jobId === jobId && d.name === name && setPct(d.pct)));
  offs.push(events?.on('preview-done', (d) => {
    if (d.jobId !== jobId || d.name !== name) return;
    if (d.status === 'ready') showVideo(d.file);
    else showError(d.code);
  }));

  api(`/results/${enc(jobId)}/preview/${enc(name)}`, { method: 'POST' })
    .then((r) => {
      if (r.status === 'ready') showVideo(r.file);
      else setPct(r.pct ?? 0);
    })
    .catch((err) => showError(err.code));
  return modal;
}

// Nút trên thanh Studio: timeline đang mở (không so sánh)
export function renderCheckButton({ target, events }) {
  return button({
    variant: 'secondary', size: 'sm', icon: 'Film', labelKey: 'studio.render.button', tooltipKey: 'studio.render.tip',
    onClick: () => {
      const tg = target();
      if (tg) openRenderCheck({ ...tg, events });
    },
  });
}
