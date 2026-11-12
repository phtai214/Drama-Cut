// Đổi hook của creative A/B (F09): danh sách beats payoff/hook (A: khoảng body, B: khoảng tập trả phí), điểm cao trước.
// Chọn một beat → hook 15–20s trong đúng tập đó, bám shot, không cắt câu. Hook chỉ của creative này (không đụng body).
import { h } from '../../lib/dom.js';
import { openModal } from '../../components/ui/modal.js';
import { button } from '../../components/ui/button.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { i18nText } from '../../components/ui/text.js';
import { hookChoices, hookFromBeat } from './insert-model.js';
import { clock } from './studio-model.js';

export function openHookPicker({ model, edit, timeline, onPick }) {
  const choices = hookChoices(model, edit, timeline);
  const out = edit.outputs.find((o) => o.name === timeline.name);

  const rows = choices.map((c) => h('li', {}, h('button.hook-pick__row', {
    type: 'button',
    'aria-current': c.current ? 'true' : null,
    onclick: () => {
      const { seg, desc } = hookFromBeat(model, c);
      onPick(seg, desc);
      modal.close();
    },
  }, [
    h('span.hook-pick__ep.mono', {}, c.label),
    h('span.hook-pick__tc.mono', {}, `${clock(c.t)}–${clock(c.end)}`),
    h('span.hook-pick__cell', {}, [
      h('span.hook-pick__desc', { title: c.desc }, c.desc),
      c.current ? i18nText('studio.hook.current', 'span', { class: 'hook-pick__cur' }) : null,
    ]),
    h('span.hook-pick__score.mono', {}, c.score != null ? String(c.score) : '–'),
  ])));

  const body = choices.length
    ? h('div.hook-pick', {}, [
      h('div.hook-pick__head', {}, ['studio.hook.colEp', 'studio.hook.colTime', 'studio.hook.colDesc', 'studio.hook.colScore'].map((k) => i18nText(k, 'span'))),
      h('ul.hook-pick__list', {}, rows),
    ])
    : emptyState({ illustration: 'studio', titleKey: 'studio.hook.none', bodyKey: 'studio.hook.noneBody' });

  const modal = openModal({
    titleKey: out?.type === 'B' ? 'studio.hook.titleB' : 'studio.hook.titleA', descKey: 'studio.hook.desc', width: 'lg', body,
    footer: [button({ labelKey: 'ui.cancel', onClick: () => modal.close() })],
  });
  return modal;
}
