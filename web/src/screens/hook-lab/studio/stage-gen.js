// Chặng 3 · Ảnh khởi đầu và chặng 4 · Video (F16, cùng một khung): cài đặt theo danh mục model thật (model, tỉ lệ,
// độ phân giải, số biến thể / thời lượng), prompt sửa được, ảnh vào (ref nhân vật / ảnh khởi đầu đã chọn), báo giá
// credit rồi xác nhận mới gen, tiến độ realtime, lưới kết quả chọn được, gen lại. Dựng một lần, update() vẽ lại phần
// thay đổi (ô prompt đang gõ không bị đè).
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { button, setLoading } from '../../../components/ui/button.js';
import { menuSelect } from '../../../components/ui/menu-select.js';
import { segmented } from '../../../components/ui/segmented.js';
import { slider } from '../../../components/ui/slider.js';
import { openModal } from '../../../components/ui/modal.js';
import { i18nText } from '../../../components/ui/text.js';
import { modelOf, modelsOf } from '../../../../../server/src/services/hookgen/catalog.js';
import { runTimeline } from './studio-parts.js';
import { MAX_REFS, assetUrl, assetsOf, castUrl, defaultImageInputs, genRuns, isLive, lastQuote, liveRun } from './studio-model.js';

const sameParams = (a, b) => ['model', 'ratio', 'res', 'count', 'duration'].every((k) => a?.[k] === b?.[k]);
const row = (key, control) => h('div.gen-set', {}, [i18nText(key, 'span', { class: 'gen-set__label' }), control]);

function settings(kind, gen, onChange) {
  const model = modelOf(gen.model);
  const set = (patch) => onChange({ ...gen, ...patch });
  return h('div.gen-sets', {}, [
    row('hookstudio.gen.model', menuSelect({ ariaKey: 'hookstudio.gen.model', variant: 'field', align: 'start', value: gen.model, options: modelsOf(kind).map((m) => ({ value: m.id, label: m.name, short: m.id === modelsOf(kind)[0].id ? t('hookstudio.gen.default') : null })), onChange: (id) => set({ model: id, ratio: undefined, res: undefined, duration: undefined }) })),
    row('hookstudio.gen.ratio', segmented({ size: 'sm', value: gen.ratio, options: model.ratios.map((r) => ({ value: r, label: r })), onChange: (v) => set({ ratio: v }) })),
    row('hookstudio.gen.res', segmented({ size: 'sm', value: gen.res, options: model.res.options.map((r) => ({ value: r, label: r })), onChange: (v) => set({ res: v }) })),
    kind === 'image'
      ? row('hookstudio.gen.count', segmented({ size: 'sm', value: String(gen.count), options: ['1', '2', '3', '4'].map((n) => ({ value: n, label: n })), onChange: (v) => set({ count: Number(v) }) }))
      : model.durations.options
        ? row('hookstudio.gen.duration', segmented({ size: 'sm', value: String(gen.duration), options: model.durations.options.map((d) => ({ value: String(d), label: `${d}s` })), onChange: (v) => set({ duration: Number(v) }) }))
        : h('div.gen-set.is-slider', {}, slider({ labelKey: 'hookstudio.gen.duration', min: model.durations.min, max: model.durations.max, step: 1, value: gen.duration, format: (v) => `${v}s`, onChange: (v) => set({ duration: v }) })),
  ]);
}

function tile(a, { kind, picked, jobId, hookId, onPick, onZoom }) {
  const src = assetUrl(jobId, hookId, a.file);
  return h('figure.gen-tile', { dataset: { picked: String(picked) } }, [
    h('button.gen-tile__media', { type: 'button', 'aria-label': t('hookstudio.gen.zoom'), onclick: () => onZoom(a) }, kind === 'image'
      ? h('img', { src, alt: '', loading: 'lazy', decoding: 'async' })
      : h('video', { src, muted: true, playsInline: true, preload: 'metadata', loop: true, onmouseenter: (e) => e.target.play().catch(() => {}), onmouseleave: (e) => e.target.pause() })),
    h('figcaption.gen-tile__foot', {}, [
      h('label.gen-tile__pick', {}, [h('input', { type: 'radio', name: `pick-${kind}`, checked: picked, onchange: () => onPick(a.file) }), i18nText(picked ? 'hookstudio.gen.picked' : 'hookstudio.gen.pick', 'span')]),
      h('span.mono', {}, a.runId.slice(-4)),
    ]),
  ]);
}

function zoom(kind, url) {
  const m = openModal({ titleKey: kind === 'image' ? 'hookstudio.gen.zoomImage' : 'hookstudio.gen.zoomVideo', width: 'lg', body: h('div.gen-zoom', {}, kind === 'image' ? h('img', { src: url, alt: '' }) : h('video', { src: url, controls: true, autoplay: true, playsInline: true })) });
  return m;
}

export function stageGen({ kind, session: first, cast, jobId, hookId, connected, onPatch, onGenerate, onCancel, onBack }) {
  let session = first;
  let inputs = kind === 'image' ? defaultImageInputs(cast) : [];
  let waitingQuote = false;
  const setsSlot = h('div');
  const prompt = h('textarea.gen-prompt__input.mono', { rows: 6, 'aria-label': t(`hookstudio.gen.prompt_${kind}`), value: first.prompts[kind] });
  prompt.value = first.prompts[kind];
  prompt.addEventListener('change', () => onPatch({ prompts: { [kind]: prompt.value } }));
  const inputsSlot = h('div.gen-inputs');
  const runSlot = h('div.gen-run');
  const grid = h('div.gen-grid', { 'aria-live': 'polite' });
  const quoteText = h('span.gen-quote', { 'aria-live': 'polite' });
  const genBtn = button({ labelKey: kind === 'image' ? 'hookstudio.gen.goImage' : 'hookstudio.gen.goVideo', variant: 'primary', icon: 'Sparkles', onClick: () => start() });
  const quoteBtn = button({ labelKey: 'hookstudio.gen.quote', icon: 'Coins', onClick: () => quote() });
  const reason = h('p.gen-reason');

  const body = () => ({ kind, params: session.gen[kind], prompt: prompt.value.trim(), inputs: kind === 'image' ? inputs : session.picks.image ? [`asset:${session.picks.image}`] : [] });
  const quoteFresh = () => {
    const q = lastQuote(session, kind);
    return q && sameParams(q.params, session.gen[kind]) && q.prompt === prompt.value.trim() && q.cost != null ? q : null;
  };
  // Nút quay ngay khi bấm (server có thể đang kiểm Higgsfield vài giây trước khi lượt hiện ra)
  let pending = false;
  async function send(b, btn) {
    pending = true;
    setLoading(btn, true);
    try {
      await onGenerate(b);
    } finally {
      pending = false;
      setLoading(btn, false);
      update(session);
    }
  }
  function quote() {
    waitingQuote = false;
    send({ ...body(), quote: true }, quoteBtn);
  }
  function confirm(q) {
    const m = openModal({
      titleKey: 'hookstudio.gen.confirmTitle', width: 'sm',
      body: h('div.gen-confirm', {}, [
        h('p.gen-confirm__cost', {}, [icon('Coins'), i18nText('hookstudio.gen.cost', 'span', {}, { n: q.cost })]),
        h('dl.gen-confirm__list', {}, [
          h('div', {}, [i18nText('hookstudio.gen.model', 'dt'), h('dd.mono', {}, modelOf(session.gen[kind].model).name)]),
          h('div', {}, [i18nText('hookstudio.gen.settings', 'dt'), h('dd.mono', {}, [session.gen[kind].ratio, session.gen[kind].res, kind === 'image' ? `×${session.gen[kind].count}` : `${session.gen[kind].duration}s`].join(' · '))]),
        ]),
        i18nText('hookstudio.gen.confirmHint', 'p', { class: 'lib-insp__muted' }),
      ]),
      footer: [button({ labelKey: 'ui.cancel', onClick: () => m.close() }), button({ labelKey: 'hookstudio.gen.confirm', variant: 'primary', icon: 'Sparkles', onClick: () => { m.close(); send(body(), genBtn); } })],
    });
  }
  function start() {
    const q = quoteFresh();
    if (q) return confirm(q);
    waitingQuote = true;
    send({ ...body(), quote: true }, genBtn);
  }

  function paintInputs() {
    if (kind === 'video') {
      inputsSlot.replaceChildren(h('div.gen-start', {}, session.picks.image
        ? [h('img', { src: assetUrl(jobId, hookId, session.picks.image), alt: '' }), h('div', {}, [i18nText('hookstudio.gen.startImage', 'strong'), button({ labelKey: 'hookstudio.gen.changeStart', size: 'sm', variant: 'ghost', icon: 'ArrowLeft', onClick: onBack })])]
        : [i18nText('hookstudio.lock.noStartImage', 'p')]));
      return;
    }
    const shots = cast.flatMap((c) => c.shots.filter((x) => x.file).map((x) => ({ ...x, who: c.who, place: c.place, key: `cast:${x.file}` })));
    inputsSlot.replaceChildren(h('div.gen-refs', {}, [
      h('div.gen-refs__head', {}, [i18nText('hookstudio.gen.refs', 'span', { class: 'gen-set__label' }), i18nText('hookstudio.gen.refsHint', 'span', { class: 'gen-refs__hint' }, { n: MAX_REFS })]),
      h('div.gen-refs__list', {}, shots.length ? shots.map((x) => {
        const at = inputs.indexOf(x.key);
        const on = at >= 0;
        const label = `${x.who} · ${t(x.place ? 'hookstudio.cast.place' : `hookstudio.cast.${x.kind}`)}`;
        return h('button.gen-ref', { type: 'button', 'aria-pressed': String(on), 'aria-label': on ? `@Image${at + 1} · ${label}` : label, dataset: { tip: on ? `@Image${at + 1} · ${label}` : label }, onclick: () => {
          inputs = on ? inputs.filter((k) => k !== x.key) : [...inputs, x.key].slice(-MAX_REFS);
          paintInputs();
        } }, [h('img', { src: castUrl(jobId, hookId, x.file), alt: '' }), on ? h('span.gen-ref__on.mono', {}, String(at + 1)) : null]);
      }) : i18nText('hookstudio.cast.none', 'span', { class: 'lib-insp__muted' })),
    ]));
  }

  function update(next) {
    const before = session;
    session = next;
    if (!before || before.gen[kind] !== next.gen[kind] || !setsSlot.firstChild) setsSlot.replaceChildren(settings(kind, next.gen[kind], (g) => onPatch({ gen: { [kind]: g } })));
    if (document.activeElement !== prompt && prompt.value !== next.prompts[kind]) prompt.value = next.prompts[kind];
    paintInputs();
    const live = liveRun(next);
    const last = live?.kind === kind ? live : [...next.runs].reverse().find((r) => r.kind === kind && r.status !== 'quoted') ?? null;
    runSlot.replaceChildren(runTimeline(last, { onCancel, onRetry: () => start() }) ?? '');
    const q = lastQuote(next, kind);
    quoteText.replaceChildren(q?.cost != null ? i18nText('hookstudio.gen.cost', 'span', {}, { n: q.cost }) : '');
    const assets = assetsOf(next, kind).reverse();
    grid.replaceChildren(...(assets.length
      ? assets.map((a) => tile(a, { kind, jobId, hookId, picked: next.picks[kind] === a.file, onPick: (file) => onPatch({ picks: { [kind]: file } }), onZoom: (x) => zoom(kind, assetUrl(jobId, hookId, x.file)) }))
      : [h('div.gen-empty', {}, [icon(kind === 'image' ? 'Image' : 'Clapperboard'), i18nText(`hookstudio.gen.empty_${kind}`, 'p')])]));
    const busy = isLive(live) || pending;
    const lock = !connected ? 'hfOff' : kind === 'video' && !next.picks.image ? 'noStartImage' : !prompt.value.trim() ? 'noPrompt' : busy ? 'busy' : null;
    genBtn.disabled = Boolean(lock);
    quoteBtn.disabled = Boolean(lock);
    reason.replaceChildren(lock ? i18nText(`hookstudio.lock.${lock}`, 'span') : '');
    if (!pending) setLoading(genBtn, isLive(live) && live?.status !== 'quoting');
    // Bấm Gen khi chưa có giá: chờ lượt báo giá xong thì mở hộp xác nhận
    const fresh = quoteFresh();
    if (waitingQuote && fresh && !busy) { waitingQuote = false; confirm(fresh); }
    if (waitingQuote && q?.status === 'error') waitingQuote = false;
    genBtn.querySelector('.btn__label').textContent = t(genRuns(next, kind).length ? 'hookstudio.gen.again' : kind === 'image' ? 'hookstudio.gen.goImage' : 'hookstudio.gen.goVideo');
  }

  const el = h(`div.stage-gen.is-${kind}`, {}, [
    h('section.gen-panel', {}, [
      setsSlot,
      inputsSlot,
      h('div.gen-prompt', {}, [h('div.gen-prompt__head', {}, [i18nText(`hookstudio.gen.prompt_${kind}`, 'label'), i18nText('hookstudio.gen.promptHint', 'span')]), prompt]),
      h('div.gen-actions', {}, [quoteText, reason, quoteBtn, genBtn]),
      runSlot,
    ]),
    h('section.gen-results', {}, [h('header.gen-results__head', {}, [i18nText(`hookstudio.gen.results_${kind}`, 'h3'), h('span.mono', {}, '')]), grid]),
  ]);
  update(first);
  return { el, update };
}
