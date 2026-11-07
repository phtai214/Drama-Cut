// Công cụ: bảng trạng thái ffmpeg / whisper / model / Claude, kiểm tra lại, timeout Claude, đường dẫn model Whisper.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { button, setLoading } from '../../components/ui/button.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { segmented } from '../../components/ui/segmented.js';
import { CLAUDE_TIMEOUT, CLAUDE_TURNS, PREF_OPTIONS, WHISPER_THREADS } from '../../state/prefs.js';
import { live, liveLang, section, settingRow, textInput } from './parts.js';
import { TOOL_ORDER, TOOL_NAME, toolStatus, needsAction } from './tool-status.js';
import { toolInspector, commandBlock } from './tool-inspector.js';

function toolsTable(env, inspector) {
  let selected = null;
  const body = h('tbody');
  const table = h('table.set-table.set-tools', {}, [
    h('thead', {}, h('tr', {}, [
      i18nText('env.tool', 'th', { scope: 'col' }),
      i18nText('env.version', 'th', { scope: 'col', class: 'is-num' }),
      i18nText('env.state', 'th', { scope: 'col', class: 'is-status' }),
    ])),
    body,
  ]);

  const select = (name, tools) => {
    selected = name;
    body.querySelectorAll('tr[data-tool]').forEach((tr) => tr.setAttribute('aria-selected', String(tr.dataset.tool === name)));
    inspector.setContent(toolInspector(name, tools[name]));
  };

  const row = (name, tools) => {
    const tool = tools[name];
    const st = toolStatus(name, tool);
    const tr = h('tr', {
      dataset: { tool: name },
      tabindex: '0',
      'aria-selected': String(selected === name),
      onclick: () => select(name, tools),
      onkeydown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select(name, tools)),
    }, [
      h('td', {}, [
        h('div.set-tools__name.mono', {}, TOOL_NAME[name]),
        tool?.path ? h('div.set-tools__path.mono', { title: tool.path }, tool.path) : null,
        // Thiếu hoặc cần đăng nhập: hiện lệnh ngay trong bảng, không bắt user phải mở Inspector
        needsAction(name, tool) && tool?.hint ? commandBlock(tool.hint) : null,
      ]),
      h('td.is-num.mono', {}, tool?.version && name !== 'whisperModel' ? tool.version : '–'),
      h('td.is-status', {}, badge({ tone: st.tone, labelKey: st.key })),
    ]);
    // Nút sao chép trong hàng không được kích hoạt chọn hàng
    tr.querySelector('.set-cmd')?.addEventListener('click', (e) => e.stopPropagation());
    return tr;
  };

  const skeletonRows = () => [h('tr.set-table__empty', {}, h('td', { colspan: 3 }, skeleton({ rows: TOOL_ORDER.length })))];

  const render = ({ data, error, loading }, prev) => {
    // Chỉ dựng lại bảng khi kết quả đổi thật: cờ loading hay lần kiểm tra lại cho cùng kết quả không làm mất
    // hàng đang chọn / focus (đã gặp ở e2e: kiểm tra lần hai về sau khi user bấm hàng)
    const same = (a, b) => a === b || JSON.stringify(a?.tools) === JSON.stringify(b?.tools);
    if (prev && error === prev.error && (data ? same(data, prev.data) : loading === prev.loading)) return;
    if (error) {
      body.replaceChildren(h('tr.set-table__empty', {}, h('td', { colspan: 3 }, [
        i18nText('errors.offline', 'p', { class: 'set-error' }),
        commandBlock('npm run dev'),
      ])));
      return;
    }
    if (!data) {
      if (loading) body.replaceChildren(...skeletonRows());
      return;
    }
    body.replaceChildren(...TOOL_ORDER.map((name) => row(name, data.tools)));
    if (selected) inspector.setContent(toolInspector(selected, data.tools[selected]));
  };
  live(env, table, render);
  return table;
}

function checkedAt(env) {
  const out = h('span.set-checked.mono');
  const render = () => {
    const at = env.get().data?.checkedAt;
    out.textContent = at ? new Date(at).toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
  };
  live(env, out, render);
  liveLang(out, render);
  return h('span.set-checked-wrap', {}, [i18nText('env.checkedAt', 'span'), out]);
}

// Ô số có giới hạn (phút timeout, lượt tối đa): ngoài khoảng thì kẹp lại, lưu khi rời ô
function numberRow(prefs, { key, range, labelKey, hintKey, unitKey }) {
  const input = textInput({
    type: 'number', mono: true, min: range.min, max: range.max, step: 1, class: 'set-number',
    value: prefs.get()[key],
    onCommit: (v) => {
      const n = Math.min(range.max, Math.max(range.min, Math.round(Number(v)) || range.min));
      input.value = n;
      prefs.set({ [key]: n });
    },
  });
  const row = settingRow({
    labelKey,
    hintKey,
    control: () => h('div.set-inline', {}, [input, i18nText(unitKey, 'span', { class: 'set-unit' })]),
  });
  row.querySelector('label').htmlFor = input.id;
  live(prefs, row, (s) => document.activeElement !== input && (input.value = s[key]));
  return row;
}

function modelRow(prefs, env) {
  const error = i18nText('settings.tools.modelAbsolute', 'p', { class: 'field__msg is-error', hidden: true });
  const input = textInput({
    mono: true, class: 'set-path', value: prefs.get().whisperModel,
    onCommit: (v) => {
      const path = v.trim();
      const ok = path.startsWith('/');
      error.hidden = ok;
      input.setAttribute('aria-invalid', String(!ok));
      if (ok && path !== prefs.get().whisperModel) prefs.set({ whisperModel: path });
    },
  });
  const row = settingRow({
    labelKey: 'settings.tools.whisperModel',
    hintKey: 'settings.tools.whisperModelHint',
    wide: true,
    control: () => h('div.set-stack', {}, [input, error]),
  });
  row.querySelector('label').htmlFor = input.id;
  // Đổi model → kiểm tra lại ngay để bảng trên cập nhật trạng thái model
  live(prefs, row, ({ whisperModel }, prev) => {
    if (document.activeElement !== input) input.value = whisperModel;
    if (prev && prev.whisperModel !== whisperModel) setTimeout(() => env.load({ refresh: true }), 400);
  });
  return row;
}

// Model Claude cho job (F14): Sonnet mặc định (ít usage), Opus khi muốn chọn hook kỹ nhất
function modelChoice(prefs) {
  const row = settingRow({
    labelKey: 'settings.tools.claudeModel',
    hintKey: 'settings.tools.claudeModelHint',
    control: (labelId) => {
      const seg = segmented({
        size: 'sm',
        value: prefs.get().claudeModel,
        options: PREF_OPTIONS.claudeModel.map((v) => ({ value: v, labelKey: `settings.tools.model_${v}` })),
        onChange: (v) => prefs.set({ claudeModel: v }),
      });
      seg.setAttribute('aria-labelledby', labelId);
      live(prefs, seg, (p) => seg.setValue(p.claudeModel));
      return seg;
    },
  });
  return row;
}

export function toolsSection({ prefs, env, inspector }) {
  const recheck = button({ labelKey: 'env.recheck', icon: 'RefreshCw', size: 'sm', onClick: () => env.load({ refresh: true }) });
  live(env, recheck, ({ loading }) => setLoading(recheck, loading));

  return section('settings.tools.title', 'settings.tools.desc', [
    toolsTable(env, inspector),
    numberRow(prefs, { key: 'claudeTimeoutMin', range: CLAUDE_TIMEOUT, labelKey: 'settings.tools.claudeTimeout', hintKey: 'settings.tools.claudeTimeoutHint', unitKey: 'settings.tools.minutes' }),
    numberRow(prefs, { key: 'whisperThreads', range: WHISPER_THREADS, labelKey: 'settings.tools.whisperThreads', hintKey: 'settings.tools.whisperThreadsHint', unitKey: 'settings.tools.threads' }),
    modelChoice(prefs),
    numberRow(prefs, { key: 'claudeMaxTurns', range: CLAUDE_TURNS, labelKey: 'settings.tools.claudeTurns', hintKey: 'settings.tools.claudeTurnsHint', unitKey: 'settings.tools.turns' }),
    modelRow(prefs, env),
  ], h('div.set-section__actions', {}, [checkedAt(env), recheck]));
}
