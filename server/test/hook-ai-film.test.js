import { it, expect } from 'vitest';
import film from '../src/services/hook-ai/film.cjs';

const summary = {
  story: 'Câu chuyện',
  evidence: 'EP1 00:30',
  limits: 'Phụ đề',
};
const request = {
  writer: 'Gemini 4 Neon',
  effort: 'high',
  count: 3,
  note: '',
  clips: [
    { name: 'EP1.mp4', subtitles: ['EP1_EN.srt'] },
    { name: 'EP2.mp4', subtitles: ['EP2_EN.srt'] },
  ],
  frames: [],
  subs: [
    { name: 'EP1_EN.srt', text: 'A' },
    { name: 'EP2_EN.srt', text: 'B' },
  ],
  summaryOnly: true,
  byClip: true,
};
it('requires a verified structure for every submitted episode and allows time for high effort', () => {
  const plan = film.build(request);
  expect(plan.args[plan.args.indexOf('--print-timeout') + 1]).toBe('720s');
  expect(plan.args).toContain('gemini-4-neon-high');
  expect(plan.layout.required).toEqual(['clip1', 'clip2']);
  const data = { clip1: summary, clip2: { ...summary, evidence: 'EP2 00:14' } };
  expect(film.decode(JSON.stringify({ structured_output: data }), plan)).toEqual(data);
  expect(
    film.decode(
      JSON.stringify({
        response: '```json\n' + JSON.stringify(data) + '\n```',
      }),
      plan,
    ),
  ).toEqual(data);
  expect(() => film.decode(JSON.stringify({ structured_output: { clip1: summary } }), plan)).toThrow();
  expect(() => film.decode('{"is_error":true,"error":"print timeout after 4m0s with turn in progress"}', plan)).toThrow(
    'timeout',
  );
});
it('distinguishes provider errors without passing raw diagnostics to the browser', () => {
  expect(film.failureReason('quota exceeded')).toBe('quota');
  expect(film.failureReason('not logged in')).toBe('auth');
  expect(film.failureReason('something else')).toBe('provider');
  expect(film.failureReason('ERROR: Your workspace is out of credits. Ask your workspace owner')).toBe('quota');
  // Codex echoes the prompt first, so words in the story must not pick the reason.
  expect(film.failureReason('user\nThe bomb timeout is near\nERROR: You are out of credits.')).toBe('quota');
  expect(
    film.failureReason(
      '{"type":"item.completed","item":{"text":"timeout"}}\n{"type":"error","message":"usage limit reached"}',
    ),
  ).toBe('quota');
});
it('only imports validated script fields', () => {
  const pair = ['en', 'vi'];
  const shot = {
    title: 'test',
    camera: pair,
    action: pair,
    sound: pair,
    match: pair,
    dialogue: pair,
  };
  const hook = {
    title: 'title',
    anchor: 'EP1',
    genre: 'combat',
    logline: pair,
    opening: pair,
    place: pair,
    light: pair,
    cast: [pair, pair],
    beats: Array(4).fill(shot),
  };
  const data = {
    ...summary,
    hooks: [hook],
    name: 'Phim',
    rows: [],
    coverage: '1 video',
  };
  expect(film.readScript({ ...data, id: 'x', jobs: ['x'], libraryId: 'x' })).toEqual(data);
  expect(() => film.readScript({ ...data, hooks: [{ ...hook, beats: [shot] }] })).toThrow();
  const edited = { ...hook, seconds: 15, locks: [false, true, true, true] };
  const imported = film.readScript({
    ...data,
    hooks: [{ ...edited, poster: 'ignore', writer: 'ignore' }],
  });
  expect(imported.hooks).toEqual([edited]);
  const six = { ...hook, seconds: 20, lens: [2, 3, 3, 4, 4, 4], beats: Array(6).fill(shot) };
  expect(film.readScript({ ...data, hooks: [six] }).hooks).toEqual([six]);
  for (const invalid of [
    { lens: [6, 6] },
    { lens: [0, 5, 5, 5] },
    { seconds: 100 },
    { locks: [true] },
    { locks: [1, 2, 3, 4] },
  ])
    expect(() => film.readScript({ ...data, hooks: [{ ...edited, ...invalid }] })).toThrow();
});

it('includes the requested opening and episode only in the hook writing prompt', () => {
  const input = { ...request, focus: 'EP2.mp4', openingStyle: 'Lộ bí mật' };
  expect(film.build(input).args.at(-1)).not.toContain('"focus"');
  const plan = film.build({ ...input, summaryOnly: false, count: 1 });
  const prompt = plan.args.at(-1);
  expect(JSON.parse(prompt.split('\n').at(-1))).toMatchObject({
    focus: input.focus,
    openingStyle: input.openingStyle,
  });
  expect(prompt).toContain('Không bịa timecode');
});

it('validates short ideas separately from shot scripts and their cast evidence', () => {
  const idea = {
    title: 'Door',
    source: 'EP2.mp4',
    time: '00:22',
    cast: 'An, Lan',
    opening: 'Key',
    turn: 'Locked',
    cut: 'EP2',
  };
  const pitches = film.build({
    ...request,
    summaryOnly: false,
    task: 'pitches',
    count: 1,
  });
  expect(film.decode(JSON.stringify({ pitches: [idea] }), pitches)).toEqual({
    pitches: [idea],
  });
  expect(() => film.decode(JSON.stringify({ pitches: [{ ...idea, source: '' }] }), pitches)).toThrow();
  expect(() => film.decode(JSON.stringify({ pitches: [{ ...idea, source: 'video' }] }), pitches)).toThrow();
  const focus = film.build({
    ...request,
    summaryOnly: false,
    task: 'pitches',
    count: 1,
    focus: 'EP1.mp4',
  });
  expect(() => film.decode(JSON.stringify({ pitches: [idea] }), focus)).toThrow();
  const expansion = film.build({
    ...request,
    summaryOnly: false,
    task: 'expand',
    count: 1,
  });
  expect(expansion.layout.required).toContain('casting');
  expect(expansion.layout.properties.hooks.maxItems).toBe(1);
  expect(expansion.layout.properties.casting.properties.roles.items.required).toEqual([
    'name',
    'frame',
    'detail',
    'visual',
  ]);
  const angles = film.build({
    ...request,
    summaryOnly: false,
    task: 'angles',
    count: 1,
  });
  const person = {
    name: 'An',
    face: '3',
    side: 'NONE',
    body: '7',
    outfit: 'NONE',
    visual: ['Red coat', 'Áo đỏ'],
  };
  const reply = {
    style: ['Live action', 'Người đóng'],
    roles: [person, { ...person, name: 'Lan' }],
    scene: { match: 'near', wide: '9', stage: '4', reverse: 'NONE', texture: 'NONE', missing: 'sofa' },
  };
  expect(film.decode(JSON.stringify(reply), angles)).toEqual(reply);
  expect(() => film.decode(JSON.stringify({ ...reply, roles: [person] }), angles)).toThrow();
  const isolate = film.build({ ...request, summaryOnly: false, task: 'isolate', count: 1 });
  expect(isolate.layout.properties.boxes.minItems).toBe(Math.max(1, request.frames.length));
  expect(isolate.layout.properties.boxes.items.required).toEqual(['subject', 'others', 'framing', 'view', 'outfit']);
});

it('keeps a detached request alive after the HTTP response ends and makes the verified result pollable', async () => {
  const { Readable } = await import('node:stream');
  const { EventEmitter } = await import('node:events');
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'studio-test-film-'));
  const original = process.env.PATH;
  try {
    const data = { clip1: summary, clip2: summary };
    await writeFile(join(dir, 'agy'), "#!/bin/sh\nprintf '%s' '" + JSON.stringify(data) + "'\n", { mode: 0o700 });
    process.env.PATH = dir;
    const req = Object.assign(Readable.from([JSON.stringify(request)]), {
      headers: { prefer: 'respond-async' },
    });
    let job;
    const res = Object.assign(new EventEmitter(), {
      writeHead(code) {
        this.code = code;
      },
      end(raw) {
        job = JSON.parse(raw).job;
        this.emit('close');
      },
    });
    await film.analyze(req, res);
    expect(res.code).toBe(202);
    expect(job).toBeTruthy();
    const poll = {
      status(code) {
        this.code = code;
        return this;
      },
      json(body) {
        this.body = body;
      },
    };
    film.status({ params: { id: job } }, poll);
    expect(poll.code).toBe(200);
    expect(poll.body).toEqual(data);
  } finally {
    process.env.PATH = original;
    await rm(dir, { recursive: true, force: true });
  }
});

// A stand-in for the AI command that writes its process id and then never answers.
async function slowTool(run) {
  // A busy computer can take seconds to start or end a program.
  const slow = { timeout: 10000 };
  const { mkdtemp, writeFile, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'studio-test-stop-'));
  const original = process.env.PATH;
  const alive = (pid) => {
    try {
      return process.kill(pid, 0);
    } catch {
      return false;
    }
  };
  try {
    await writeFile(join(dir, 'agy'), '#!/bin/sh\necho $$ > "' + dir + '/pid"\nexec /bin/sleep 30\n', { mode: 0o700 });
    process.env.PATH = dir;
    await run({
      started: () =>
        expect.poll(async () => +(await readFile(join(dir, 'pid'), 'utf8').catch(() => 0)), slow).toBeGreaterThan(0),
      ended: async () => {
        const pid = +(await readFile(join(dir, 'pid'), 'utf8'));
        await expect.poll(() => alive(pid), slow).toBe(false);
      },
    });
  } finally {
    process.env.PATH = original;
    await rm(dir, { recursive: true, force: true });
  }
}
const reply = (EventEmitter, extra = {}) =>
  Object.assign(new EventEmitter(), {
    writeHead(code) {
      this.code = code;
    },
    end(raw) {
      this.body = JSON.parse(raw);
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
    ...extra,
  });

it('stops a running request together with its AI process', { timeout: 25000 }, async () => {
  const { Readable } = await import('node:stream');
  const { EventEmitter } = await import('node:events');
  await slowTool(async ({ started, ended }) => {
    const req = Object.assign(Readable.from([JSON.stringify(request)]), { headers: { prefer: 'respond-async' } });
    const res = reply(EventEmitter);
    const work = film.analyze(req, res);
    await started();
    const params = { id: res.body.job };
    const stopped = reply(EventEmitter);
    await film.stop({ params }, stopped);
    expect(stopped.body).toEqual({ stopped: true });
    await ended();
    await work;
    const poll = reply(EventEmitter);
    film.status({ params }, poll);
    expect(poll.body.error).toBe('stopped');
    const missing = reply(EventEmitter);
    await film.stop({ params: { id: 'none' } }, missing);
    expect(missing.code).toBe(404);
  });
});

it('ends a rewrite when the page closes the request', { timeout: 25000 }, async () => {
  const { Readable } = await import('node:stream');
  const { EventEmitter } = await import('node:events');
  const { default: writer } = await import('../src/services/hook-ai/hook-writer.cjs');
  await slowTool(async ({ started, ended }) => {
    const pair = ['a', 'b'];
    const input = {
      engine: 'Gemini 4 Neon',
      effort: 'medium',
      brief: 'Lower the camera',
      scope: [0],
      keys: ['camera'],
      context: { locks: [], beats: Array(4).fill({ camera: pair }) },
    };
    const res = reply(EventEmitter, { writableEnded: false });
    const work = writer.writeHook(Readable.from([JSON.stringify(input)]), res);
    await started();
    res.destroyed = true;
    res.emit('close');
    await ended();
    await work;
    expect(res.body).toBeUndefined();
  });
});

it('writes a script with the requested seconds and number of beats', () => {
  const input = { ...request, summaryOnly: false, byClip: false, count: 1, task: 'expand' };
  const text = (more) => JSON.stringify(film.build({ ...input, ...more }).args);
  expect(text({})).toContain('Mỗi hook 12s gồm 4 shot 3s. 0–3s làm theo openingStyle');
  expect(text({ seconds: 20, beats: 7 })).toContain('Mỗi hook 20s gồm đúng 7 shot dài bằng nhau, mỗi shot 2.86s');
  for (const wrong of [{ seconds: 90 }, { beats: 1 }, { beats: 13 }, { seconds: 12.5 }])
    expect(() => film.build({ ...input, ...wrong })).toThrow('input');
});
it('rewrites any beat of a longer script, with its own cut points and a title', async () => {
  const { default: writer } = await import('../src/services/hook-ai/hook-writer.cjs');
  const pair = ['a', 'b'];
  const input = {
    engine: 'Gemini 4 Neon',
    effort: 'medium',
    brief: 'Fit the time',
    scope: [4],
    keys: ['camera'],
    titles: true,
    context: { seconds: 14, cues: [0, 2, 5, 8, 11, 14], locks: [], beats: Array(5).fill({ camera: pair }) },
  };
  expect(writer.compile(input).at(-1)).toContain(
    '5 contiguous beats, 14 seconds total. Cut points in seconds are 0, 2',
  );
  expect(() => writer.compile({ ...input, scope: [5] })).toThrow();
  expect(() => writer.compile({ ...input, context: { ...input.context, cues: [0, 2, 2, 8, 11, 14] } })).toThrow();
  const answer = (beat) => JSON.stringify({ structured_output: { shot4: beat } });
  expect(writer.extract(answer({ title: 'Cú chốt', camera: pair }), input)).toEqual({
    beats: { 4: { title: 'Cú chốt', camera: pair } },
  });
  expect(() => writer.extract(answer({ camera: pair }), input)).toThrow();
});

it('works on a computer without the personal skill files', async () => {
  const [fs, os, path] = await Promise.all(['node:fs', 'node:os', 'node:path'].map((x) => import(x)));
  const home = process.env.HOME,
    empty = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-home-'));
  process.env.HOME = empty;
  try {
    const args = (note) => film.build({ ...request, note }).args.join(' ');
    expect(film.installedSkills()).toEqual([]);
    expect(args('$drama-hook-director Tìm xung đột')).toContain('Tìm xung đột');
    expect(() => args('$unknown-skill')).toThrow('skill');
    const file = path.join(empty, '.codex/skills/drama-hook-director/SKILL.md');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'Personal rule');
    expect(film.installedSkills()).toEqual(['drama-hook-director']);
    expect(args('$drama-hook-director')).toContain('Personal rule');
  } finally {
    process.env.HOME = home;
    fs.rmSync(empty, { recursive: true, force: true });
  }
});
