// Nút Claude ở thanh trên (F15): logo Claude gốc sáng màu khi Claude Code đã cài + đăng nhập, xám khi chưa.
// Rê thấy trạng thái (tooltip); bấm mở popover: trạng thái, phiên bản, gói, model mặc định từng việc, lệnh cần chạy
// khi chưa sẵn sàng, Kiểm tra lại, mở Cài đặt › Công cụ.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { anchorBelow } from '../../lib/popover.js';
import { navigate } from '../../router.js';
import { claudeState } from '../../state/env.js';
import { TASKS } from '../../../../server/src/services/jobs/claude-tasks.js';
import { button, setLoading } from '../ui/button.js';
import { claudeMark } from '../ui/claude-mark.js';
import { i18nText } from '../ui/text.js';

const row = (key, value) => h('div.cls__row', {}, [i18nText(key, 'dt'), h('dd', {}, value)]);
const mono = (v) => h('span.mono', {}, v ?? '–');

export function createClaudeStatus(env, prefs) {
  const mark = h('span.cls-trigger__mark');
  const trigger = h('button.cls-trigger', { type: 'button', popovertarget: 'claude-status', 'aria-haspopup': 'dialog', dataset: { tipSide: 'left' } }, [mark, h('span.cls-trigger__text', {}, 'Claude')]);

  const head = h('header.cls__head');
  const body = h('dl.cls__list');
  const hint = h('div.cls__hint');
  const recheck = button({ size: 'sm', variant: 'secondary', icon: 'RefreshCw', labelKey: 'env.recheck', onClick: () => env.load({ refresh: true }) });
  const settings = button({ size: 'sm', variant: 'ghost', icon: 'Settings2', labelKey: 'shell.claudePanel.settings', onClick: () => { panel.hidePopover(); navigate('settings'); } });
  const panel = h('div.cls.popover-glass', { id: 'claude-status', popover: 'auto', role: 'dialog', 'aria-label': 'Claude Code' }, [head, body, hint, h('footer.cls__foot', {}, [settings, recheck])]);
  anchorBelow(panel, trigger, { align: 'end' });
  panel.addEventListener('toggle', (e) => trigger.setAttribute('aria-expanded', String(e.newState === 'open')));

  function modelsNode() {
    const tasks = prefs.get().claudeTasks;
    return h('span.cls__models', {}, TASKS.map((tk) => h('span.ctp-pass', {}, [
      i18nText(`claude.taskShort.${tk}`, 'span'),
      h('span.ctp-pass__cfg', {}, [i18nText(`claude.model.${tasks[tk].model}`, 'span'), h('span', {}, ' · '), i18nText(`claude.effort.${tasks[tk].effort}`, 'span')]),
    ])));
  }

  function sync() {
    const s = env.get();
    const state = claudeState(s);
    const c = s.data?.tools?.claude ?? {};
    const key = `shell.claude.${state}`;
    trigger.dataset.state = state;
    trigger.dataset.tip = t(key);
    trigger.dataset.i18nAttr = `data-tip:${key}`;
    trigger.setAttribute('aria-label', `Claude: ${t(key)}`);
    mark.replaceChildren(claudeMark({ off: state !== 'ready', size: 'md' }));

    head.replaceChildren(
      claudeMark({ off: state !== 'ready', size: 'lg' }),
      h('div.cls__title', {}, [h('strong', {}, 'Claude Code'), i18nText(key, 'span', { class: 'cls__state', dataset: { state } })]),
    );
    body.replaceChildren(
      row('shell.claudePanel.version', mono(c.version)),
      row('shell.claudePanel.plan', mono(c.plan)),
      row('shell.claudePanel.models', modelsNode()),
    );
    // Chưa sẵn sàng: lệnh cần chạy (cài / đăng nhập), chọn được để copy
    hint.hidden = state === 'ready' || state === 'checking' || !c.hint;
    hint.replaceChildren(i18nText('shell.claudePanel.run', 'span'), h('code.mono', {}, c.hint ?? ''));
    setLoading(recheck, Boolean(s.loading));
  }

  sync();
  env.subscribe(sync);
  prefs.subscribe((n, p) => n.claudeTasks !== p.claudeTasks && sync());
  return { trigger, panel };
}
