// Tab Quét ngược: chọn folder video export → tích video → chọn phim → "Quét N video". Server so khung với các tập
// gốc (chạy nền, SSE tiến độ, hủy được). Kết quả: mỗi video một dòng (ID · dải scenario · chữ scenario), bấm mở
// Inspector để sửa tay. Các lần quét trước chọn lại được.
import { h } from '../../lib/dom.js';
import { t, getLang } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { formatDate, shortPath } from '../../lib/format.js';
import { alert } from '../../components/ui/alert.js';
import { button, setLoading } from '../../components/ui/button.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { progress } from '../../components/ui/progress.js';
import { toast } from '../../components/ui/toast.js';
import { toggle } from '../../components/ui/toggle.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { guessSeries } from './rename-model.js';
import { matchStrip } from './match-strip.js';
import { matchInspector } from './match-inspector.js';
import { doneCount, isActive, maxDur, shownScenario } from './match-model.js';

const memory = { dir: null, videos: [], picked: new Set(), seriesId: null, timer: true, matchId: null, selected: 0 };

export function matchTab({ series, events, onInspect }) {
  let history = [];
  let rec = null;
  const offs = [];
  const el = h('div.rp-tab.rp-match');
  const form = h('div.rp-match__form');
  const results = h('section.rp-match__results');
  el.append(form, results);

  async function pick() {
    try {
      const res = await api('/system/pick-folder', { method: 'POST', body: { prompt: t('reports.match.pickPrompt') } });
      if (!res.path) return;
      const { dir, videos } = await api(`/exports/videos?dir=${encodeURIComponent(res.path)}`);
      Object.assign(memory, { dir, videos, picked: new Set(videos.map((v) => v.file)) });
      memory.seriesId = guessSeries(series.get().list, dir) ?? memory.seriesId;
      renderForm();
    } catch (err) {
      failToast(err);
    }
  }

  function renderForm() {
    const list = (series.get().list ?? []).filter((s) => s.id);
    const n = memory.videos.filter((v) => memory.picked.has(v.file)).length;
    const startBtn = button({
      label: i18nText('reports.match.start', 'span', {}, { n }), variant: 'primary', icon: 'FolderSearch',
      disabled: !n || !memory.seriesId || isActive(rec), onClick: (e) => start(e.currentTarget),
    });
    const videoList = memory.videos.length
      ? h('ul.rp-videos', {}, memory.videos.map((v) => h('li', {}, h('label.rp-video', {}, [
        h('input', { type: 'checkbox', checked: memory.picked.has(v.file), onchange: (e) => { if (e.target.checked) memory.picked.add(v.file); else memory.picked.delete(v.file); renderForm(); } }),
        h('span.rp-file', { title: v.name }, v.name),
        h('span.mono.rp-muted', {}, `${(v.size / 1e6).toFixed(0)} MB`),
      ]))))
      : memory.dir ? i18nText('reports.rename.noVideos', 'p', { class: 'rp-muted' }) : null;
    form.replaceChildren(...[
      h('div.rp-form', {}, [
        h('div.rp-pick', {}, [
          i18nText('reports.match.folder', 'span', { class: 'rp-form__label' }),
          h('span.rp-pick__path.mono', { title: memory.dir ?? '' }, memory.dir ? shortPath(memory.dir) : t('reports.rename.noFolder')),
          button({ labelKey: 'reports.rename.pick', icon: 'FolderOpen', onClick: pick }),
        ]),
        h('label.rp-field', {}, [i18nText('reports.rename.series', 'span', { class: 'rp-form__label' }), menuSelect({
          ariaKey: 'reports.rename.series', variant: 'field', align: 'start', value: memory.seriesId ?? '',
          options: [{ value: '', labelKey: 'reports.match.pickSeries' }, ...list.map((s) => ({ value: s.id, label: s.title }))],
          onChange: (v) => { memory.seriesId = v || null; renderForm(); },
        })]),
        h('div.rp-field.rp-field--toggle', {}, toggle({ labelKey: 'reports.match.timer', hintKey: 'reports.match.timerHint', checked: memory.timer, onChange: (v) => { memory.timer = v; } })),
      ]),
      videoList,
      memory.dir ? h('div.rp-actions', {}, [i18nText('reports.match.hint', 'p', { class: 'rp-muted' }), startBtn]) : null,
    ].filter(Boolean));
  }

  async function start(btn) {
    setLoading(btn, true);
    try {
      rec = await api('/exports/match', { method: 'POST', body: { seriesId: memory.seriesId, files: memory.videos.filter((v) => memory.picked.has(v.file)).map((v) => v.file), timer: memory.timer } });
      memory.matchId = rec.id;
      memory.selected = 0;
      history = [rec, ...history];
      renderAll();
    } catch (err) {
      failToast(err);
      if (btn.isConnected) setLoading(btn, false);
    }
  }

  async function edit(body) {
    try {
      rec = await api(`/exports/match/${rec.id}/videos/${memory.selected}`, { method: 'PUT', body });
      renderResults();
    } catch (err) {
      failToast(err);
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ messageKey: 'reports.match.copied', tone: 'ok', duration: 2500 });
    } catch {
      toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
    }
  }

  function showInspector() {
    const v = rec?.videos?.[memory.selected];
    onInspect(v?.status === 'done' ? matchInspector(rec, memory.selected, { onEdit: edit, onCopy: copy }) : null);
  }

  function historyMenu() {
    if (history.length < 2) return null;
    return menuSelect({
      ariaKey: 'reports.match.history', variant: 'compact', align: 'end', value: rec.id,
      options: history.map((m) => ({ value: m.id, label: `${formatDate(m.at, getLang())} · ${m.title}`, short: formatDate(m.at, getLang()) })),
      onChange: async (id) => {
        rec = await api(`/exports/match/${id}`).catch(() => rec);
        memory.matchId = rec.id;
        memory.selected = 0;
        renderResults();
      },
    });
  }

  function renderResults() {
    if (!rec) {
      onInspect(null);
      return results.replaceChildren(memory.dir ? '' : emptyState({ illustration: 'reports', titleKey: 'reports.match.emptyTitle', bodyKey: 'reports.match.emptyBody', actionKey: 'reports.match.pick', actionIcon: 'FolderOpen', onAction: pick }));
    }
    const c = doneCount(rec);
    const head = h('div.rp-section-head', {}, [
      i18nText('reports.match.results', 'h2'),
      h('span.mono.rp-muted', {}, `${c.done}/${c.total}`),
      h('span.rp-section-head__end', {}, historyMenu()),
    ]);
    const running = isActive(rec) ? h('div.rp-progress', {}, [
      progress({ value: Math.round((rec.pct ?? 0) * 100), max: 100, labelKey: 'reports.match.progress' }),
      i18nText(rec.status === 'queued' ? 'reports.match.queued' : 'reports.match.running', 'span', { class: 'rp-muted' }),
      button({ labelKey: 'reports.match.cancel', variant: 'ghost', size: 'sm', icon: 'X', onClick: () => api(`/exports/match/${rec.id}/cancel`, { method: 'POST' }).catch(failToast) }),
    ]) : null;
    const status = rec.status === 'error' || rec.status === 'canceled' ? alert({ tone: rec.status === 'error' ? 'err' : 'warn', titleKey: `reports.match.status.${rec.error === 'INTERRUPTED' ? 'interrupted' : rec.status}` }) : null;
    const scale = maxDur(rec.videos);
    const rows = h('ol.mresults', {}, rec.videos.map((v, i) => h('li', {}, h('button.mresult', {
      type: 'button', 'aria-pressed': String(i === memory.selected), disabled: v.status !== 'done',
      onclick: () => { memory.selected = i; renderResults(); },
    }, [
      h('span.mresult__id.mono', { title: v.name }, v.exportId ?? v.name),
      v.status === 'done' ? matchStrip(v, scale) : i18nText(`reports.match.video.${v.status}`, 'span', { class: 'rp-muted mresult__wait' }),
      h('span.mresult__scenario', { title: shownScenario(v) }, v.status === 'done' ? shownScenario(v) : ''),
    ]))));
    results.replaceChildren(...[head, running, status, rows, legend()].filter(Boolean));
    showInspector();
  }

  const legend = () => h('ul.mlegend', {}, ['ai-hook', 'payoff', 'body', 'end-card'].map((r) => h('li', { dataset: { role: r } }, [h('span.mlegend__swatch'), i18nText(`reports.match.role.${r}`)])));

  function renderAll() {
    renderForm();
    renderResults();
  }

  // Nghe SSE chừng nào tab còn trên trang; rời màn Báo cáo (router gỡ node) thì tự hủy như lib/watch.js
  let mounted = false;
  const destroy = () => offs.splice(0).forEach((off) => off());
  const live = (fn) => (p) => {
    if (el.isConnected) mounted = true;
    else if (mounted) return destroy();
    return fn(p);
  };
  offs.push(events.on('match-progress', live((p) => {
    if (rec?.id !== p.id) return;
    rec = { ...rec, pct: p.pct, status: 'running' };
    if (el.isConnected) renderResults();
  })));
  offs.push(events.on('match-done', live(async (p) => {
    if (rec?.id !== p.id) return;
    rec = await api(`/exports/match/${p.id}`).catch(() => rec);
    if (!el.isConnected) return;
    renderAll();
    toast({ messageKey: `reports.match.done.${p.status}`, messageVars: { n: doneCount(rec).done }, tone: p.status === 'done' ? 'ok' : 'warn' });
  })));

  async function load() {
    try {
      ({ matches: history } = await api('/exports/matches'));
      const keep = history.find((m) => m.id === memory.matchId) ?? history[0] ?? null;
      rec = keep;
      memory.matchId = keep?.id ?? null;
    } catch {
      history = [];
    }
    renderAll();
  }

  renderAll();
  load();
  return { el, render: () => {}, destroy };
}
