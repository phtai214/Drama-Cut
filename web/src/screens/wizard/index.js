// S2 · Wizard tạo output. #/wizard: chọn phim (series-picker.js). #/wizard/:id: 4 bước Nguồn → Chọn tập → Yêu cầu → Xem lại.
// Nháp tự lưu theo phim (state/drafts.js). Bước sau chỉ mở khi các bước trước hợp lệ; bước 4 tạo job (POST /api/jobs).
import { h } from '../../lib/dom.js';
import { formatDuration } from '../../lib/format.js';
import { api } from '../../lib/api.js';
import { slideIn } from '../../lib/motion.js';
import { navigate } from '../../router.js';
import { button, setLoading } from '../../components/ui/button.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { pickAndScan, withButton, failToast } from '../library/series-actions.js';
import { scanStrip } from '../library/scan-strip.js';
import { findQuota } from '../library/quota-model.js';
import { clearDraft, loadDraft, saveDraft } from '../../state/drafts.js';
import { stepBar } from './steps.js';
import { mappingTable } from './mapping-table.js';
import { episodeInspector } from './episode-inspector.js';
import { draftInspector } from './draft-inspector.js';
import { renderSeriesPicker } from './series-picker.js';
import { hasAttention, stepSource } from './step-source.js';
import { stepEpisodes } from './step-episodes.js';
import { stepRequest } from './step-request.js';
import { stepReview } from './step-review.js';
import { initialDraft, migrateBodies, reachable, STEPS, stepErrors, toRequest } from './wizard-model.js';

const MAX_RECENT = 50;
const NEXT_KEY = { source: 'wizard.next', episodes: 'wizard.nextRequest', request: 'wizard.nextReview' };

// Ghi phim vừa mở lên đầu lịch sử (trang chọn phim xếp theo đây)
function rememberOpen(prefs, id) {
  const rest = prefs.get().recentSeries.filter((r) => r.id !== id);
  prefs.set({ recentSeries: [{ id, at: new Date().toISOString() }, ...rest].slice(0, MAX_RECENT) });
}

export function renderWizard(ctx, { id } = {}) {
  if (!id) return renderSeriesPicker(ctx);
  const { series: state, inspector, prefs, reports } = ctx;
  const seriesName = h('span.wiz-series');
  const bar = h('div.wiz-bar');
  const body = h('div.wiz-body');
  const foot = h('footer.wiz-foot');
  let current = null;
  let draft = null;
  let selected = null;

  const table = mappingTable({
    onSelect: (ep) => {
      selected = ep.file;
      inspector.setContent(episodeInspector(ep, current));
    },
    save: (changes) => state.saveMapping(current.id, changes).then(show, failToast),
  });

  const on = {
    pickVideo: async (btn) => {
      const scanned = await pickAndScan(state, btn);
      if (!scanned) return;
      if (scanned.id === id) show(scanned);
      else navigate('wizard', { id: scanned.id });
    },
    pickSrt: (btn) => withButton(btn, async () => {
      const srtDir = await state.pickFolder('series.pickSrt');
      if (srtDir) show(await state.scan({ videoDir: current.videoDir, srtDir }));
    }),
    rescan: (btn) => withButton(btn, async () => show(await state.scan({ videoDir: current.videoDir }))),
    saveMeta: (patch) => state.saveMeta(current.id, patch).then((s) => { current = s; }),
    // F20: đổi nguồn phụ đề làm đổi cột SRT, cảnh báo, định dạng xuất → dựng lại bước 1
    setSubSource: (subSource) => state.saveMeta(current.id, { subSource }).then(show, failToast),
  };

  // Mọi chỉnh sửa trong bước 2–4 đi qua đây: sửa tại chỗ (các bước giữ tham chiếu draft), lưu nháp, cập nhật chân trang
  function update(patch) {
    Object.assign(draft, patch);
    saveDraft(id, draft);
    renderNav();
    if (draft.step !== 'source') showSummary();
  }

  function goto(step) {
    if (!reachable(draft, current, step)) return;
    const dir = STEPS.indexOf(step) >= STEPS.indexOf(draft.step) ? 1 : -1;
    update({ step });
    renderStep();
    slideIn(body, dir);
    el.scrollIntoView?.({ block: 'start' });
  }

  async function submit(btn) {
    setLoading(btn, true);
    try {
      const { job } = await api('/jobs', { method: 'POST', body: toRequest(draft, id) });
      clearDraft(id);
      toast({ messageKey: 'wizard.created', messageVars: { id: job.jobId }, tone: 'ok' });
      navigate('queue', { id: job.jobId });
    } catch (err) {
      failToast(err);
    } finally {
      if (btn.isConnected) setLoading(btn, false);
    }
  }

  function renderNav() {
    bar.replaceChildren(stepBar(draft.step, { canOpen: (s) => reachable(draft, current, s), onPick: goto }));
    const i = STEPS.indexOf(draft.step);
    const errors = stepErrors(draft, current, draft.step);
    const eps = current.episodes;
    const branches = eps.filter((e) => e.branch).length;
    const info = draft.step === 'source'
      ? i18nText('wizard.summary', 'p', { class: 'wiz-foot__summary' }, { n: eps.length - branches, branches, total: formatDuration(eps.filter((e) => !e.branch).reduce((s, e) => s + (e.dur ?? 0), 0)) })
      : h('ul.wiz-foot__errors', { role: 'status' }, errors.map((e) => i18nText(`wizard.err.${e.code}`, 'li')));
    const back = i
      ? button({ labelKey: 'wizard.back', variant: 'ghost', icon: 'ChevronLeft', onClick: () => goto(STEPS[i - 1]) })
      : button({ labelKey: 'wizard.backToLibrary', variant: 'ghost', onClick: () => navigate('library') });
    const next = draft.step === 'review'
      ? button({ labelKey: 'wizard.create', variant: 'primary', icon: 'Sparkles', disabled: !reachable(draft, current, 'review'), onClick: (e) => submit(e.currentTarget) })
      : button({ labelKey: NEXT_KEY[draft.step], variant: 'primary', icon: 'ChevronRight', disabled: errors.length > 0, onClick: () => goto(STEPS[i + 1]) });
    foot.replaceChildren(info, h('div.wiz-foot__actions', {}, [back, next]));
  }

  function renderStep() {
    const step = draft.step;
    if (step === 'source') body.replaceChildren(stepSource(current, { on, prefs, table, reports }));
    else if (step === 'episodes') body.replaceChildren(stepEpisodes(current, draft, update, { onInspect: (ep) => (ep ? inspector.setContent(episodeInspector(ep, current)) : showSummary()) }));
    else if (step === 'request') body.replaceChildren(stepRequest(current, draft, update));
    else body.replaceChildren(stepReview(current, draft, update, { pickFolder: (key) => state.pickFolder(key) }));
    body.dataset.step = step;
    if (step !== 'source') showSummary();
  }

  const showSummary = () => inspector.setContent(draftInspector(current, draft));

  function show(series) {
    const first = !current;
    current = series;
    seriesName.textContent = series.title;
    if (first) {
      rememberOpen(prefs, series.id);
      const quota = findQuota(prefs.get().quotas, { seriesId: series.id, title: series.title })?.target;
      const claude = prefs.get().claudeTasks;
      // Nháp lưu trước khi body gắn loại (09/11/2026) thì đổi sang body theo loại
      const saved = loadDraft(id);
      draft = saved ? migrateBodies(saved) : { ...initialDraft(series, { quota, formats: prefs.get().exportFormats, claude, subLangs: prefs.get().subLangs, subsClaude: prefs.get().subsClaude }), step: hasAttention(series) ? 'source' : 'episodes' };
      // Nháp trước F15 chưa có lựa chọn Claude: lấy mặc định trong Cài đặt
      draft.claude ??= structuredClone(claude);
      // Nháp cũ không còn hợp lệ (phim quét lại, đổi map): lùi về bước mở được gần nhất
      while (!reachable(draft, series, draft.step)) draft.step = STEPS[STEPS.indexOf(draft.step) - 1];
    }
    table.set(series);
    // Bước 2–4 đang chỉnh: không dựng lại (giữ chỗ kéo dở), chỉ làm mới thanh bước + chân trang
    if (first || draft.step === 'source') renderStep();
    renderNav();
    const ep = series.episodes.find((e) => e.file === selected);
    if (ep && draft.step === 'source') {
      table.select(ep.file);
      inspector.setContent(episodeInspector(ep, series));
    }
  }

  async function load() {
    try {
      show(await state.detail(id));
    } catch (err) {
      if (err.code !== 'SERIES_NOT_FOUND') return failToast(err);
      foot.replaceChildren();
      body.replaceChildren(emptyState({ illustration: 'missing', titleKey: 'wizard.notFoundTitle', bodyKey: 'wizard.notFoundBody', actionKey: 'wizard.pickOther', onAction: () => navigate('wizard') }));
    }
  }

  const el = h('div.sheet.wizard', {}, [
    h('header.sheet__head', {}, [
      i18nText('screens.wizard.title', 'h1', { class: 'sheet__title' }),
      seriesName,
      button({ labelKey: 'wizard.changeSeries', icon: 'ArrowUpDown', size: 'sm', variant: 'ghost', class: 'wiz-switch', onClick: () => navigate('wizard') }),
    ]),
    bar,
    scanStrip(state),
    body,
    foot,
  ]);

  body.replaceChildren(skeleton({ rows: 6 }));
  load();
  // Thumbnail làm xong / tab khác sửa map → tải lại phim đang mở
  const off = state.onChange((d) => {
    if (!el.isConnected) return off();
    if (d.id === id) load();
  });
  return el;
}
