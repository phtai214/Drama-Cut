// Sổ lệnh cho Command palette (⌘K). Mỗi nguồn (lệnh chung, phim, batch, creative, màn đang mở) đăng ký một provider
// trả danh sách lệnh lúc mở palette, nên chữ luôn theo ngôn ngữ hiện tại và dữ liệu luôn mới.
// Lệnh: { id, group, label, sub?, keywords?, icon?, keys?, suggest?, run }
import { matchScore, normalize } from './fuzzy.js';

const sources = new Map();

export function registerCommands(name, provider) {
  sources.set(name, provider);
  return () => sources.get(name) === provider && sources.delete(name);
}

export function collectCommands() {
  return [...sources.values()].flatMap((p) => {
    try {
      return p() ?? [];
    } catch {
      return []; // một nguồn lỗi (dữ liệu chưa tải) không làm hỏng cả palette
    }
  });
}

// Thứ tự nhóm khi chưa gõ gì; khi gõ, nhóm có lệnh khớp nhất lên đầu
export const GROUP_ORDER = ['recent', 'context', 'actions', 'series', 'batches', 'creatives', 'navigate', 'appearance'];
const PER_GROUP = 6;
const SUGGEST_MAX = 8;

// Gõ đúng một từ khóa (mã phim "gd", tên batch) xếp trên khớp một phần
const scoreOf = (query, c) => {
  const q = normalize(query);
  if ([c.sub, ...(c.keywords ?? [])].some((k) => k && normalize(k) === q)) return 95;
  return Math.max(matchScore(query, c.label), matchScore(query, [c.label, c.sub, ...(c.keywords ?? [])].filter(Boolean).join(' ')) - 5);
};
const groupRank = (g) => GROUP_ORDER.indexOf(g);

// → [{ group, items: [cmd] }]. recent: id lệnh vừa chạy, mới nhất trước
export function rankCommands(query, commands, { recent = [] } = {}) {
  const q = (query ?? '').trim();
  if (!q) {
    const byId = new Map(commands.map((c) => [c.id, c]));
    const recentItems = recent.map((id) => byId.get(id)).filter(Boolean).slice(0, 5);
    const seen = new Set(recentItems.map((c) => c.id));
    const groups = [{ group: 'recent', items: recentItems }];
    const suggested = commands.filter((c) => c.suggest && !seen.has(c.id));
    for (const g of GROUP_ORDER) groups.push({ group: g, items: suggested.filter((c) => c.group === g) });
    let left = SUGGEST_MAX;
    return groups.map((g) => {
      const items = g.group === 'recent' ? g.items : g.items.slice(0, Math.max(0, left));
      if (g.group !== 'recent') left -= items.length;
      return { ...g, items };
    }).filter((g) => g.items.length);
  }
  const scored = commands.map((c) => ({ c, s: scoreOf(q, c) })).filter((x) => x.s > 0);
  const groups = new Map();
  for (const { c, s } of scored.sort((a, b) => b.s - a.s || groupRank(a.c.group) - groupRank(b.c.group))) {
    if (!groups.has(c.group)) groups.set(c.group, { group: c.group, best: s, items: [] });
    const g = groups.get(c.group);
    if (g.items.length < PER_GROUP) g.items.push(c);
  }
  return [...groups.values()]
    .sort((a, b) => b.best - a.best || groupRank(a.group) - groupRank(b.group))
    .map(({ group, items }) => ({ group, items }));
}

// Lệnh vừa chạy: chỉ lưu ở trình duyệt này (tiện riêng cho người dùng, không cần đồng bộ server)
const RECENT_KEY = 'dramacut.palette.recent';
export function readRecent() {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function pushRecent(id) {
  const next = [id, ...readRecent().filter((x) => x !== id)].slice(0, 5);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* chế độ riêng tư: bỏ qua */ }
  return next;
}
