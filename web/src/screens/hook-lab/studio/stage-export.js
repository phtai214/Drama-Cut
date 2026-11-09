// Chặng 5 · Xuất (F16): ảnh khởi đầu + video đang chọn, tên file sẽ ghi (ASCII, không ghi đè: trùng thì thêm _2),
// thư mục <batch>/<V>/AI_Hook/, nút Xuất + Mở trong Finder, các lần đã xuất.
import { h } from '../../../lib/dom.js';
import { icon } from '../../../lib/icons.js';
import { button } from '../../../components/ui/button.js';
import { i18nText } from '../../../components/ui/text.js';
import { shortPath } from '../../../lib/format.js';
import { asciiSlug } from '../../../../../server/src/services/export-hooks.js';
import { higgsfieldMark } from '../../../components/ui/higgsfield-mark.js';
import { assetUrl, latestScores } from './studio-model.js';

const ext = (file) => file.slice(file.lastIndexOf('.'));

export function stageExport({ session, hook, exportDir, jobId, hookId, onExport, onReveal }) {
  const base = asciiSlug(hook.output, 8, 'AI_Hook');
  const items = [
    session.picks.image ? { kind: 'image', file: session.picks.image, name: `${base}_AI_Hook_start${ext(session.picks.image)}` } : null,
    session.picks.video ? { kind: 'video', file: session.picks.video, name: `${base}_AI_Hook${ext(session.picks.video)}` } : null,
  ].filter(Boolean);
  const last = session.exports.at(-1);
  // Điểm Virality Predictor của video đang chọn (nếu đã chấm ở chặng trước)
  const scored = latestScores(session).find((x) => x.file === session.picks.video && x.run.status === 'done')?.run.score;
  return h('div.stage-export', {}, [
    h('section.xp', {}, [
      h('div.xp__media', {}, items.map((it) => h('figure.xp__item', {}, [
        it.kind === 'image' ? h('img', { src: assetUrl(jobId, hookId, it.file), alt: '' }) : h('video', { src: assetUrl(jobId, hookId, it.file), controls: true, playsInline: true, preload: 'metadata' }),
        h('figcaption', {}, [i18nText(`hookstudio.xp.${it.kind}`, 'span'), h('code.mono', {}, it.name)]),
      ]))),
      h('div.xp__side', {}, [
        scored ? h('p.xp__score', {}, [higgsfieldMark({ size: 'sm' }), i18nText('hookstudio.xp.score', 'span', {}, { e: Math.round(scored.engagement ?? 0), v: Math.round(scored.virality ?? 0) }), session.scoreBest === session.picks.video ? i18nText('hookstudio.vp.best', 'strong') : null]) : null,
        i18nText('hookstudio.xp.dir', 'h3'),
        h('p.xp__dir.mono', { title: exportDir }, shortPath(exportDir)),
        i18nText('hookstudio.xp.hint', 'p', { class: 'lib-insp__muted' }),
        h('div.xp__actions', {}, [
          button({ labelKey: 'hookstudio.xp.go', variant: 'primary', icon: 'FolderDown', disabled: !items.length, onClick: (e) => onExport(e.currentTarget) }),
          last ? button({ labelKey: 'hookstudio.xp.reveal', icon: 'FolderOpen', onClick: onReveal }) : null,
        ]),
        last ? h('div.xp__done', { role: 'status' }, [icon('CircleCheck'), i18nText('hookstudio.xp.done', 'span', {}, { n: last.files.length }), h('ul.mono', {}, last.files.map((f) => h('li', {}, f)))]) : null,
      ]),
    ]),
  ]);
}
