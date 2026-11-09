// Chặng 3 · Ảnh khởi đầu và chặng 4 · Video (F16, cùng một khung): cài đặt theo đủ danh mục model Higgsfield, credit
// realtime theo thời lượng / số ảnh, prompt có tham chiếu "@ImageN" (gõ @ chọn ảnh), báo giá chính xác rồi xác nhận mới
// gen, tiến độ realtime, lưới kết quả chọn được, gen lại. Video: @Image1 luôn là ảnh khởi đầu; ảnh thêm chỉ khi model
// nhận ảnh tham chiếu. Dựng một lần, update() vẽ lại phần đổi (ô prompt đang gõ không bị đè).
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { button, setLoading } from '../../../components/ui/button.js';
import { openModal } from '../../../components/ui/modal.js';
import { i18nText } from '../../../components/ui/text.js';
import { modelOf, resLabelOf } from '../../../../../server/src/services/hookgen/catalog.js';
import { priceKey } from '../../../../../server/src/services/hookgen/pricing-model.js';
import { runTimeline } from './studio-parts.js';
import { genSettings } from './gen-settings.js';
import { promptEditor } from './prompt-editor.js';
import { assetUrl, assetsOf, castUrl, clock, defaultImageInputs, elapsedSec, genRuns, isLive, jobStatuses, lastQuote, liveRun } from './studio-model.js';

const sameParams = (a, b) => ['model', 'ratio', 'res', 'quality', 'count', 'duration'].every((k) => (a?.[k] ?? null) === (b?.[k] ?? null));
// Bảng giá dùng chung mọi hook trong phiên (server cũng cache 24h)
const priceCache = new Map();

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

// Ô giữ chỗ trong lưới khi lượt gen đang chạy: thấy ngay nó còn chạy (đồng hồ, trạng thái job Higgsfield)
function pendingTile(run) {
  const time = h('span.mono', {}, clock(elapsedSec(run)));
  const job = jobStatuses(run)[0]?.status;
  const el = h('figure.gen-tile.is-pending', { 'aria-busy': 'true' }, [
    h('div.gen-tile__media.gen-tile__wait', {}, [
      h('span.run__spin', { 'aria-hidden': 'true' }, icon('LoaderCircle')),
      i18nText(`hookstudio.run.${run.status}`, 'span'),
      job ? i18nText(`hookstudio.job.${String(job).toLowerCase()}`, 'span', { class: 'gen-tile__job' }) : null,
    ]),
    h('figcaption.gen-tile__foot', {}, [h('span.mono', {}, run.params.model), time]),
  ]);
  const tick = setInterval(() => {
    if (!el.isConnected) return clearInterval(tick);
    time.textContent = clock(elapsedSec(run));
  }, 1000);
  return el;
}

const zoom = (kind, url) => openModal({ titleKey: kind === 'image' ? 'hookstudio.gen.zoomImage' : 'hookstudio.gen.zoomVideo', width: 'lg', body: h('div.gen-zoom', {}, kind === 'image' ? h('img', { src: url, alt: '' }) : h('video', { src: url, controls: true, autoplay: true, playsInline: true })) });

export function stageGen({ kind, session: first, cast, jobId, hookId, connected, onPatch, onGenerate, onCancel, onBack, onPrice }) {
  let session = first;
  let refs = kind === 'image' ? defaultImageInputs(cast) : [];
  let waitingQuote = false;
  // Lượt đã có lúc bấm Gen: lỗi cũ không được tính là lỗi của lượt báo giá đang chờ
  let seenRuns = new Set();
  let pending = false;
  let price = null;
  let sets = null;
  const setsSlot = h('div');
  const runSlot = h('div.gen-run');
  const grid = h('div.gen-grid', { 'aria-live': 'polite' });
  const quoteText = h('span.gen-quote', { 'aria-live': 'polite' });
  const genBtn = button({ labelKey: kind === 'image' ? 'hookstudio.gen.goImage' : 'hookstudio.gen.goVideo', variant: 'primary', icon: 'Sparkles', onClick: () => start() });
  const quoteBtn = button({ labelKey: 'hookstudio.gen.quote', icon: 'Coins', onClick: () => quote() });
  const reason = h('p.gen-reason');
  const model = () => modelOf(session.gen[kind].model);

  // Ảnh theo thứ tự @Image: video thì ảnh khởi đầu luôn đứng đầu
  const inputs = () => (kind === 'video' ? [...(session.picks.image ? [`asset:${session.picks.image}`] : []), ...refs] : refs);
  const maxRefs = () => (kind === 'image' ? model().maxRefs : 1 + (model().refRole ? model().maxRefs : 0));
  function candidates() {
    const shots = cast.flatMap((c) => c.shots.filter((x) => x.file).map((x) => ({
      key: `cast:${x.file}`, src: castUrl(jobId, hookId, x.file),
      label: `${c.who} · ${t(c.place ? 'hookstudio.cast.place' : `hookstudio.cast.${x.kind}`)}`, group: t(c.place ? 'hookstudio.pe.groupPlace' : 'hookstudio.pe.groupCast'),
    })));
    const images = assetsOf(session, 'image').reverse().map((a) => ({ key: `asset:${a.file}`, src: assetUrl(jobId, hookId, a.file), label: a.file, group: t('hookstudio.pe.groupGen') }));
    return [...images, ...shots];
  }
  const editor = promptEditor({
    labelKey: `hookstudio.gen.prompt_${kind}`, hintKey: 'hookstudio.gen.promptHint', value: first.prompts[kind],
    candidates, inputs, max: () => maxRefs(), locked: kind === 'video' ? 1 : 0,
    onAdd: (key) => { refs = [...refs, key]; },
    onRemove: (key) => { refs = refs.filter((k) => k !== key); },
    onCommit: (text) => { if (text !== session.prompts[kind]) onPatch({ prompts: { [kind]: text } }); },
  });
  const prompt = () => editor.area.value.trim();

  const body = () => ({ kind, params: session.gen[kind], prompt: prompt(), inputs: inputs() });
  const quoteFresh = () => {
    const q = lastQuote(session, kind);
    return q && sameParams(q.params, session.gen[kind]) && q.prompt === prompt() && q.cost != null ? q : null;
  };
  // Nút quay ngay khi bấm (server có thể đang kiểm Higgsfield vài giây trước khi lượt hiện ra)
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
    const g = session.gen[kind];
    const m = openModal({
      titleKey: 'hookstudio.gen.confirmTitle', width: 'sm',
      body: h('div.gen-confirm', {}, [
        h('p.gen-confirm__cost', {}, [icon('Coins'), i18nText('hookstudio.gen.cost', 'span', {}, { n: q.cost })]),
        h('dl.gen-confirm__list', {}, [
          h('div', {}, [i18nText('hookstudio.gen.model', 'dt'), h('dd.mono', {}, model().name)]),
          h('div', {}, [i18nText('hookstudio.gen.settings', 'dt'), h('dd.mono', {}, [g.ratio, resLabelOf(model(), g.res), g.quality ? t(`hookstudio.q.${g.quality}`) : null, kind === 'image' ? `×${g.count}` : g.duration ? `${g.duration}s` : null].filter(Boolean).join(' · '))]),
          inputs().length ? h('div', {}, [i18nText('hookstudio.gen.refs', 'dt'), h('dd.mono', {}, inputs().map((_, i) => `@Image${i + 1}`).join(' '))]) : null,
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
    seenRuns = new Set(session.runs.map((r) => r.id));
    send({ ...body(), quote: true }, genBtn);
  }

  // Bảng giá cho model + tham số đang chọn (đổi thời lượng / số ảnh không phải hỏi lại)
  function loadPrice(g) {
    if (!connected) { price = { state: 'off' }; return; }
    const key = priceKey(g);
    if (priceCache.has(key)) { price = priceCache.get(key); return; }
    price = { state: 'loading' };
    onPrice(kind, g).then((tbl) => {
      const p = tbl?.points ? { state: 'ready', points: tbl.points } : { state: 'error' };
      priceCache.set(key, p);
      if (priceKey(session.gen[kind]) === key) { price = p; sets?.setPrice(p, session.gen[kind]); }
    }).catch(() => { if (priceKey(session.gen[kind]) === key) { price = { state: 'error' }; sets?.setPrice(price, session.gen[kind]); } });
  }

  function paintStart() {
    if (kind !== 'video') return null;
    return h('div.gen-start', {}, session.picks.image
      ? [h('img', { src: assetUrl(jobId, hookId, session.picks.image), alt: '' }), h('div', {}, [h('span', {}, [h('mark.pe__token', {}, '@Image1'), ' ', t('hookstudio.gen.startImage')]), button({ labelKey: 'hookstudio.gen.changeStart', size: 'sm', variant: 'ghost', icon: 'ArrowLeft', onClick: onBack })])]
      : [i18nText('hookstudio.lock.noStartImage', 'p')]);
  }
  const startSlot = h('div');

  function update(next) {
    const before = session;
    session = next;
    // Chỉ đổi thời lượng / số ảnh: giữ khung (thanh kéo giữ focus), cập nhật giá; đổi model / tỉ lệ / độ phân giải /
    // chất lượng mới dựng lại
    const shapeChanged = !before || !setsSlot.firstChild || priceKey(before.gen[kind]) !== priceKey(next.gen[kind]);
    if (!shapeChanged && before.gen[kind] !== next.gen[kind]) sets.setPrice(price, next.gen[kind]);
    if (shapeChanged) {
      loadPrice(next.gen[kind]);
      sets = genSettings({ kind, gen: next.gen[kind], price, onChange: (g) => onPatch({ gen: { [kind]: g } }) });
      setsSlot.replaceChildren(sets);
      // Model mới nhận ít ảnh hơn: bớt ảnh thừa ở cuối
      refs = refs.slice(0, Math.max(0, maxRefs() - (kind === 'video' ? 1 : 0)));
    }
    editor.setValue(next.prompts[kind]);
    editor.refresh();
    startSlot.replaceChildren(paintStart() ?? '');
    const live = liveRun(next);
    // Lượt mới nhất của loại này; vừa báo giá xong thì ẩn khung (giá hiện cạnh nút), không để lỗi cũ đứng đó
    const latest = [...next.runs].reverse().find((r) => r.kind === kind) ?? null;
    const last = live?.kind === kind ? live : latest?.status === 'quoted' ? null : latest;
    runSlot.replaceChildren(runTimeline(last, { onCancel, onRetry: () => start() }) ?? '');
    const q = lastQuote(next, kind);
    quoteText.replaceChildren(q?.cost != null && sameParams(q.params, next.gen[kind]) ? i18nText('hookstudio.gen.cost', 'span', {}, { n: q.cost }) : '');
    const assets = assetsOf(next, kind).reverse();
    const making = live?.kind === kind && live.status !== 'quoting' ? pendingTile(live) : null;
    const tiles = assets.map((a) => tile(a, { kind, jobId, hookId, picked: next.picks[kind] === a.file, onPick: (file) => onPatch({ picks: { [kind]: file } }), onZoom: (x) => zoom(kind, assetUrl(jobId, hookId, x.file)) }));
    grid.replaceChildren(...(making || tiles.length
      ? [making, ...tiles].filter(Boolean)
      : [h('div.gen-empty', {}, [icon(kind === 'image' ? 'Image' : 'Clapperboard'), i18nText(`hookstudio.gen.empty_${kind}`, 'p')])]));
    const busy = isLive(live) || pending;
    const lock = !connected ? 'hfOff' : kind === 'video' && !next.picks.image ? 'noStartImage' : !prompt() ? 'noPrompt' : busy ? 'busy' : null;
    genBtn.disabled = Boolean(lock);
    quoteBtn.disabled = Boolean(lock);
    reason.replaceChildren(lock ? i18nText(`hookstudio.lock.${lock}`, 'span') : '');
    if (!pending) setLoading(genBtn, isLive(live) && live?.status !== 'quoting');
    // Bấm Gen khi chưa có giá: chờ lượt báo giá xong thì mở hộp xác nhận
    const fresh = quoteFresh();
    if (waitingQuote && fresh && !busy) { waitingQuote = false; confirm(fresh); }
    // Báo giá lỗi (Claude từ chối prompt, không có giá): thôi chờ, lỗi đã hiện ở khung tiến độ
    if (waitingQuote && !busy && last?.status === 'error' && !seenRuns.has(last.id)) waitingQuote = false;
    genBtn.querySelector('.btn__label').textContent = t(genRuns(next, kind).length ? 'hookstudio.gen.again' : kind === 'image' ? 'hookstudio.gen.goImage' : 'hookstudio.gen.goVideo');
  }

  const el = h(`div.stage-gen.is-${kind}`, {}, [
    h('section.gen-panel', {}, [setsSlot, startSlot, editor, h('div.gen-actions', {}, [quoteText, reason, quoteBtn, genBtn])]),
    // Tiến độ nằm ngay trên lưới kết quả: bấm Gen là thấy lượt chạy ở đây, xong thì kết quả hiện ngay bên dưới
    h('section.gen-results', {}, [h('header.gen-results__head', {}, [i18nText(`hookstudio.gen.results_${kind}`, 'h3'), h('span.mono', {}, '')]), runSlot, grid]),
  ]);
  update(first);
  return { el, update };
}
