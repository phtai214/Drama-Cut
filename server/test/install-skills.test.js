import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { tempDir } from './helpers.js';
import film from '../src/services/hook-ai/film.cjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const NAMES = ['drama-hook-director', 'seedance-drama-prompt', 'super-prompt', 'ua-drama-ai-hook'];
// Bản sao nhỏ của repo để đổi được "bản mới" mà không đụng skill thật
async function setup() {
  const dir = await tempDir();
  const repo = path.join(dir, 'repo');
  const home = path.join(dir, 'home');
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.mkdirSync(home);
  fs.copyFileSync(path.join(ROOT, 'scripts/install-skills.sh'), path.join(repo, 'scripts/install-skills.sh'));
  fs.cpSync(path.join(ROOT, 'skills-codex'), path.join(repo, 'skills-codex'), { recursive: true });
  const at = (name, file = 'SKILL.md') => path.join(home, '.codex/skills', name, file);
  return {
    home, at,
    source: (name) => path.join(repo, 'skills-codex', name, 'SKILL.md'),
    run: () => execFileSync('bash', [path.join(repo, 'scripts/install-skills.sh')], { env: { ...process.env, HOME: home }, encoding: 'utf8' }),
  };
}

describe('cài skill Hook AI', () => {
  it('máy mới: cài đủ skill, lần sau không làm gì thêm', async () => {
    const t = await setup();
    expect(t.run()).toContain('Đã cài 4 skill');
    expect(fs.readdirSync(path.join(t.home, '.codex/skills')).sort()).toEqual(NAMES);
    expect(t.run()).toBe('');
  });

  it('app đọc được mọi skill và mọi phần của Super Prompt', async () => {
    const t = await setup();
    t.run();
    const home = process.env.HOME;
    process.env.HOME = t.home;
    try {
      expect(film.installedSkills().sort()).toEqual(NAMES);
      const code = fs.readFileSync(path.join(ROOT, 'server/src/services/hook-ai/edit.cjs'), 'utf8');
      const sections = ['1', ...[...code.matchAll(/'(\d-\d)'/g)].map((m) => m[1])];
      expect(sections.length).toBeGreaterThan(8);
      for (const n of sections) expect(film.readSkill('super-prompt', 'references', `section-${n}.md`).length, n).toBeGreaterThan(1000);
    } finally {
      process.env.HOME = home;
    }
  });

  it('có bản mới: cập nhật bản chưa sửa, giữ bản đã sửa tay', async () => {
    const t = await setup();
    t.run();
    fs.appendFileSync(t.source('super-prompt'), '\nBản mới\n');
    fs.appendFileSync(t.source('drama-hook-director'), '\nBản mới\n');
    fs.appendFileSync(t.at('drama-hook-director'), '\nSửa tay\n');
    const out = t.run();
    expect(out).toContain('Đã cập nhật 1 skill');
    expect(out).toContain('drama-hook-director');
    expect(fs.readFileSync(t.at('super-prompt'), 'utf8')).toContain('Bản mới');
    const kept = fs.readFileSync(t.at('drama-hook-director'), 'utf8');
    expect(kept).toContain('Sửa tay');
    expect(kept).not.toContain('Bản mới');
  });

  it('skill riêng có sẵn không bị đụng tới', async () => {
    const t = await setup();
    fs.mkdirSync(path.dirname(t.at('super-prompt')), { recursive: true });
    fs.writeFileSync(t.at('super-prompt'), 'Của tôi');
    expect(t.run()).toContain('Đã cài 3 skill');
    expect(fs.readFileSync(t.at('super-prompt'), 'utf8')).toBe('Của tôi');
    expect(fs.readdirSync(path.dirname(t.at('super-prompt')))).toEqual(['SKILL.md']);
  });
});
