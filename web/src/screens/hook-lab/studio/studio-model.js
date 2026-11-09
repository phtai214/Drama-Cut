// Hàm thuần của Xưởng hook AI (F16): chặng nào mở được + lý do khóa, lượt đang chạy, kết quả từng loại, đường dẫn
// file, tiến độ một lượt gen (đọc từ các bước server ghi), thời gian chạy.
export const STAGES = ['idea', 'options', 'image', 'video', 'score', 'export'];
export const LIVE = ['quoting', 'uploading', 'generating', 'downloading'];
const enc = encodeURIComponent;

export const isLive = (run) => LIVE.includes(run?.status);
export const liveRun = (s) => [...(s?.runs ?? [])].reverse().find(isLive) ?? null;
// Lượt gen thật (không tính lượt chỉ báo giá)
export const genRuns = (s, kind) => (s?.runs ?? []).filter((r) => r.kind === kind && r.status !== 'quoting' && r.status !== 'quoted');
export const assetsOf = (s, kind) => genRuns(s, kind).flatMap((r) => r.assets.map((a) => ({ ...a, runId: r.id })));
export const lastQuote = (s, kind) => [...(s?.runs ?? [])].reverse().find((r) => r.kind === kind && r.status === 'quoted') ?? null;

// Lý do chặng chưa mở được (khóa i18n), null = mở
export function stageLock(stage, s) {
  if (!s) return 'loading';
  if (stage === 'image') return s.prompts.image.trim() ? null : 'noPrompt';
  if (stage === 'video') return s.picks.image ? null : 'noStartImage';
  // Chấm điểm không bắt buộc: chỉ cần đã có video để chấm (Xuất vẫn mở khi đã chọn video)
  if (stage === 'score') return assetsOf(s, 'video').length ? null : 'noVideo';
  if (stage === 'export') return s.picks.video || s.picks.image ? null : 'nothingToExport';
  return null;
}

export function nextStage(stage) {
  const i = STAGES.indexOf(stage);
  return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1] : null;
}

export const assetUrl = (jobId, hookId, file) => `/api/hookgen/${enc(jobId)}/${enc(hookId)}/assets/${enc(file)}`;
export const castUrl = (jobId, hookId, file, v = '') => `/api/hookgen/${enc(jobId)}/${enc(hookId)}/cast/${enc(file)}${v ? `?v=${enc(v)}` : ''}`;

// Bước server ghi → khóa i18n (call.generate_image → step.call_generate_image)
export const stepKey = (code) => `hookstudio.step.${String(code).replace(/\./g, '_')}`;

// Pha hiện tại của một lượt cho thanh tiến độ: 0 tải ref · 1 gửi Higgsfield · 2 đang tạo · 3 tải về · 4 xong
export function runPhase(run) {
  if (!run) return -1;
  if (run.status === 'done') return 4;
  if (run.status === 'downloading') return 3;
  if (run.status === 'uploading') return 0;
  const codes = run.steps.map((x) => x.code);
  if (codes.some((c) => c === 'call.jobs_wait' || c === 'done.jobs_wait')) return 2;
  return 1;
}

// Trạng thái các job Higgsfield mới nhất của lượt (queued / in_progress / completed …)
export function jobStatuses(run) {
  const last = [...(run?.steps ?? [])].reverse().find((x) => Array.isArray(x.jobs) && x.jobs.length);
  return last?.jobs ?? [];
}

export function elapsedSec(run, now = Date.now()) {
  if (!run?.startedAt) return 0;
  const end = run.finishedAt ? Date.parse(run.finishedAt) : now;
  return Math.max(0, Math.round((end - Date.parse(run.startedAt)) / 1000));
}

export const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export const MAX_REFS = 4;
// "Jared (mặt nạ bạc, áo trắng)" và "Jared (cận mặt)" là cùng một người
export const personOf = (who) => String(who).split('(')[0].trim().toLowerCase();

// Ảnh vào mặc định của lượt ảnh (thứ tự = @Image1, @Image2…): mặt cận mỗi người (lần đầu xuất hiện), rồi bối cảnh,
// rồi toàn thân mỗi người; tối đa 4 (Higgsfield chỉ cần vài ảnh rõ nhất)
export function defaultImageInputs(cast) {
  const seen = new Set();
  const people = cast.filter((c) => !c.place && !seen.has(personOf(c.who)) && seen.add(personOf(c.who)));
  const file = (c, kind) => c.shots.find((x) => x.kind === kind && x.file)?.file;
  return [
    ...people.map((c) => file(c, 'face')),
    ...cast.filter((c) => c.place).map((c) => file(c, 'full')),
    ...people.map((c) => file(c, 'full')),
  ].filter(Boolean).map((f) => `cast:${f}`).slice(0, MAX_REFS);
}

// Kết quả chấm mới nhất của từng video: [{ file, run }] (run có thể đang chạy / lỗi)
export function latestScores(s) {
  const by = new Map();
  for (const r of s?.runs ?? []) if (r.kind === 'score') by.set(r.params.file, r);
  return [...by.entries()].map(([file, run]) => ({ file, run }));
}

// Thứ tự hiện: xong trước theo Engagement giảm dần (hòa thì Virality), đang chạy / lỗi sau
export function rankScores(items) {
  const val = (x) => (x.run.status === 'done' && x.run.score ? [x.run.score.engagement ?? -1, x.run.score.virality ?? -1] : [-2, -2]);
  return [...items].sort((a, b) => {
    const [ae, av] = val(a);
    const [be, bv] = val(b);
    return be - ae || bv - av;
  });
}

// Pha của lượt chấm: 0 tải lên · 1 gửi · 2 phân tích · 3 xong
export function scorePhase(run) {
  if (!run) return -1;
  if (run.status === 'done') return 3;
  if (run.status === 'uploading') return 0;
  return run.steps.some((x) => x.code === 'call.virality_predictor' || x.code === 'call.jobs_wait' || x.code === 'score.analyzing') ? 2 : 1;
}