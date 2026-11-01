// Inspector khi chọn một công cụ: trạng thái, phiên bản, đường dẫn, công dụng, lệnh cài/đăng nhập kèm nút sao chép.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { copyText } from './parts.js';
import { TOOL_NAME, toolStatus, needsAction, formatSize } from './tool-status.js';

export function commandBlock(command) {
  return h('div.set-cmd', {}, [
    h('code.set-cmd__text.mono', {}, command),
    button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Copy', tooltipKey: 'ui.copy', onClick: () => copyText(command) }),
  ]);
}

const item = (labelKey, value, mono = true) => (value
  ? h('div.insp-list__row', {}, [i18nText(labelKey, 'dt', { class: 'insp-list__key' }), h(`dd.insp-list__value${mono ? '.mono' : ''}`, {}, value)])
  : null);

export function toolInspector(name, tool) {
  const st = toolStatus(name, tool);
  const hintKey = name === 'claude' && tool?.ok && !tool.loggedIn ? 'env.howLogin' : 'env.howInstall';
  return h('div.tool-insp', {}, [
    h('header.tool-insp__head', {}, [h('h3.tool-insp__title.mono', {}, TOOL_NAME[name]), badge({ tone: st.tone, labelKey: st.key })]),
    i18nText(`env.purpose.${name}`, 'p', { class: 'tool-insp__purpose' }),
    h('dl.insp-list', {}, [
      item('env.version', tool?.version),
      item('env.size', name === 'whisperModel' ? formatSize(tool?.size, getLang()) : null),
      item('env.plan', name === 'claude' && tool?.plan ? tool.plan : null),
      item('env.path', tool?.path),
    ]),
    needsAction(name, tool) && tool?.hint
      ? h('div.tool-insp__fix', {}, [i18nText(hintKey, 'h4', { class: 'insp-list__key' }), commandBlock(tool.hint), i18nText(`env.after.${name}`, 'p', { class: 'set-row__hint' })])
      : null,
  ]);
}
