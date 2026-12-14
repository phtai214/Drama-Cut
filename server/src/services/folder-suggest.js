// Gợi ý folder phim cho hộp thoại "Thêm series": tìm trong ~/Downloads (sâu 3 cấp, vd. Phim/12.Tên/video) các folder mà phần lớn file
// mp4/mov đặt tên theo số tập (1.mp4, 2_A.mp4…). Folder xuất, poster, endcard (tên kiểu GD_V7_E3-7.mp4) bị loại.
// Chỉ đọc tên file để đếm, không mở nội dung video, không stat từng file (riêng .dramacut/series.json của tool
// thì đọc để lấy lại tên/mã đã lưu). Kết quả giữ 30s.
import fs from 'node:fs/promises';
import path from 'node:path';
import { guessTitle, guessCode, guessSrtDir } from './scan/index.js';
import { parseEpisodeName } from './scan/labels.js';
import { seriesFile } from './series-store.js';
import { readJson } from '../store.js';

const VIDEO_EXT = /\.(mp4|mov)$/i;
// Ít nhất 3 tập đặt tên theo số và chiếm quá nửa số video trong folder
const MIN_EPISODES = 3;
const MIN_SHARE = 0.5;
const MAX_DEPTH = 3;
const CACHE_MS = 30_000;
// Folder của app khác hoặc của chính tool: không phải phim
const SKIP = /^(\.|node_modules$|Library$|Applications$|EDL_Cuts$|claude_output$|Claude outputs$|_claude_tmp$|Adobe Premiere|Auto-Save$|.*_AME$)/i;

async function dirents(dir) {
  try {
    return await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function walk(dir, depth, out, maxDepth = MAX_DEPTH) {
  const entries = await dirents(dir);
  const videos = entries.filter((e) => e.isFile() && !e.name.startsWith('.') && VIDEO_EXT.test(e.name));
  const episodes = videos.filter((e) => parseEpisodeName(e.name)).length;
  if (depth > 0 && episodes >= MIN_EPISODES && episodes / videos.length > MIN_SHARE) out.push({ videoDir: dir, episodes });
  if (depth >= maxDepth) return;
  const subdirs = entries.filter((e) => e.isDirectory() && !SKIP.test(e.name));
  await Promise.all(subdirs.map((e) => walk(path.join(dir, e.name), depth + 1, out, maxDepth)));
}

// User chọn nhầm folder cha ("6.🟢Jared's Estranged Mate" thay vì ".../video"): folder này ít tập mà có
// folder con nhiều tập hơn → dùng folder con có nhiều tập nhất. Không có thì giữ nguyên.
export async function episodeDir(dir) {
  const here = [];
  await walk(dir, 1, here, 1);
  if (here.length) return dir;
  const below = [];
  const entries = await dirents(dir);
  await Promise.all(entries.filter((e) => e.isDirectory() && !SKIP.test(e.name)).map((e) => walk(path.join(dir, e.name), 1, below, 1)));
  return below.sort((a, b) => b.episodes - a.episodes)[0]?.videoDir ?? dir;
}

async function describe(f) {
  // Folder đã quét (series.json của chính tool): dùng lại tên/mã/loại user đã sửa thay vì đoán lại
  const { data } = await readJson(seriesFile(f.videoDir)).catch(() => ({}));
  if (data?.title && data?.code) return { ...f, title: data.title, code: data.code, kind: data.kind, srtDir: data.srtDir ?? (await guessSrtDir(f.videoDir)), scanned: true };
  const title = guessTitle(f.videoDir);
  return { ...f, title, code: guessCode(title), srtDir: await guessSrtDir(f.videoDir) };
}

export async function findSeriesFolders(root) {
  const found = [];
  await walk(root, 0, found);
  return Promise.all(found.map(describe));
}

// Folder user tự chọn bằng hộp thoại (có thể ngoài ~/Downloads hoặc sâu hơn gợi ý): đoán như khi quét
export async function inspectFolder(dir) {
  const videoDir = await episodeDir(dir);
  const videos = (await dirents(videoDir)).filter((e) => e.isFile() && !e.name.startsWith('.') && VIDEO_EXT.test(e.name));
  return describe({ videoDir, episodes: videos.filter((e) => parseEpisodeName(e.name)).length });
}

export function createFolderSuggest({ root, now = Date.now }) {
  let cache = null;
  return async ({ refresh = false } = {}) => {
    if (!refresh && cache && now() - cache.at < CACHE_MS) return cache.list;
    const list = (await findSeriesFolders(root)).sort((a, b) => a.title.localeCompare(b.title));
    cache = { at: now(), list };
    return list;
  };
}
