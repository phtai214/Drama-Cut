import { describe, it, expect } from 'vitest';
import { rankCommands, registerCommands, collectCommands } from '../src/lib/commands.js';

const cmd = (id, group, label, extra = {}) => ({ id, group, label, run: () => {}, ...extra });
const ALL = [
  cmd('create-mgd', 'series', 'Tạo output · Mistaken for a Gold Digger', { sub: 'GD', keywords: ['Mistaken for a Gold Digger', 'GD', 'tao output', 'create output'] }),
  cmd('create-jem', 'series', "Tạo output · Jared's Estranged Mate", { sub: 'JEM', keywords: ["Jared's Estranged Mate", 'JEM', 'tao output', 'create output'] }),
  cmd('theme-dark', 'appearance', 'Chế độ màu: Tối', { keywords: ['theme', 'dark'], suggest: true }),
  cmd('batch-1', 'batches', 'Mở GD Batch03', { keywords: ['batch'] }),
];

describe('rankCommands', () => {
  it('gõ "tạo output jared" ra đúng phim, không dấu vẫn khớp', () => {
    const [first] = rankCommands('tao output jared', ALL);
    expect(first.group).toBe('series');
    expect(first.items[0].id).toBe('create-jem');
  });

  it('gõ mã hoặc chữ cái đầu tên phim', () => {
    expect(rankCommands('gd', ALL)[0].items[0].id).toBe('create-mgd');
  });

  it('gõ "toi" ra lệnh đổi theme tối', () => {
    expect(rankCommands('toi', ALL).flatMap((g) => g.items).map((c) => c.id)).toContain('theme-dark');
  });

  it('chưa gõ gì: Gần đây trước, sau đó lệnh gợi ý', () => {
    const groups = rankCommands('', ALL, { recent: ['batch-1', 'gone'] });
    expect(groups.map((g) => g.group)).toEqual(['recent', 'appearance']);
    expect(groups[0].items.map((c) => c.id)).toEqual(['batch-1']);
  });

  it('không khớp gì → mảng rỗng', () => {
    expect(rankCommands('zzzz', ALL)).toEqual([]);
  });
});

describe('registerCommands', () => {
  it('nguồn lỗi không làm hỏng các nguồn khác; gỡ được', () => {
    const off = registerCommands('ok', () => [cmd('a', 'actions', 'A')]);
    const offBad = registerCommands('bad', () => { throw new Error('chưa tải'); });
    expect(collectCommands().map((c) => c.id)).toEqual(['a']);
    off();
    offBad();
    expect(collectCommands()).toEqual([]);
  });
});
