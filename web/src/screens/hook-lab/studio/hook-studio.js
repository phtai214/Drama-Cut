// Xưởng hook AI của một hook C (F16): đầu = loại · creative · tiêu đề + huy hiệu Higgsfield; thanh 5 chặng như Wizard
// (Ý tưởng → Phương án → Ảnh khởi đầu → Video → Xuất, chặng khóa có lý do); thân là chặng đang mở, cập nhật tại chỗ theo
// SSE; chân có Quay lại / Tiếp + lý do khi Tiếp bị khóa. Chặng đang mở lưu vào session (mở lại đúng chỗ).
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { watch } from '../../../lib/watch.js';
import { badge } from '../../../components/ui/badge.js';
import { button, setLoading } from '../../../components/ui/button.js';
import { skeleton } from '../../../components/ui/skeleton.js';
import { loadError } from '../../../components/ui/alert.js';
import { i18nText } from '../../../components/ui/text.js';
import { toast } from '../../../components/ui/toast.js';
import { failToast } from '../../library/series-actions.js';
import { heatMeter, hookTitle } from '../hook-card.js';
import { celebrate } from '../celebrate.js';
import { createStudioData } from './studio-data.js';
import { STAGES, nextStage, stageLock } from './studio-model.js';
import { higgsfieldBadge } from './studio-parts.js';
import { stageIdea } from './stage-idea.js';
import { stageOptions } from './stage-options.js';
import { stageGen } from './stage-gen.js';
import { stageExport } from './stage-export.js';
import { stageScore } from './stage-score.js';

const KNOWN = ['HIGGSFIELD_OFF', 'GEN_BUSY', 'GEN_LIMIT', 'NO_START_IMAGE', 'CHAT_BUSY', 'NOTHING_TO_EXPORT', 'NAME_TAKEN', 'CAST_FAILED', 'NOT_FOUND', 'SCORE_TOO_LONG', 'SCORE_TOO_MANY', 'NOT_WRITABLE'];
const fail = (err) => (KNOWN.includes(err?.code) ? toast({ messageKey: `hookstudio.err.${err.code}`, tone: 'err' }) : failToast(err));

export function hookStudio({ hk, job, api, events, prefs, onCopy }) {
  let mounted = false;
  let disposed = false;
  // Còn trên trang? (đã gắn rồi bị gỡ → không; như watch.js)
  const alive = () => {
    if (disposed) return false;
    if (el?.isConnected) mounted = true;
    return !mounted || el.isConnected;
  };
  const data = createStudioData({ api, events, jobId: hk.jobId, hookId: hk.hookId, alive });
  let stage = null;
  let view = null;
  const badgeSlot = h('div.hl-ws__aside');
  const bar = h('ol.steps.hs-steps', { 'aria-label': t('hookstudio.stagesLabel') });
  const body = h('div.hs-body', {}, skeleton({ rows: 4 }));
  const reason = h('p.hs-foot__reason', { 'aria-live': 'polite' });
  const back = button({ labelKey: 'hookstudio.back', icon: 'ArrowLeft', onClick: () => go(STAGES[STAGES.indexOf(stage) - 1]) });
  const next = button({ labelKey: 'hookstudio.next', variant: 'primary', icon: 'ArrowRight', onClick: () => go(nextStage(stage)) });
  const el = h('section.hs', { 'aria-labelledby': `hs-title-${hk.hookId}` }, [
    h('header.hl-ws__head', {}, [
      h('div.hl-ws__headline', {}, [
        h('div.hl-ws__tags', {}, [badge({ tone: 'C' }), h('span.mono', {}, hk.output), heatMeter(hk.tag), h('span.hl-ws__job', {}, [job?.title ?? '', ' · ', h('span.mono', {}, job?.batch ?? '')])]),
        h('h2.hl-ws__title', { id: `hs-title-${hk.hookId}` }, hookTitle(hk)),
      ]),
      badgeSlot,
    ]),
    bar,
    body,
    h('footer.hs-foot', {}, [back, reason, next]),
  ]);

  async function act(fn) {
    try {
      return await fn();
    } catch (err) {
      fail(err);
      return null;
    }
  }

  function go(target) {
    if (!target) return;
    const lock = stageLock(target, data.get().session);
    if (lock) return toast({ messageKey: `hookstudio.lock.${lock}`, tone: 'info' });
    stage = target;
    act(() => data.patch({ stage: target }));
    paint(true);
    body.querySelector('h3, textarea, button')?.focus({ preventScroll: true });
  }

  function build() {
    const { session, hook, cast, castBusy, exportDir, connectors } = data.get();
    const common = { jobId: hk.jobId, hookId: hk.hookId };
    if (stage === 'idea') return { el: stageIdea({ ...common, hook, cast, castBusy, onBuild: (b) => act(() => data.buildCast(b)) }) };
    if (stage === 'options') {
      return stageOptions({
        session,
        onSend: (text) => act(() => data.chat(text, data.get().session.claude)),
        onCancel: () => act(() => data.cancelChat()),
        onChoose: (id) => act(async () => { await data.choose(id); stage = 'image'; paint(true); }),
        onCopy: (text) => onCopy(text, 'hooklab.copiedPrompt'),
        onClaude: (c) => act(() => data.patch({ claude: c })),
      });
    }
    if (stage === 'score') {
      return stageScore({
        ...common, session, connected: Boolean(connectors?.connected),
        onScore: (files) => act(() => data.score(files)),
        onCancel: () => act(() => data.cancelScore()),
        onUse: (file) => act(async () => { await data.patch({ picks: { video: file } }); go('export'); }),
      });
    }
    if (stage === 'image' || stage === 'video') {
      return stageGen({
        ...common, kind: stage, session, cast, connected: Boolean(connectors?.connected),
        onPatch: (b) => act(() => data.patch(b)),
        onGenerate: (b) => act(() => data.generate(b)),
        onCancel: () => act(() => data.cancelRun()),
        onBack: () => go('image'),
        onPrice: (kind, g) => data.pricing(kind, g),
      });
    }
    return {
      el: stageExport({
        ...common, session, hook, exportDir,
        onExport: (btn) => act(async () => {
          setLoading(btn, true);
          try {
            const res = await data.exportFiles();
            toast({ messageKey: 'hookstudio.xp.toast', messageVars: { n: res.files.length }, tone: 'ok' });
            celebrate(hk.output, { area: el.closest('.shell__main') ?? el, petsOn: prefs.get().sidebarPet });
          } finally {
            if (btn.isConnected) setLoading(btn, false);
          }
        }),
        onReveal: () => act(() => api(`/hookgen/${encodeURIComponent(hk.jobId)}/${encodeURIComponent(hk.hookId)}/reveal`, { method: 'POST' })),
        onTarget: (target) => act(() => data.patch({ exportTarget: target })),
        // Hộp chọn folder của macOS; Hủy thì giữ nguyên lựa chọn cũ
        onPickFolder: () => act(async () => {
          const res = await api('/system/pick-folder', { method: 'POST', body: { prompt: t('hookstudio.xp.pickPrompt') } });
          if (res?.path) await data.patch({ exportTarget: { mode: 'custom', dir: res.path, sub: data.get().session.exportTarget?.sub ?? true } });
        }),
      }),
    };
  }

  function paintBar(session) {
    const at = STAGES.indexOf(stage);
    bar.replaceChildren(...STAGES.map((id, i) => {
      const lock = stageLock(id, session);
      const on = id === stage;
      return h(`li.steps__item${on ? '.is-current' : ''}${i < at ? '.is-done' : ''}`, {}, h('button.steps__btn', {
        type: 'button', 'aria-current': on ? 'step' : null, disabled: Boolean(lock) && !on,
        dataset: lock && !on ? { tip: t(`hookstudio.lock.${lock}`) } : {},
        onclick: () => !on && go(id),
      }, [h('span.steps__num.mono', {}, i < at ? icon('Check') : String(i + 1)), i18nText(`hookstudio.stage.${id}`, 'span', { class: 'steps__label' })]));
    }));
  }

  function paint(rebuild = false) {
    const st = data.get();
    if (st.error && !st.session) return body.replaceChildren(loadError(() => data.load()));
    if (!st.session) return;
    stage ??= st.session.stage;
    badgeSlot.replaceChildren(higgsfieldBadge(st.connectors, { onRefresh: () => data.refreshConnectors() }));
    paintBar(st.session);
    if (rebuild || !view || view.stage !== stage || !view.update) {
      view = { stage, ...build() };
      body.replaceChildren(view.el);
    } else {
      view.update(st.session, st.chat);
    }
    const after = nextStage(stage);
    const lock = after ? stageLock(after, st.session) : null;
    back.disabled = stage === STAGES[0];
    next.hidden = !after;
    next.disabled = Boolean(lock);
    reason.replaceChildren(lock ? i18nText(`hookstudio.lock.${lock}`, 'span') : '');
  }

  watch(data, el, (n, p) => {
    // Chặng ý tưởng/xuất không có update tại chỗ: dựng lại khi dữ liệu của nó đổi
    const changed = n.session !== p.session || n.cast !== p.cast || n.castBusy !== p.castBusy || n.connectors !== p.connectors || n.chat !== p.chat;
    // Chỉ dựng lại chặng gen khi trạng thái kết nối thật sự đổi (đang kiểm / kiểm xong cùng kết quả không dựng lại,
    // tránh gỡ mất ô chọn model đang mở)
    const linkChanged = Boolean(n.connectors?.connected) !== Boolean(p.connectors?.connected);
    if (changed) paint(linkChanged && ['image', 'video', 'score'].includes(stage));
  });
  data.load();
  data.loadShared();
  return { el, dispose: () => { disposed = true; data.dispose(); } };
}
