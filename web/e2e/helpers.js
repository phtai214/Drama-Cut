import fs from 'node:fs';
import path from 'node:path';
import { summarize } from '../../server/src/services/series-service.js';
import { applyWarnings } from '../../server/src/services/scan/warnings.js';
import { jobEpisodes, usableEpisodes } from '../../server/src/services/jobs/episodes.js';
import { normalizeRequest, requestErrors } from '../../server/src/services/jobs/request.js';
import { estimateJob } from '../../server/src/services/jobs/estimate.js';
import { HOOK_SHEET } from '../../server/src/services/jobs/hook-sheet.js';
import { initialDraft } from '../src/screens/wizard/wizard-model.js';

// Gold Digger quét thật ngày 02/11/2026 (fixtures/gd/series.json + thumbs/), 2_B đánh dấu nhánh phụ
export const GD_SERIES = JSON.parse(fs.readFileSync('fixtures/gd/series.json', 'utf8'));
// Phim thứ hai cho trang chọn phim: 3 tập đầu của Gold Digger dưới tên Jared (chỉ để có hai hàng)
export const JEM_SERIES = { ...structuredClone(GD_SERIES), id: 'jem', title: "Jared's Estranged Mate", code: 'JEM', kind: 'supplied', videoDir: "/Users/trace/Downloads/6.🟢Jared's Estranged Mate/video", episodes: structuredClone(GD_SERIES.episodes.slice(7, 12)), scannedAt: '2026-11-03T02:10:00.000Z' };
const THUMBS = 'fixtures/gd/thumbs';

// Kết quả env-check cố định (đường dẫn thật của máy này) để ảnh chụp ổn định trên mọi máy
export const ENV_READY = {
  checkedAt: '2026-11-01T14:12:05.000Z',
  tools: {
    ffmpeg: { ok: true, path: '/opt/homebrew/bin/ffmpeg', version: '9.0.2' },
    ffprobe: { ok: true, path: '/opt/homebrew/bin/ffprobe', version: '9.0.2' },
    whisper: { ok: true, path: '/opt/homebrew/bin/whisper-cli', version: '1.9.5' },
    whisperModel: { ok: true, path: '/Users/trace/Library/Application Support/DramaCut/models/ggml-large-v3-turbo.bin', size: 1624555275, version: 'ggml-large-v3-turbo.bin' },
    claude: { ok: true, path: '/Users/trace/.local/bin/claude', version: '2.1.316', loggedIn: true, plan: 'team' },
  },
};

export const ENV_MISSING = {
  checkedAt: '2026-11-01T14:12:05.000Z',
  tools: {
    ffmpeg: { ok: false, reason: 'missing', hint: 'brew install ffmpeg' },
    ffprobe: { ok: false, reason: 'missing', hint: 'brew install ffmpeg' },
    whisper: { ok: false, reason: 'missing', hint: 'brew install whisper-cpp' },
    whisperModel: { ok: false, path: '/Users/trace/Library/Application Support/DramaCut/models/ggml-large-v3-turbo.bin', reason: 'missing', hint: 'bash scripts/setup.sh --model' },
    claude: { ok: true, path: '/Users/trace/.local/bin/claude', version: '2.1.316', loggedIn: false, hint: 'claude auth login' },
  },
};

// Thư mục xuất mặc định của Trace (F03b)
export const OUTPUT_ROOT = '/Users/trace/Downloads/claude_output';

// Chỉ tiêu thật của editor (docs/00)
export const QUOTAS = [
  { title: 'Mistaken for a Gold Digger', target: 4 },
  { title: "Jared's Estranged Mate", target: 6 },
  { title: 'Bound to the Italian Don', target: 10 },
  { title: "Dragon Girl's New Choice", target: 10 },
];

// Server giả cho từng trang: /api/settings giữ trạng thái trong test (qua cả reload), /api/system/env cố định,
// /api/events tắt để thay đổi của test khác (chạy song song trên server thật) không lọt vào.
// Folder gợi ý trong ~/Downloads của Trace (GET /api/series/folders thật, 03/11/2026, rút gọn)
export const FOLDERS = [
  { videoDir: GD_SERIES.videoDir, episodes: 35, title: 'Gold Digger', code: 'GD', kind: 'original', srtDir: GD_SERIES.srtDir, scanned: true, known: false },
  { videoDir: "/Users/trace/Downloads/6.🟢Jared's Estranged Mate/video", episodes: 40, title: "Jared's Estranged Mate", code: 'JEM', srtDir: "/Users/trace/Downloads/6.🟢Jared's Estranged Mate/Subtitle(SRT)", known: false },
  { videoDir: '/Users/trace/Downloads/8🟠Bound to the Italian Don/video', episodes: 45, title: 'Bound to the Italian Don', code: 'BID', srtDir: '/Users/trace/Downloads/8🟠Bound to the Italian Don/Subtitle(SRT)', known: false },
  { videoDir: '/Users/trace/Downloads/video_hyperreels/kích thích', episodes: 4, title: 'kích thích', code: 'KT', srtDir: null, known: false },
];

export async function mockApi(page, { settings = {}, env = ENV_READY, series = [], folders = FOLDERS, jobs = [] } = {}) {
  const state = { editor: 'trace', density: 'comfy', transparency: 20, reduceTransparency: false, reduceMotion: false, quotas: [], whisperModel: ENV_READY.tools.whisperModel.path, claudeTimeoutMin: 15, knownSeries: [], outputRoot: OUTPUT_ROOT, exportFormats: ['xml', 'srt'], ...settings };
  const puts = [];
  await page.route('**/api/settings', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON();
      puts.push(body);
      Object.assign(state, body);
    }
    await route.fulfill({ json: { ...state, stored: true } });
  });
  await page.route('**/api/system/env*', (route) => route.fulfill({ json: env }));
  await page.route('**/api/events', (route) => route.fulfill({ status: 204 }));
  const seriesPuts = await mockSeries(page, series, folders);
  const { posts: jobPosts, actions: jobActions } = await mockJobs(page, series, state, jobs);
  return { state, puts, seriesPuts, jobPosts, jobActions };
}

// Đặt prefs trước khi trang chạy (giống user đã chọn từ lần trước): cả cache localStorage lẫn server giả.
// Cache chỉ ghi ở lần nạp đầu để test reload kiểm được việc lưu; gọi một lần mỗi test.
export async function withPrefs(page, prefs, { env, series, folders, jobs } = {}) {
  const value = { theme: 'light', lang: 'vi', display: 'glass', sidebarCollapsed: false, inspectorOpen: true, ...prefs };
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('e2e-prefs-set')) {
      localStorage.setItem('dramacut.prefs', JSON.stringify(v));
      sessionStorage.setItem('e2e-prefs-set', '1');
    }
  }, value);
  const settings = Object.fromEntries(Object.entries(value).filter(([k]) => !['sidebarCollapsed', 'inspectorOpen'].includes(k)));
  return mockApi(page, { settings, env, series, folders, jobs });
}

export async function gotoReady(page, hash) {
  await page.goto(`/${hash}`);
  await page.locator('.shell__main > *').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// Trang không được cuộn ngang, và không chữ nào bị tràn khỏi khung chứa
export async function overflowReport(page) {
  return page.evaluate(() => {
    // Tooltip ẩn (opacity 0) vẫn được tính vào scrollWidth của khung chứa nó; bỏ ra khi đo
    const hideTips = document.createElement('style');
    hideTips.textContent = '[data-tip]::after { display: none !important; }';
    document.head.append(hideTips);
    const doc = document.documentElement;
    const out = [];
    if (doc.scrollWidth > doc.clientWidth) out.push(`page ${doc.scrollWidth}>${doc.clientWidth}`);
    // Khung (sidebar, top bar, inspector) phải đứng yên: chỉ .shell__main được cuộn dọc
    if (doc.scrollHeight > doc.clientHeight) out.push(`page height ${doc.scrollHeight}>${doc.clientHeight}`);
    for (const el of document.querySelectorAll('.shell__main, .shell__side, .shell__top, .insp__body')) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} ${el.scrollWidth}>${el.clientWidth}`);
    }
    hideTips.remove();
    return out;
  });
}

// Chọn ngôn ngữ qua menu trên thanh trên (tên nút theo ngôn ngữ hiện tại)
export async function chooseLang(page, triggerName, optionName) {
  await page.getByRole('button', { name: triggerName }).click();
  await page.getByRole('option', { name: new RegExp(optionName) }).click();
}

// /api/series giả: danh sách tóm tắt, chi tiết theo id, sửa map/tên áp vào bản trong test; ảnh từ fixtures/gd/thumbs
async function mockSeries(page, list, folders) {
  const data = list.map((s) => structuredClone(s));
  const puts = [];
  await page.route('**/api/series', (route) => route.fulfill({ json: { series: data.map((s) => summarize({ videoDir: s.videoDir, missing: false, series: s })) } }));
  await page.route('**/api/series/**', async (route) => {
    const req = route.request();
    const [id, sub] = new URL(req.url()).pathname.split('/').slice(3);
    if (id === 'folders') return route.fulfill({ json: { folders } });
    if (id === 'reveal') {
      puts.push({ sub: 'reveal', body: req.postDataJSON() });
      return route.fulfill({ json: { ok: true } });
    }
    if (id === 'remove') {
      const { videoDir } = req.postDataJSON();
      puts.push({ sub: 'remove', body: { videoDir } });
      data.splice(data.findIndex((x) => x.videoDir === videoDir), 1);
      return route.fulfill({ json: { ok: true } });
    }
    if (id === 'scan') {
      // Quét giả: folder Gold Digger trả dữ liệu thật, folder khác thành phim mới 3 tập
      const { videoDir } = req.postDataJSON();
      puts.push({ sub: 'scan', body: { videoDir } });
      let s = data.find((x) => x.videoDir === videoDir);
      if (!s) {
        s = videoDir === GD_SERIES.videoDir ? structuredClone(GD_SERIES) : { ...structuredClone(GD_SERIES), id: `s${data.length + 1}`, videoDir, episodes: GD_SERIES.episodes.slice(0, 3) };
        data.push(s);
      }
      return route.fulfill({ json: s });
    }
    const s = data.find((x) => x.id === decodeURIComponent(id));
    if (!s) return route.fulfill({ status: 404, json: { error: 'Unknown series', code: 'SERIES_NOT_FOUND' } });
    if (req.method() === 'PUT') {
      const body = req.postDataJSON();
      puts.push({ id: s.id, sub: sub ?? 'meta', body });
      if (sub === 'mapping') {
        for (const c of body.episodes) Object.assign(s.episodes.find((e) => e.file === c.file), c);
        applyWarnings(s);
      } else Object.assign(s, body);
    }
    return route.fulfill({ json: s });
  });
  await page.route('**/api/media*', (route) => {
    const file = path.join(THUMBS, path.basename(new URL(route.request().url()).searchParams.get('path')));
    return fs.existsSync(file) ? route.fulfill({ path: file, contentType: 'image/jpeg' }) : route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
  });
  return puts;
}

// /api/jobs giả, tính bằng đúng các hàm thuần của server (chọn tập, kiểm yêu cầu, ước tính).
// Batch luôn 04 (Gold Digger đã giao Batch03), job đã tạo ghi vào jobPosts.
// queue: [{ state, job, logs }] cho màn Hàng đợi; thao tác (pause/resume/cancel/retry) đổi status và ghi vào actions.
const NEXT_STATUS = { pause: 'paused', resume: 'queued', cancel: 'canceled', retry: 'queued' };
async function mockJobs(page, list, settings, queue) {
  const posts = [];
  const actions = [];
  const jobs = queue.map((j) => structuredClone(j));
  await page.route('**/api/jobs**', async (route) => {
    const req = route.request();
    const parts = new URL(req.url()).pathname.split('/').slice(3).map(decodeURIComponent);
    if (req.method() === 'GET' && !parts.length) return route.fulfill({ json: { jobs: jobs.map((j) => j.state) } });
    const found = parts[0] && jobs.find((j) => j.state.jobId === parts[0]);
    if (req.method() === 'GET' && found) return route.fulfill({ json: found });
    if (found && NEXT_STATUS[parts[1]]) {
      actions.push({ id: parts[0], action: parts[1] });
      found.state.status = NEXT_STATUS[parts[1]];
      return route.fulfill({ json: { state: found.state } });
    }
    if (req.method() === 'GET') return route.fulfill({ status: 404, json: { error: 'Job not found', code: 'JOB_NOT_FOUND' } });
    const body = req.postDataJSON();
    const s = list.find((x) => x.id === body.seriesId);
    if (!s) return route.fulfill({ status: 404, json: { error: 'Unknown series', code: 'SERIES_NOT_FOUND' } });
    const fields = requestErrors(body, s);
    if (fields.length) return route.fulfill({ status: 400, json: { error: 'Invalid job request', code: 'VALIDATION', fields } });
    const request = normalizeRequest(body);
    const hooks = request.mode === 'hooks';
    const batch = hooks ? 'Hooks01' : 'Batch04';
    const picked = jobEpisodes(s, request);
    const job = {
      version: 1, jobId: `2026-11-03_${s.code}_${hooks ? 'h01' : 'b04'}`, seriesId: s.id, seriesDir: s.videoDir,
      outDir: `${body.outRoot || settings.outputRoot}/${s.code}_${batch}`, show: s.code, batch, nextV: 7, request,
      episodesToRead: picked.episodesToRead, episodesToView: picked.episodesToView, hookScan: { episodes: picked.hookScan, sheet: HOOK_SHEET },
    };
    const byLabel = new Map(usableEpisodes(s).map((e) => [e.label, e]));
    const estimate = estimateJob({ read: job.episodesToRead.map((l) => byLabel.get(l)), view: job.episodesToView.map((l) => byLabel.get(l)), burned: s.subSource === 'burned' });
    if (new URL(req.url()).pathname.endsWith('/preview')) return route.fulfill({ json: { job, estimate, warnings: [] } });
    posts.push(body);
    return route.fulfill({ status: 201, json: { job, estimate } });
  });
  return { posts, actions };
}

// Nháp có sẵn: hook trả phí E20–E25, đứng ở bước cho trước
export const draftAt = (step, patch = {}) => ({ ...initialDraft(GD_SERIES, { quota: 4, formats: ['xml', 'srt'] }), hookRange: ['E20', 'E25'], step, ...patch });
export async function seedDraft(page, draft) {
  await page.addInitScript((d) => {
    if (!sessionStorage.getItem('e2e-draft-set')) {
      localStorage.setItem('dramacut.wizardDraft.gd', JSON.stringify({ version: 1, draft: d }));
      sessionStorage.setItem('e2e-draft-set', '1');
    }
  }, draft);
}
