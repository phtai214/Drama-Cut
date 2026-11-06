// Panel phải của Studio (F13, mẫu Tabs của shadcn): Thông tin · Đoạn · Sub · Đánh dấu.
// Thay cho bảng phím tắt cũ (phím tắt giờ ở modal `?` / nút Phím tắt) để có chỗ cho công cụ dựng.
import { h } from '../../lib/dom.js';
import { formatDuration } from '../../lib/format.js';
import { tabs } from '../../components/ui/tabs.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { cueAt } from './studio-model.js';
import { segmentPanel } from './panel-segment.js';
import { markerList, subList } from './panel-lists.js';
import { addMarker, loadMarkers, removeMarker, saveMarkers } from './tools-model.js';

const TABS = [
  { id: 'info', labelKey: 'studio.panel.info' },
  { id: 'segment', labelKey: 'studio.panel.segment' },
  { id: 'subs', labelKey: 'studio.panel.subs' },
  { id: 'markers', labelKey: 'studio.panel.markers' },
];
const memory = { tab: 'info' };

// host: { jobId(), fps(), seek(sec), position(), actions() (edit, null khi không sửa), onMarkers(list) }
export function createStudioPanel(host) {
  let tl = null;
  let index = -1;
  let markers = [];
  let liveCue = null;
  let subs = null;
  const el = h('div.st-now');

  const info = () => {
    liveCue = h('p.st-now__cue');
    return h('div.st-info', {}, [
      tl.summary?.scenario ? h('p.st-now__scenario', {}, tl.summary.scenario) : i18nText('studio.bodyShared', 'p', { class: 'st-now__scenario' }),
      h('dl.st-now__stats', {}, [
        h('div', {}, [i18nText('studio.insp.length', 'dt'), h('dd.mono', {}, formatDuration(tl.len))]),
        h('div', {}, [i18nText('studio.insp.cuts', 'dt'), h('dd.mono', {}, String(tl.segments.length))]),
        h('div', {}, [i18nText('studio.insp.cues', 'dt'), h('dd.mono', {}, String(tl.cues.length))]),
      ]),
      h('div.st-now__live', {}, [i18nText('studio.liveCue', 'span', { class: 'st-now__live-label' }), liveCue]),
    ]);
  };

  const render = (id) => {
    if (!tl) return '';
    if (id === 'info') return info();
    if (id === 'segment') return segmentPanel({ tl, index, actions: host.actions() });
    if (id === 'subs') return (subs ??= subList({ tl, fps: host.fps(), seek: host.seek })).el;
    return markerList({ markers, fps: host.fps(), seek: host.seek, onAdd: () => panel.addMarker(), onRemove: (id2) => setMarkers(removeMarker(markers, id2)) }).el;
  };

  let tabsEl = null;
  function paint() {
    if (!tl) return el.replaceChildren();
    tabsEl = tabs({ items: TABS, active: memory.tab, renderPanel: render, onChange: (id) => { memory.tab = id; } });
    el.replaceChildren(
      h('div.st-now__head', {}, [tl.kind === 'body' ? h('span.st-tag.mono', {}, tl.body) : badge({ tone: tl.type }), h('h2.st-now__name.mono', {}, tl.name)]),
      tabsEl,
    );
  }
  // Vẽ lại riêng tab đang mở (giữ tab, không dựng lại cả panel)
  const repaintTab = (id) => {
    if (memory.tab !== id || !tabsEl) return;
    tabsEl.querySelector('.tabs__panel').replaceChildren(render(id));
  };

  function setMarkers(next) {
    markers = next;
    saveMarkers(host.jobId(), tl.name, markers);
    host.onMarkers(markers);
    repaintTab('markers');
  }

  const panel = {
    el,
    markers: () => markers,
    setTimeline(next) {
      const same = tl?.name === next.name;
      tl = next;
      subs = null;
      if (!same) {
        index = -1;
        markers = loadMarkers(host.jobId(), tl.name);
        host.onMarkers(markers);
      }
      paint();
    },
    setSelection(i) {
      index = i;
      repaintTab('segment');
    },
    setTime(sec) {
      if (liveCue) liveCue.textContent = cueAt(tl, sec)?.t.replace(/\n/g, ' ') ?? '';
      subs?.setTime(sec);
    },
    addMarker() {
      if (!tl) return;
      const next = addMarker(markers, host.position(), '', host.fps());
      if (next !== markers) setMarkers(next);
    },
  };
  return panel;
}
