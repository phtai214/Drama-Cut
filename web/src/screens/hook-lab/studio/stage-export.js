// Chặng 6 · Xuất (F16): ảnh khởi đầu + video đang chọn, tên file sẽ ghi (ASCII, không ghi đè: trùng thì thêm _2), nơi
// xuất: thư mục batch của creative (mặc định) hoặc thư mục khác (hộp chọn folder macOS, các thư mục gần đây, tuỳ chọn
// thư mục con theo creative), xem trước đường dẫn ghi thật + cảnh báo ký tự ngoài ASCII, Xuất + Mở trong Finder.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { button } from '../../../components/ui/button.js';
import { toggle } from '../../../components/ui/toggle.js';
import { i18nText } from '../../../components/ui/text.js';
import { shortPath } from '../../../lib/format.js';
import { asciiSlug } from '../../../../../server/src/services/export-hooks.js';
import { higgsfieldMark } from '../../../components/ui/higgsfield-mark.js';
import { assetUrl, latestScores } from './studio-model.js';

const ext = (file) => file.slice(file.lastIndexOf('.'));
const nonAscii = (p) => [...String(p ?? '')].some((ch) => ch.codePointAt(0) > 127);
const join = (a, b) => `${a.replace(/\/$/, '')}/${b}`;

// Đường dẫn ghi thật theo lựa chọn (giống export-target.js của server)
export function exportPath(target, defaultDir, output) {
  if (target?.mode !== 'custom' || !target.dir) return defaultDir;
  return target.sub ? join(target.dir, output) : target.dir;
}

function destCard({ mode, on, title, body, onPick }) {
  return h('label.xp-dest', { dataset: { on: String(on), mode } }, [
    h('input', { type: 'radio', name: 'xp-dest', value: mode, checked: on, onchange: onPick }),
    h('span.xp-dest__icon', { 'aria-hidden': 'true' }, icon(mode === 'batch' ? 'FolderOutput' : 'FolderOpen')),
    h('span.xp-dest__text', {}, [i18nText(title, 'strong'), body]),
  ]);
}

export function stageExport({ session, hook, exportDir, jobId, hookId, onExport, onReveal, onTarget, onPickFolder }) {
  const base = asciiSlug(hook.output, 8, 'AI_Hook');
  const items = [
    session.picks.image ? { kind: 'image', file: session.picks.image, name: `${base}_AI_Hook_start${ext(session.picks.image)}` } : null,
    session.picks.video ? { kind: 'video', file: session.picks.video, name: `${base}_AI_Hook${ext(session.picks.video)}` } : null,
  ].filter(Boolean);
  const last = session.exports.at(-1);
  const target = session.exportTarget ?? { mode: 'batch', dir: null, sub: true };
  const custom = target.mode === 'custom' && target.dir;
  const dest = exportPath(target, exportDir, hook.output);
  const recent = (session.recentDirs ?? []).filter((d) => d !== target.dir);
  // Điểm Virality Predictor của video đang chọn (nếu đã chấm ở chặng trước)
  const scored = latestScores(session).find((x) => x.file === session.picks.video && x.run.status === 'done')?.run.score;

  const customBody = h('span.xp-dest__body', {}, [
    custom ? h('code.mono', { title: target.dir }, shortPath(target.dir)) : i18nText('hookstudio.xp.noFolder', 'span', { class: 'xp-dest__muted' }),
    h('span.xp-dest__actions', {}, [
      button({ labelKey: custom ? 'hookstudio.xp.changeFolder' : 'hookstudio.xp.pickFolder', size: 'sm', icon: 'FolderOpen', onClick: (e) => { e.preventDefault(); onPickFolder(); } }),
    ]),
    recent.length ? h('span.xp-recent', {}, [
      i18nText('hookstudio.xp.recent', 'span', { class: 'xp-dest__muted' }),
      ...recent.map((d) => h('button.xp-recent__chip.mono', { type: 'button', title: d, onclick: (e) => { e.preventDefault(); onTarget({ mode: 'custom', dir: d, sub: target.sub }); } }, shortPath(d).split('/').slice(-2).join('/'))),
    ]) : null,
    custom ? toggle({ labelKey: 'hookstudio.xp.sub', hintKey: 'hookstudio.xp.subHint', checked: target.sub, onChange: (v) => onTarget({ ...target, sub: v }) }) : null,
  ]);

  return h('div.stage-export', {}, [
    h('section.xp', {}, [
      h('div.xp__media', {}, items.map((it) => h('figure.xp__item', {}, [
        it.kind === 'image' ? h('img', { src: assetUrl(jobId, hookId, it.file), alt: '' }) : h('video', { src: assetUrl(jobId, hookId, it.file), controls: true, playsInline: true, preload: 'metadata' }),
        h('figcaption', {}, [i18nText(`hookstudio.xp.${it.kind}`, 'span'), h('code.mono', {}, it.name)]),
      ]))),
      h('div.xp__side', {}, [
        scored ? h('p.xp__score', {}, [higgsfieldMark({ size: 'sm' }), i18nText('hookstudio.xp.score', 'span', {}, { e: Math.round(scored.engagement ?? 0), v: Math.round(scored.virality ?? 0) }), session.scoreBest === session.picks.video ? i18nText('hookstudio.vp.best', 'strong') : null]) : null,
        i18nText('hookstudio.xp.where', 'h3'),
        h('div.xp-dests', { role: 'radiogroup', 'aria-label': t('hookstudio.xp.where') }, [
          destCard({ mode: 'batch', on: !custom, title: 'hookstudio.xp.toBatch', body: h('span.xp-dest__body', {}, h('code.mono', { title: exportDir }, shortPath(exportDir))), onPick: () => onTarget({ mode: 'batch' }) }),
          destCard({ mode: 'custom', on: Boolean(custom), title: 'hookstudio.xp.toCustom', body: customBody, onPick: () => (target.dir ? onTarget({ mode: 'custom', dir: target.dir, sub: target.sub }) : onPickFolder()) }),
        ]),
        h('div.xp-final', {}, [
          i18nText('hookstudio.xp.dir', 'span', { class: 'xp-final__label' }),
          h('p.xp__dir.mono', { title: dest }, shortPath(dest)),
          nonAscii(dest) ? h('p.xp-final__warn', { role: 'alert' }, [icon('TriangleAlert'), i18nText('settings.output.nonAscii', 'span')]) : null,
        ]),
        i18nText('hookstudio.xp.hint', 'p', { class: 'lib-insp__muted' }),
        h('div.xp__actions', {}, [
          button({ labelKey: custom ? 'hookstudio.xp.goCustom' : 'hookstudio.xp.go', variant: 'primary', icon: 'FolderDown', disabled: !items.length, onClick: (e) => onExport(e.currentTarget) }),
          last ? button({ labelKey: 'hookstudio.xp.reveal', icon: 'FolderOpen', onClick: onReveal }) : null,
        ]),
        last ? h('div.xp__done', { role: 'status' }, [icon('CircleCheck'), i18nText('hookstudio.xp.done', 'span', {}, { n: last.files.length }), h('ul.mono', {}, [h('li.xp__done-dir', { title: last.dir }, shortPath(last.dir)), ...last.files.map((f) => h('li', {}, f))])]) : null,
      ]),
    ]),
  ]);
}
