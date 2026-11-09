// Inspector của Hook Lab (kiểu Sheet): đầu = loại + creative + tiêu đề; trạng thái Kanban, đã dùng, mức độ (C) hoặc
// loại cảnh (A/B). C: ý tưởng, start frame, nhịp theo giây, overlay, prompt + negative (nút copy), ảnh tham chiếu
// (bấm để chọn lại frame), nối với cliffhanger. A/B: player đoạn nguồn, vì sao chọn, mở creative trong Studio.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { segmented } from '../../components/ui/segmented.js';
import { toggle } from '../../components/ui/toggle.js';
import { i18nText } from '../../components/ui/text.js';
import { COLUMNS, SCENES, TAGS, frameUrl, sec, sourceLen, tagKey } from './hook-model.js';
import { heatMeter, hookTitle } from './hook-card.js';
import { sourcePlayer } from './source-player.js';

const section = (key, children, end = null) => h('section.lib-insp__section', {}, [
  h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end]),
  ...children,
]);
const prose = (text) => h('p.hl-prose', {}, text);
// Nhóm radio không có nhãn riêng (nhãn nằm ở cột trái của danh sách): đặt aria-label theo ngôn ngữ đang dùng
function labelled(key, group) {
  group.setAttribute('aria-label', t(key));
  group.dataset.i18nAttr = `aria-label:${key}`;
  return group;
}

// Khối chữ nguyên văn (prompt, negative) + nút copy ở đầu mục
function copyBlock(key, text, onCopy) {
  const copy = button({ variant: 'ghost', size: 'sm', icon: 'Copy', labelKey: 'ui.copy', class: 'hl-copy', onClick: () => onCopy(text) });
  return section(key, [h('pre.hl-code', { tabindex: '0' }, text)], copy);
}

// "0–2s: Jared ghì Brandon…" → cột giây mono thẳng hàng + mô tả
function beats(list) {
  return h('ol.hl-beats', {}, list.map((b) => {
    const m = /^\s*([\d.,]+\s*[–-]\s*[\d.,]+\s*s)\s*:?\s*(.*)$/.exec(b);
    return h('li.hl-beats__row', {}, m ? [h('span.hl-beats__t.mono', {}, m[1].replace(/\s+/g, '')), h('span', {}, m[2])] : [h('span.hl-beats__t'), h('span', {}, b)]);
  }));
}

function refsGrid(hk, onPickRef) {
  return h('ul.hl-refs', {}, hk.refs.map((r, i) => h('li', {}, h('button.hl-ref', {
    type: 'button',
    onclick: () => onPickRef(i),
    dataset: { exported: r.file ? 'true' : 'false' },
  }, [
    h('span.hl-ref__img', {}, [
      h('img', { src: frameUrl(hk.jobId, r.ep, r.t), alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.classList.add('is-missing') }),
      r.file ? h('span.hl-ref__done', {}, icon('Check')) : null,
    ]),
    h('span.hl-ref__who', { title: r.who }, r.who),
    h('span.hl-ref__at.mono', {}, `${r.ep} @ ${sec(r.t)}`),
  ]))));
}

export function hookInspector(hk, job, actions, { hideSource = false, hideBrief = false } = {}) {
  const { onPatch, onCopy, onPickRef, onExportRefs, onWriteDocs, onOpenStudio } = actions;
  const isC = hk.type === 'C';
  const exported = hk.refs.filter((r) => r.file).length;

  const status = labelled('hooklab.insp.status', segmented({
    size: 'sm', value: hk.status,
    options: COLUMNS.map((c) => ({ value: c, labelKey: `hooklab.col.${c}` })),
    onChange: (v) => onPatch({ status: v }),
  }));
  const used = toggle({ labelKey: 'hooklab.insp.used', hintKey: 'hooklab.insp.usedHint', checked: hk.used, onChange: (v) => onPatch({ used: v }) });
  const level = isC
    ? labelled('hooklab.insp.tag', segmented({ size: 'sm', value: hk.tag, options: TAGS.map((tg) => ({ value: tg, labelKey: `hooklab.tag.${tagKey(tg)}` })), onChange: (v) => onPatch({ tag: v }) }))
    : menuSelect({ ariaKey: 'hooklab.insp.scene', variant: 'field', align: 'end', value: hk.scene, options: SCENES.map((s) => ({ value: s, labelKey: `hooklab.scene.${s}` })), onChange: (v) => onPatch({ scene: v }) });

  const controls = h('dl.insp-list.hl-controls', {}, [
    h('div.insp-list__row', {}, [i18nText('hooklab.insp.status', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value', {}, status)]),
    h('div.insp-list__row', {}, [i18nText(isC ? 'hooklab.insp.tag' : 'hooklab.insp.scene', 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value', {}, [
      level,
      !isC && hk.sceneGuess ? i18nText('hooklab.insp.sceneGuess', 'span', { class: 'hl-guess' }) : null,
    ])]),
  ]);

  // F16: Xưởng hook AI đã hiện ý tưởng/nhịp/overlay ở chặng Ý tưởng → Inspector không lặp lại (hideBrief)
  const brief = isC && !hideBrief;
  const parts = isC ? [
    brief && hk.idea ? section('hooklab.insp.idea', [prose(hk.idea)]) : null,
    brief && hk.startFrame ? section('hooklab.insp.startFrame', [prose(hk.startFrame)]) : null,
    brief && hk.beats?.length ? section('hooklab.insp.beats', [beats(hk.beats)], h('span.mono', {}, String(hk.beats.length))) : null,
    brief && hk.overlay ? section('hooklab.insp.overlay', [h('p.hl-overlay', {}, hk.overlay)]) : null,
    hk.prompt ? copyBlock('hooklab.insp.prompt', hk.prompt, (text) => onCopy(text, 'hooklab.copiedPrompt')) : null,
    hk.negative ? copyBlock('hooklab.insp.negative', hk.negative, (text) => onCopy(text, 'hooklab.copiedNegative')) : null,
    hk.refs.length ? section('hooklab.insp.refs', [refsGrid(hk, onPickRef), i18nText('hooklab.insp.refsHint', 'p', { class: 'lib-insp__muted' })], h('span.mono', {}, `${exported}/${hk.refs.length}`)) : null,
    brief && hk.cliffLink ? section('hooklab.insp.cliff', [prose(hk.cliffLink)]) : null,
  ] : [
    // F16: khu làm việc đã có player lớn thì Inspector không phát thêm bản thứ hai
    hk.source && hk.media && !hideSource ? section('hooklab.insp.source', [sourcePlayer(hk)], h('span.mono', {}, `${sec(sourceLen(hk))}s`)) : null,
    hk.source && !hk.media ? section('hooklab.insp.source', [h('p.mono', {}, `${hk.source.ep} @ ${sec(hk.source.t)}–${sec(hk.source.end)}`), i18nText('hooklab.insp.noMedia', 'p', { class: 'lib-insp__muted' })]) : null,
    hk.why ? section('hooklab.insp.why', [prose(hk.why)]) : null,
  ];

  const foot = h('footer.lib-insp__foot', {}, [
    isC && hk.refs.length ? button({ labelKey: 'hooklab.insp.exportRefs', variant: 'primary', icon: 'ImageDown', class: 'hl-export-refs', onClick: (e) => onExportRefs(e.currentTarget) }) : null,
    !isC ? button({ labelKey: 'hooklab.insp.openStudio', variant: 'primary', icon: 'Film', onClick: onOpenStudio }) : null,
    button({ labelKey: job?.batchDir ? 'hooklab.insp.writeDocs' : 'hooklab.insp.writeDocsLocked', variant: 'secondary', icon: 'FileText', disabled: !job?.batchDir, onClick: (e) => onWriteDocs(e.currentTarget) }),
    i18nText(job?.batchDir ? 'hooklab.insp.docsHint' : 'hooklab.insp.docsLockedHint', 'p', { class: 'lib-insp__muted hl-foot-hint' }, { dir: job?.batchDir?.split('/').pop() ?? '' }),
  ]);

  return h('div.lib-insp.hl-insp', {}, [
    h('header.lib-insp__head', {}, [
      h('div.lib-insp__tags', {}, [badge({ tone: hk.type }), h('span.lib-insp__code.mono', {}, hk.output), heatMeter(hk.tag)]),
      h('h3.hl-insp__title', {}, hookTitle(hk)),
      h('p.lib-insp__path', {}, [job?.title ?? '', ' · ', h('span.mono', {}, job?.batch ?? '')]),
    ]),
    controls,
    used,
    ...parts,
    foot,
  ]);
}
