// Khu làm việc cho hook A/B (cắt từ phim, F16 giữ chức năng F10): player đoạn nguồn lớn, thông số đoạn, vì sao Claude
// chọn, mở creative trong Studio. Hook phim không có xưởng gen (chỉ hook C mới gen bằng AI).
import { h } from '../../lib/dom.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { sourcePlayer } from './source-player.js';
import { hookTitle } from './hook-card.js';
import { sec, sourceLen } from './hook-model.js';

const fact = (key, value) => h('div.hl-fact', {}, [i18nText(key, 'dt'), h('dd.mono', {}, value)]);

export function hookAbDetail(hk, job, { onOpenStudio }) {
  const s = hk.source;
  return h('section.hl-ab', { 'aria-labelledby': 'hl-ab-title' }, [
    h('header.hl-ws__head', {}, [
      h('div.hl-ws__tags', {}, [badge({ tone: hk.type }), h('span.mono', {}, hk.output), h('span.hl-ws__job', {}, [job?.title ?? '', ' · ', h('span.mono', {}, job?.batch ?? '')])]),
      h('h2.hl-ws__title', { id: 'hl-ab-title' }, hookTitle(hk)),
    ]),
    h('div.hl-ab__body', {}, [
      h('div.hl-ab__stage', {}, s && hk.media ? sourcePlayer(hk) : i18nText('hooklab.insp.noMedia', 'p', { class: 'lib-insp__muted' })),
      h('div.hl-ab__side', {}, [
        s ? h('dl.hl-facts', {}, [
          fact('hookstudio.ab.episode', s.ep),
          fact('hookstudio.ab.range', `${sec(s.t)}–${sec(s.end)}s`),
          fact('hookstudio.ab.length', `${sec(sourceLen(hk))}s`),
        ]) : null,
        hk.scene ? h('p.hl-ab__scene', {}, i18nText(`hooklab.scene.${hk.scene}`)) : null,
        hk.why ? h('div.hl-ab__why', {}, [i18nText('hooklab.insp.why', 'h3'), h('p.hl-prose', {}, hk.why)]) : null,
        i18nText('hookstudio.ab.noStudio', 'p', { class: 'hl-ab__note' }),
        button({ labelKey: 'hooklab.insp.openStudio', variant: 'primary', icon: 'Film', onClick: onOpenStudio }),
      ]),
    ]),
  ]);
}
