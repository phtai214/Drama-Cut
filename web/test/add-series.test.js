import { describe, it, expect } from 'vitest';
import { matchScore, matchRange, normalize } from '../src/lib/fuzzy.js';
import { bodyRule, upsertQuota, findQuota, rememberTitle, removeQuota } from '../src/screens/library/quota-model.js';
import { suggestions } from '../src/screens/library/add-series-dialog.js';

// Folder thật trong ~/Downloads của Trace (GET /api/series/folders, 03/11/2026)
const FOLDERS = [
  { videoDir: '/Users/trace/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)', title: 'Mistaken for a Gold Digger', code: 'MGD', episodes: 35, srtDir: '/x/SRT' },
  { videoDir: '/Users/trace/Downloads/8🟠Bound to the Italian Don/video', title: 'Bound to the Italian Don', code: 'BID', episodes: 45, srtDir: '/x/SRT' },
  { videoDir: '/Users/trace/Downloads/video_hyperreels/kích thích', title: 'kích thích', code: 'KT', episodes: 4, srtDir: null },
  { videoDir: "/Users/trace/Downloads/6.🟢Jared's Estranged Mate/video", title: "Jared's Estranged Mate", code: 'JEM', episodes: 40, srtDir: '/x/SRT', known: true },
];

describe('matchScore', () => {
  it('đầu chuỗi > đầu từ > chữ đầu > nhiều từ > chứa', () => {
    expect(matchScore('mis', 'Mistaken for a Gold Digger')).toBe(100);
    expect(matchScore('gold', 'Mistaken for a Gold Digger')).toBe(80);
    expect(matchScore('mgd', 'Mistaken for a Gold Digger')).toBe(70);
    expect(matchScore('gd', 'Mistaken for a Gold Digger')).toBe(65);
    expect(matchScore('gd', 'Gold Digger', 'GD')).toBe(70);
    expect(matchScore('ital don', 'Bound to the Italian Don')).toBe(60);
    expect(matchScore('igge', 'Mistaken for a Gold Digger')).toBe(40);
    expect(matchScore('zzz', 'Mistaken for a Gold Digger')).toBe(0);
  });

  it('bỏ dấu, không phân biệt hoa thường; chuỗi rỗng khớp hết', () => {
    expect(normalize('Kích Thích đẹp')).toBe('kich thich dep');
    expect(matchScore('kich', 'kích thích')).toBe(100);
    expect(matchScore('', 'bất kỳ')).toBe(1);
    expect(matchRange('gold', 'Mistaken for a Gold Digger')).toEqual([15, 19]);
    expect(matchRange('gd', 'Mistaken for a Gold Digger')).toBeNull();
  });
});

describe('suggestions', () => {
  it('"gd" ra Gold Digger trước; folder đã có trong Thư viện xếp sau; tên đã dùng thành nhóm riêng', () => {
    const out = suggestions('gd', { folders: FOLDERS, recent: ["Dragon Girl's New Choice", 'Gold Digger Season 2'] });
    expect(out.map((s) => s.title)).toEqual(['Mistaken for a Gold Digger', 'Gold Digger Season 2']);
    expect(out.map((s) => s.groupKey)).toEqual(['addSeries.groupFolders', 'addSeries.groupRecent']);
    expect(out[0].data.folder.episodes).toBe(35);
  });

  it('gõ rỗng: chỉ folder có SRT, folder tư liệu gom thành "Folder khác"; folder đã thêm xuống cuối; tên trùng folder không lặp', () => {
    const out = suggestions('', { folders: FOLDERS, recent: ['Bound to the Italian Don', 'Phim cũ'] });
    expect(out.map((s) => s.title || `more:${s.data.more}`)).toEqual(['Mistaken for a Gold Digger', 'Bound to the Italian Don', "Jared's Estranged Mate", 'more:1', 'Phim cũ']);
    const all = suggestions('', { folders: FOLDERS, recent: [], showAll: true });
    expect(all.map((s) => s.title)).toContain('kích thích');
    // Đang gõ thì không gom: folder tư liệu khớp tên vẫn hiện
    expect(suggestions('kich', { folders: FOLDERS, recent: [] }).map((s) => s.title)).toEqual(['kích thích']);
  });
});

describe('quota-model', () => {
  it('luật body theo số video (body-plan.js của server)', () => {
    expect(bodyRule(4)).toEqual({ key: 'addSeries.ruleTyped', vars: { n: 4, a: 2, b: 1, c: 1, bodies: 3, len: '3:45–4:15' } });
    expect(bodyRule(10)).toMatchObject({ vars: { a: 4, b: 3, c: 3, bodies: 3 } });
    expect(bodyRule(1)).toMatchObject({ vars: { a: 1, b: 0, c: 0, bodies: 1 } });
    expect(bodyRule(0)).toBeNull();
  });

  it('thêm / sửa chỉ tiêu theo phim hoặc tên, giữ seriesId đã gắn', () => {
    let q = upsertQuota([], { title: 'Gold Digger', target: 4, seriesId: null });
    expect(q).toEqual([{ title: 'Gold Digger', target: 4 }]);
    q = upsertQuota(q, { title: 'GOLD digger', target: 6, seriesId: 'gd' });
    expect(q).toEqual([{ title: 'GOLD digger', target: 6, seriesId: 'gd' }]);
    q = upsertQuota(q, { title: 'Tên mới', target: 8, seriesId: 'gd' });
    expect(q).toEqual([{ title: 'Tên mới', target: 8, seriesId: 'gd' }]);
    expect(findQuota(q, { seriesId: 'gd' }).target).toBe(8);
    expect(removeQuota(q, q[0])).toEqual([]);
  });

  it('tên vừa dùng lên đầu, không trùng, tối đa 50', () => {
    expect(rememberTitle(['A', 'gold digger', 'B'], 'Gold Digger')).toEqual(['Gold Digger', 'A', 'B']);
    expect(rememberTitle(Array.from({ length: 60 }, (_, i) => `P${i}`), 'Mới')).toHaveLength(50);
  });
});
