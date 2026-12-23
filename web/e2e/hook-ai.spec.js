import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import catalog from '../../server/src/services/hook-ai/catalog.json' with { type: 'json' };

const pair = ['An reaches for the key.', 'An với lấy chìa khóa.'];
const beat = {
  title: 'Chìa khóa',
  action: pair,
  camera: pair,
  dialogue: pair,
  sound: pair,
  match: pair,
};
const hook = {
  title: 'Tìm lại',
  anchor: '01.mp4',
  logline: pair,
  opening: pair,
  light: pair,
  place: pair,
  cast: [pair, pair],
  beats: Array(4).fill(beat),
};
const savedProject = () => ({
  name: 'Phim thử',
  coverage: '1 / 1 tập',
  story: 'An tìm lại chìa khóa.',
  evidence: 'EP1 00:01 An với lấy chìa khóa.',
  limits: 'Phụ đề',
  hooks: [{ ...hook, genre: 'Combat', anchor: 'EP1.mp4 · 00:01' }],
  rows: [
    {
      name: 'EP1.mp4',
      frames: 3,
      subtitles: ['EP1.srt'],
      story: 'An chạy.',
      evidence: '00:01',
      limits: 'Phụ đề',
    },
  ],
});
test('Hook AI · folder to media, approval and batch', async ({ page }) => {
  const errors = [],
    calls = [];
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-hook-test-'));
  try {
    const file = path.join(dir, '01.mp4');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=240x160:duration=4',
      '-pix_fmt',
      'yuv420p',
      file,
    ]);
    const img = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-i',
      file,
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-',
    ]);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 200));
    });
    await page.route('**/api/hook-ai/**', async (r) => {
      const route = new URL(r.request().url()).pathname.split('/').pop();
      calls.push(route);
      if (route === 'image.png') return r.fulfill({ contentType: 'image/png', body: img });
      if (route === 'output.mp4') return r.fulfill({ path: file });
      if (route === 'rewrite-hook') {
        const { context } = r.request().postDataJSON();
        return r.fulfill({
          json: {
            rows: context.rows.map((row, i) => (i ? row : { en: 'Front view. ' + row.en, vi: 'Mặt trước. ' + row.vi })),
          },
        });
      }
      if (route === 'analyze' && r.request().postDataJSON().byClip)
        return r.fulfill({
          json: {
            clip1: { story: 'Tóm tắt', limits: 'Ảnh mẫu', evidence: '01.mp4' },
          },
        });
      if (route === 'analyze' && r.request().postDataJSON().task === 'pitches')
        return r.fulfill({
          json: {
            pitches: Array.from({ length: r.request().postDataJSON().count }, (_, i) => ({
              title: 'Chìa khóa ' + calls.length + '-' + i,
              source: '01.mp4',
              time: '—',
              cast: 'An',
              opening: 'Chạy',
              turn: 'Đổi khóa',
              cut: 'Cắt',
            })),
          },
        });
      const response = {
        catalog,
        usage: [null, null, { credits: 500, rows: [] }],
        analyze: {
          story: 'Phim thử',
          limits: 'Từ mẫu',
          evidence: '01.mp4',
          hooks: Array.from(
            {
              length: route === 'analyze' ? r.request().postDataJSON().count : 1,
            },
            (_, i) => ({
              ...hook,
              title: 'Ý tưởng ' + calls.length + '-' + i,
            }),
          ),
        },
        quote: { cost: 2 },
        prepare: { cost: 2, token: 'test', at: Date.now() },
        generate: { id: 'test-image', cost: 2 },
        run: { id: 'job' },
        status: {
          state: 'done',
          url:
            route === 'status' && r.request().postDataJSON()?.id === 'test-image'
              ? '/api/hook-ai/assets/image.png'
              : '/api/hook-ai/assets/output.mp4',
        },
      }[route];
      return response ? r.fulfill({ json: response }) : r.abort();
    });
    const act = (a) =>
      page
        .locator('[data-act="' + a + '"]:visible')
        .first()
        .click({ timeout: 3800 });
    await page.goto('/hook-ai/');
    await expect(page.locator('#filmFolder')).toHaveCount(1);
    await page.locator('#filmFolder').setInputFiles(dir);
    await expect(page.locator('[data-act=analyzeFilm]')).toBeEnabled();
    await act('analyzeFilm');
    await expect(page.locator('.contact figure')).toHaveCount(8);
    await act('runFilm');
    // Steps stay locked while the film is being analysed.
    await expect(page.locator('.readingGrid')).toBeVisible();
    await act('go:2');
    await act('newIdeas');
    await page.locator('#ideasType').selectOption('Combat');
    await page.locator('#ideasCount').selectOption('2');
    await act('sendIdeas');
    await expect(page.locator('.pitchList button')).toHaveCount(2);
    await act('expandPitch');
    await act('pitchTab');
    await act('pitch:1');
    await act('expandPitch');
    await expect(page.locator('.hookCard')).toHaveCount(2);
    await act('hook:0');
    await act('handoff');
    await page.locator('#autoWrite').check();
    await act('transfer:3');
    await expect(page.locator('#preview')).toHaveValue(/^Front view/);
    await page.locator('#request').fill('Áo màu đỏ');
    await expect(page.locator('#preview')).not.toHaveValue(/Áo màu đỏ/);
    await page.locator('#langVI').click();
    await expect(page.locator('#preview')).toHaveValue(/^Mặt trước/);
    await act('saveEdit');
    await act('refs');
    await page.locator('dialog [data-act=manualFrames]').click();
    await expect(page.locator('.stillAdd').first()).toBeVisible();
    await page.locator('.stillAdd').first().click();
    await expect(page.locator('.proofRow')).toHaveCount(1);
    await act('saveFrames');
    await expect(page.locator('.slot')).toHaveCount(1);
    await act('regen');
    await expect(page.locator('[data-act=sendVideo]')).toHaveCount(0);
    await expect(page.locator('.ownPhoto img')).toBeVisible();
    await act('toVideo');
    await expect(page.locator('.slot')).toHaveCount(1);
    await expect(page.locator('main .prompt')).toHaveValue(/@image 1/);
    await act('mode:frames');
    await expect(page.locator('.slot')).toHaveCount(2);
    await act('mode:refs');
    await page.locator('#clipFiles').setInputFiles(file);
    await expect(page.locator('main .prompt')).toHaveValue(/@video 1/);
    await act('clearPhotos');
    await expect(page.locator('.slot')).toHaveCount(0);
    await expect(page.locator('main .prompt')).not.toHaveValue(/@image 1/);
    await page.locator('#toast button').click();
    await expect(page.locator('main .prompt')).toHaveValue(/@image 1/);
    await expect(page.locator('main .prompt')).toHaveValue(/@video 1/);
    await act('go:5');
    await expect(page.locator('.boardCard')).toHaveCount(2);
    await act('open:1');
    await page.locator('#morePhotos').setInputFiles({ name: 'new.png', mimeType: 'image/png', buffer: img });
    await expect(page.locator('.slot')).toHaveCount(1);
    await act('go:5');
    await act('batchRun');
    const motion = page.waitForRequest(
      (r) => r.url().endsWith('/hf/prepare') && r.headers()['content-type'].includes('multipart'),
    );
    await act('prepareBatch');
    await expect(page.locator('[data-act=confirmBatch]')).toContainText('4 cr');
    expect(calls.filter((x) => x === 'generate')).toHaveLength(1);
    expect(calls.includes('run')).toBe(false);
    await motion;
    await act('confirmBatch');
    await expect(page.locator('.boardCard video')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.boardCard video')).toHaveCount(2);
    await act('open:0');
    await expect(page.locator('video.realResult')).toHaveCount(1);
    await act('rewrite');
    await expect(page.locator('#promptWriter')).toBeVisible();
    await act('close');
    await act('go:3');
    await act('asset:0');
    const usedPrompt = await page.locator('main .prompt').inputValue();
    await act(
      'recreate:' + (await page.locator('[data-act^="recreate:"]').first().getAttribute('data-act')).split(':')[1],
    );
    await expect(page.locator('main .prompt')).toHaveValue(usedPrompt);
    await expect(page.locator('main .prompt')).toBeFocused();
    await expect(page.locator('.slot')).toHaveCount(1);
    await expect(page.locator('[data-act=regen]')).toBeEnabled();
    await act('asset:2');
    await act('go:2');
    await act('newIdeas');
    await expect(page.locator('#ideasType')).toHaveValue('Combat');
    await act('sendIdeas');
    await expect(page.locator('.pitchList button')).toHaveCount(4);
    expect(errors).toEqual([]);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Studio → Hook AI → Thư viện', async ({ page }) => {
  await page.route('**/api/hook-ai/catalog', (r) => r.fulfill({ json: catalog }));
  await page.route('**/api/hook-ai/usage', (r) => r.fulfill({ json: [null, null, null] }));
  await page.route('**/api/series', (r) => r.fulfill({ json: { series: [] } }));
  await page.goto('/#/hooks');
  await page.locator('.side__item[href="/hook-ai/"]').click();
  await expect(page.locator('#filmFolder')).toHaveCount(1);
  await page.route('**/api/series', (r) =>
    r.fulfill({
      json: { series: [{ id: 'test', title: 'Bộ phim thử', episodes: 1 }] },
    }),
  );
  await page.route('**/api/hook-ai/library/test', (r) =>
    r.fulfill({
      json: {
        name: 'Bộ phim thử',
        id: 'test',
        files: [
          { name: 'ep1.mp4', url: '/demo.mp4' },
          { name: 'ep1.srt', text: 'Nội dung kiểm thử' },
        ],
      },
    }),
  );
  await page.route('**/demo.mp4', (r) => r.fulfill({ status: 404 }));
  await page.locator('[data-act=library]').click();
  await page.getByText('Bộ phim thử').click();
  await page.locator('[data-act=analyzeFilm]').click();
  await expect(page.locator('dialog')).toContainText('Nội dung kiểm thử');
  await expect(page.locator('dialog')).toContainText('1 video không đọc được hình');
  let pending;
  await page.route('**/api/hook-ai/analyze', (route) => {
    pending = route;
  });
  await page.locator('[data-act=runFilm]').click();
  await expect(page.locator('.analysisStage')).toContainText('Đang phân tích · 0 / 1');
  await expect(page.locator('.analysisMeter progress')).toHaveAttribute('value', '0');
  await expect.poll(() => Boolean(pending)).toBe(true);
  await pending.abort();
  await expect(page.locator('.analysisFailure')).toContainText('Mất kết nối');
  await expect(page.getByRole('button', { name: 'Thử phân tích lại' })).toBeVisible();
});

test('Hook AI · show real group progress, recovery and completion', async ({ page }) => {
  const requests = [];
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/hook-ai/**', async (r) => {
    const route = new URL(r.request().url()).pathname.split('/').pop();
    if (route === 'analyze') {
      requests.push(r);
      return;
    }
    if (route === 'catalog') return r.fulfill({ json: catalog });
    if (route === 'usage') return r.fulfill({ json: [null, null, null] });
    if (route === 'progress')
      return r.fulfill({
        json: {
          name: 'Bộ phim thử',
          id: 'progress',
          files: [
            { name: 'episode.mp4', url: '/missing.mp4' },
            {
              name: 'episode.srt',
              text: 'Một dòng phụ đề của phim. '.repeat(1200),
            },
          ],
        },
      });
    return r.abort();
  });
  await page.route('**/missing.mp4', (r) => r.fulfill({ status: 404 }));
  await page.route('**/api/series', (r) =>
    r.fulfill({
      json: { series: [{ id: 'progress', title: 'Bộ phim thử', episodes: 1 }] },
    }),
  );
  await page.goto('/hook-ai/');
  const action = (name) => page.locator('[data-act="' + name + '"]').click();
  await action('library');
  await action('libraryFilm:progress');
  await action('analyzeFilm');
  await expect(page.locator('.awaitConsent')).toContainText('Chờ xác nhận');
  expect(requests).toHaveLength(0);
  await action('runFilm');
  const stage = page.locator('.analysisStage');
  await expect(stage).toContainText('0 / 2 nhóm');
  await expect(page.locator('.analysisClock time')).not.toHaveText('00:00');
  await expect(page.locator('nav [aria-current=step]')).toContainText('Phân tích');
  await expect(page.locator('[data-act=analyzeFilm]')).toHaveCount(0);
  const response = {
    story: 'Tóm tắt',
    evidence: 'Nguồn',
    limits: 'Theo phụ đề',
  };
  const next = async (n) => {
    await expect.poll(() => requests.length).toBeGreaterThanOrEqual(n);
    return requests[n - 1];
  };
  await (await next(1)).fulfill({ json: { clip1: response } });
  await expect(stage).toContainText('1 / 2 nhóm');
  await expect(page.locator('.analysisMeter progress')).toHaveAttribute('value', '1');
  await (await next(2)).fulfill({ status: 422, json: { error: 'analysis' } });
  await expect(page.locator('.analysisFailure')).toBeInViewport();
  await expect(page.locator('.analysisFailure')).toContainText('nhóm 2 / 2');
  await expect(stage).toHaveCount(0);
  await expect(page.locator('#scanPanel')).toContainText('Bộ phim thử');
  await page.setViewportSize({ width: 390, height: 800 });
  await action('analyzeFilm');
  await action('runFilm');
  // Only the missing subtitle fragment needs to be retried.
  await expect(stage).toContainText('0 / 1 nhóm');
  await (await next(3)).fulfill({ json: { clip1: response } });
  await expect(stage).toContainText('Đang tổng hợp mạch phim');
  await expect(stage).toBeInViewport();
  await expect(page.locator('.analysisMeter progress')).not.toHaveAttribute('value', /.*/);
  await (await next(4)).fulfill({ status: 504, json: { error: 'timeout' } });
  await expect(page.locator('.analysisFailure')).toContainText('Đã xử lý 2 phần');
  const download = page.waitForEvent('download');
  await action('savePartial');
  const partial = await fs.readFile(await (await download).path(), 'utf8');
  expect(partial.match(/Tóm tắt/g)).toHaveLength(2);
  await action('analyzeFilm');
  await expect(page.locator('#cacheEstimate')).toContainText('1 lượt AI');
  await action('runFilm');
  const last = await next(5);
  expect(last.request().postDataJSON().summaryOnly).toBe(true);
  expect(last.request().postDataJSON().subs.at(-1).text).toContain(response.story);
  await last.fulfill({ json: response });
  await expect(page.getByRole('heading', { name: 'Phân tích phim' })).toBeVisible();
  await expect(page.locator('.analysisRun')).toHaveCount(0);
  await expect(page.locator('header')).not.toHaveClass(/working/);
  expect(errors).toEqual([]);
});

test('Hook AI · keep episode 50 in the final synthesis and pair numbered subtitles', async ({ page }) => {
  const inputs = [];
  const files = Array.from({ length: 50 }, (_, i) => [
    { name: 'EP' + (i + 1) + '.mp4', url: '/missing.mp4' },
    { name: 'EP' + (i + 1) + '_EN.srt', text: 'Line ' + (i + 1) },
  ]).flat();
  await page.route('**/api/series', (r) =>
    r.fulfill({
      json: { series: [{ id: 'fifty', title: 'Phim dài', episodes: 50 }] },
    }),
  );
  await page.route('**/missing.mp4', (r) => r.fulfill({ status: 404 }));
  await page.route('**/api/hook-ai/**', (r) => {
    const name = r.request().url().split('/').pop();
    if (name === 'usage') return r.fulfill({ json: [null, null, null] });
    if (name === 'catalog') return r.fulfill({ json: catalog });
    if (name === 'fifty') return r.fulfill({ json: { name: 'Phim dài', id: 'fifty', files } });
    if (name !== 'analyze') return r.abort();
    const body = r.request().postDataJSON();
    inputs.push(body);
    const summary = { story: 'Phim thử', limits: 'Phụ đề', evidence: '00:00' };
    if (body.byClip)
      return r.fulfill({
        json: Object.fromEntries(
          body.clips.map((c, i) => ['clip' + (i + 1), { ...summary, story: 'Đã xem ' + c.name }]),
        ),
      });
    return r.fulfill({
      json: {
        ...summary,
        hooks: [{ ...hook, title: 'Hook ' + inputs.length }],
      },
    });
  });
  await page.goto('/hook-ai/');
  const act = (name) =>
    page
      .locator('[data-act="' + name + '"]')
      .first()
      .click();
  await act('library');
  await act('libraryFilm:fifty');
  await expect(page.locator('.sourceFiles button')).toHaveCount(50);
  await expect(page.locator('.subtitleSource')).toContainText('50 / 50');
  await act('analyzeFilm');
  await page.locator('#reviewEpisode').selectOption({ label: 'EP50.mp4' });
  await expect(page.locator('#sampleInfo')).toContainText('Nhóm 7 · 0 ảnh · EP50_EN.srt');
  expect(inputs).toHaveLength(0);
  await act('runFilm');
  await expect(page.locator('.episodeNav button')).toHaveCount(50);
  expect(inputs).toHaveLength(8);
  const groups = inputs.slice(0, 7);
  expect(groups.map((g) => g.clips.length)).toEqual([8, 8, 8, 8, 8, 8, 2]);
  for (let i = 1; i <= 50; i++) {
    const clip = groups.flatMap((g) => g.clips).find((c) => c.name === 'EP' + i + '.mp4');
    expect(clip.subtitles).toEqual(['EP' + i + '_EN.srt']);
  }
  for (const final of inputs.slice(7)) {
    expect(final.count).toBe(1);
    expect(final.subs.some((s) => s.text.includes('Đã xem EP50.mp4'))).toBe(true);
  }
});

test('Hook AI · delete, restore, follow and recover ideas', async ({ page }) => {
  const errors = [];
  let writing = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/series', (r) =>
    r.fulfill({
      json: { series: [{ id: 'one', title: 'Phim thử', episodes: 1 }] },
    }),
  );
  await page.route('**/missing.mp4', (r) => r.fulfill({ status: 404 }));
  await page.route('**/api/hook-ai/**', (r) => {
    const name = r.request().url().split('/').pop();
    if (name === 'usage') return r.fulfill({ json: [null, null, null] });
    if (name === 'catalog') return r.fulfill({ json: catalog });
    if (name === 'one')
      return r.fulfill({
        json: {
          name: 'Phim thử',
          id: 'one',
          files: [
            { name: 'EP1.mp4', url: '/missing.mp4' },
            { name: 'EP1.srt', text: 'Line 1' },
          ],
        },
      });
    if (name !== 'analyze') return r.abort();
    const body = r.request().postDataJSON();
    const summary = { story: 'Phim thử', limits: 'Phụ đề', evidence: '00:00' };
    if (body.byClip) return r.fulfill({ json: { clip1: summary } });
    if (body.task === 'pitches')
      return r.fulfill({
        json: {
          pitches: ['Một', 'Hai', 'Ba'].slice(0, body.count).map((t) => ({
            title: 'Ý ' + t,
            source: 'EP1.mp4',
            time: '—',
            cast: 'An',
            opening: 'Chạy',
            turn: 'Đổi khóa',
            cut: 'Cắt',
          })),
        },
      });
    // Script requests stay open so the running state can be checked.
    if (body.focus) return void writing++;
    return r.fulfill({ json: { ...summary, hooks: [] } });
  });
  const act = (name) =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  const cards = page.locator('.pitchList button');
  const saved = () => expect(page.locator('#saveState')).toHaveText('Đã lưu trên trình duyệt này');
  await page.goto('/hook-ai/');
  await act('library');
  await act('libraryFilm:one');
  await act('analyzeFilm');
  await act('runFilm');
  await expect(page.locator('.readingGrid')).toBeVisible();
  await act('go:2');
  await act('newIdeas');
  await page.locator('#ideasCount').selectOption('2');
  await act('sendIdeas');
  await expect(cards).toHaveCount(2);

  await act('deletePitch');
  await expect(cards).toHaveCount(1);
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Ý Một');
  await act('deletePitch');
  await expect(cards).toHaveCount(1);
  await saved();
  await page.reload();
  await act('restorePitch');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Ý Một');

  await act('pitch:0');
  await act('expandPitch');
  await expect.poll(() => writing).toBe(1);
  await act('pitch:1');
  await page.locator('.taskPill').click();
  await expect(page.locator('#taskPanel')).toContainText('Ý Một');
  await act('task:0');
  await expect(page.locator('#taskPanel')).toBeHidden();
  await expect(page.getByText('Đang viết kịch bản', { exact: true })).toBeVisible();

  await saved();
  await page.reload();
  await act('pitch:0');
  await expect(page.locator('.taskPill')).toHaveCount(0);
  await expect(page.locator('main')).toContainText('Trang đã tải lại khi đang viết');
  await expect(page.locator('[data-act^=viewScript]')).toHaveCount(0);
  await expect(page.locator('[data-act=expandPitch]')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('Hook AI · used-up quota, one history entry, fixed columns and video ref checklist', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1340, height: 760 });
  const later = Date.now() + 3_600_000,
    limits = (left) => ({
      percent: left,
      rows: [{ label: '5 giờ', minutes: 300, left, resets: later }],
      at: Date.now(),
    });
  await page.route('**/api/hook-ai/**', (r) => {
    const name = new URL(r.request().url()).pathname.split('/').pop();
    if (name === 'script') return r.continue();
    if (name === 'usage')
      return r.fulfill({
        json: [limits(0), limits(98), { credits: 500, rows: [], at: Date.now() }],
      });
    if (name === 'catalog') return r.fulfill({ json: catalog });
    if (name === 'quote') return r.fulfill({ json: { cost: 192 } });
    return r.abort();
  });
  const act = (name) =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  await page.goto('/hook-ai/');
  await page.locator('#scriptFile').setInputFiles({
    name: 'Hook-AI.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(savedProject())),
  });
  await expect(page.locator('.readingGrid')).toBeVisible();

  await act('connect');
  await expect(page.locator('dialog[open]')).toContainText('Đã hết hạn mức');
  await expect(page.locator('dialog[open]')).not.toContainText('sắp hết');
  await act('close');

  for (const step of [1, 2, 3, 4]) {
    await act('go:' + step);
    await expect(page.locator('main')).toHaveAttribute('data-phase', String(step));
    expect(await page.locator('[data-act="hist"]:visible').count()).toBeLessThanOrEqual(1);
    const extra = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(extra).toBeLessThanOrEqual(0);
  }
  const need = page.locator('.emptyVideo');
  await expect(need).toContainText('Ref cần cho hook này');
  await expect(need).toContainText('Nhân vật 1');
  await expect(need).toContainText('Bối cảnh');
  await expect(need).toContainText('Còn thiếu');
  await expect(page.locator('.controls .uploadHint')).toContainText('192 cr');

  // The left column scrolls by itself and keeps its place when a setting re-renders the page.
  const controls = page.locator('.controls');
  await controls.evaluate((el) => (el.scrollTop = 120));
  const top = await controls.evaluate((el) => el.scrollTop);
  expect(top).toBeGreaterThan(0);
  await page.evaluate(() => window.render(false));
  expect(await controls.evaluate((el) => el.scrollTop)).toBe(top);
  await expect(page.locator('.createBar')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('Hook AI · folded analysis, live two-way prompt and automatic source updates', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/api/hook-ai/**', (r) => {
    const name = new URL(r.request().url()).pathname.split('/').pop();
    if (name === 'script') return r.continue();
    if (name === 'usage')
      return r.fulfill({
        json: [{}, {}, { credits: 500, rows: [], at: Date.now() }],
      });
    if (name === 'catalog') return r.fulfill({ json: catalog });
    if (name === 'quote') return r.fulfill({ json: { cost: 192 } });
    if (name === 'rewrite-hook')
      return r.fulfill({
        json: {
          translations: r
            .request()
            .postDataJSON()
            .rows.map((x) => (x.from === 'vi' ? 'EN: ' : 'VI: ') + x.text),
        },
      });
    return r.abort();
  });
  const act = (name) =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  await page.goto('/hook-ai/');
  await page.locator('#scriptFile').setInputFiles({
    name: 'Hook-AI.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(savedProject())),
  });
  await expect(page.locator('#fold-story')).toBeVisible();
  await expect(page.locator('#fold-evidence')).toBeHidden();
  await act('fold:evidence');
  await expect(page.locator('#fold-evidence')).toBeVisible();
  await page.locator('.episodeNav button').first().click();
  await expect(page.locator('dialog.episodeDialog')).toBeVisible();
  await expect(page.locator('.episodeView')).toContainText('Nguồn đối chiếu');
  await page.locator('dialog [data-act^="pitchFrom:"]').click();
  await expect(page.locator('#ideasEpisode')).not.toHaveValue('');
  await page.locator('dialog [data-act=close]').click();
  await act('fold:episodes');
  await expect(page.locator('.episodeNav')).toBeHidden();

  await act('go:4');
  await expect(page.locator('.creditLine .spend')).toContainText('192 cr');
  await expect(page.locator('.creditLine .left')).toContainText('308 cr');
  const prompt = page.locator('main .prompt');
  await act('promptLang:vi');
  await prompt.fill('Dòng mới\n' + (await prompt.inputValue()).split('\n').slice(1).join('\n'));
  await expect(page.locator('.pairStatus')).toHaveText('Đã khớp');
  await act('promptLang:en');
  await expect(prompt).toHaveValue(/^EN: Dòng mới\n/);

  await act('go:2');
  await act('layout:2');
  const head = page.locator('.roomTop'),
    headTop = (await head.boundingBox()).y;
  await page.locator('.scriptMain').evaluate((el) => (el.scrollTop = 600));
  expect(Math.abs((await head.boundingBox()).y - headTop)).toBeLessThan(3);
  await expect(page.locator('.roomTop [data-act=setupStory]')).toBeInViewport();
  await page.locator('[data-script=draft][data-fieldname=camera][data-j="1"]').first().fill('Máy hạ chậm từ trần nhà');
  await act('go:4');
  await expect(page.locator('main')).toHaveAttribute('data-phase', '4');
  await expect(prompt).toHaveValue(/EN: Máy hạ chậm từ trần nhà/);
  await expect(page.locator('#toast')).toContainText('Đã cập nhật prompt theo kịch bản mới');
  await expect(page.getByText('Nguồn đã đổi')).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(prompt).toHaveValue(/^EN: Dòng mới\n/);
  expect(errors).toEqual([]);
});

test('Hook AI · automatic frames for both characters and the setting', async ({ page }) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-hook-auto-'));
  try {
    const file = path.join(dir, 'EP1.mp4'),
      looks = ['testsrc2', 'smptebars', 'testsrc', 'rgbtestsrc'];
    execFileSync(
      'ffmpeg',
      [
        ...['-v', 'error'],
        ...looks.flatMap((name) => ['-f', 'lavfi', '-t', '1', '-i', name + '=size=240x426:rate=10']),
        ...['-filter_complex', looks.map((_, i) => '[' + i + ']setsar=1[v' + i + '];').join('')],
        file,
      ].map((x) => (x.startsWith?.('[0]') ? x + '[v0][v1][v2][v3]concat=n=4,format=yuv420p' : x)),
    );
    const errors = [],
      sent = [];
    let failure = 'quota',
      release;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/api/hook-ai/**', async (r) => {
      const name = new URL(r.request().url()).pathname.split('/').pop();
      if (name === 'script') return r.continue();
      if (name === 'usage')
        return r.fulfill({
          json: [{}, {}, { credits: 500, rows: [], at: Date.now() }],
        });
      if (name === 'catalog') return r.fulfill({ json: catalog });
      if (name === 'quote') return r.fulfill({ json: { cost: 1 } });
      if (name !== 'analyze') return r.abort();
      sent.push(r.request().postDataJSON());
      if (sent.at(-1).task === 'isolate')
        return r.fulfill({
          json: {
            boxes: [
              { subject: '0,0,1000,450', others: '0,485,1000,1000', framing: 'bust', view: 'front', outfit: 'same' },
              { subject: '0,0,1000,1000', others: 'NONE', framing: 'full', view: 'front', outfit: 'same' },
              { subject: 'NONE', others: '0,100,1000,900', framing: 'NONE', view: 'NONE', outfit: 'NONE' },
            ],
          },
        });
      if (failure) return r.fulfill({ status: 429, json: { error: failure } });
      await new Promise((done) => (release = done));
      const none = {
        face: 'NONE',
        side: 'NONE',
        body: 'NONE',
        outfit: 'NONE',
        visual: ['Coat', 'Áo khoác'],
      };
      return r.fulfill({
        json: {
          style: ['Test', 'Thử'],
          roles: [
            { ...none, name: 'An', face: '1', body: '2' },
            { ...none, name: 'An' },
          ],
          scene: { match: 'exact', wide: '3', stage: 'NONE', reverse: 'NONE', texture: 'NONE', missing: 'NONE' },
        },
      });
    });
    const act = (name) =>
      page
        .locator('[data-act="' + name + '"]:visible')
        .first()
        .click();
    await page.goto('/hook-ai/');
    await page.locator('#scriptFile').setInputFiles({
      name: 'Hook-AI.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(savedProject())),
    });
    await expect(page.locator('#fold-story')).toBeVisible();
    await act('go:3');
    await act('refs');
    await expect(page.locator('.autoGuide div')).toHaveCount(3);
    await expect(page.locator('.autoGuide')).toContainText('EP1');
    await page.locator('#autoMovies').setInputFiles(file);
    await expect(page.locator('.autoStart [role=alert]')).toContainText('hạn mức');
    expect(sent[0].task).toBe('angles');
    expect(sent[0].frames.length).toBeLessThanOrEqual(6);

    // The switch keeps a running scan, and a closed dialog leaves it in the task pill.
    failure = '';
    await act('autoStart');
    await expect.poll(() => !!release).toBe(true);
    await page.locator('dialog [data-act=manualFrames]').click();
    await expect(page.locator('.frameDesk')).toBeVisible();
    await page.locator('dialog [data-act=autoFrames]').click();
    await expect(page.locator('.autoStart')).toHaveAttribute('aria-busy', 'true');
    await act('close');
    await expect(page.locator('.taskPill')).toContainText('Trích khung');
    release();
    await expect(page.locator('#toast')).toContainText('Đã trích khung');
    await page.locator('#toast button').click();
    await expect(page.locator('[data-act=autoUse]')).toHaveText('Dùng 3 khung');
    await expect(page.locator('.autoGroup button').first()).toHaveAttribute('title', /113 × 426/);
    await expect(page.locator('.autoGroup').nth(2)).toContainText('có người');
    for (const width of [390, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const groups = page.locator('.autoGroup');
      const tops = await groups.evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
      if (width > 760) expect(new Set(tops).size).toBe(1);
      expect(await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    }
    await act('autoUse');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('.photoRack .slot')).toHaveCount(2);
    await act('asset:2');
    await expect(page.locator('.photoRack .slot')).toHaveCount(1);
    expect(errors).toEqual([]);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Hook AI · web menus, stopping AI and the credit effect', async ({ page }) => {
  const errors = [],
    stops = [];
  let jobs = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/hook-ai/catalog', (r) => r.fulfill({ json: catalog }));
  await page.route('**/api/hook-ai/usage', (r) =>
    r.fulfill({ json: [null, null, { credits: 100, rows: [], at: Date.now() }] }),
  );
  await page.route('**/api/hook-ai/hf/**', (r) => r.fulfill({ json: { cost: 1 } }));
  await page.route('**/api/hook-ai/analyze**', (r) => {
    const req = r.request();
    if (req.url().endsWith('/stop')) {
      stops.push(req.url().split('/').at(-2));
      return r.fulfill({ json: { stopped: true } });
    }
    if (req.method() === 'POST') jobs++;
    return r.fulfill({ status: 202, json: { job: 'job' + jobs } });
  });
  await page.goto('/hook-ai/');
  await page.setInputFiles('#scriptFile', {
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(savedProject())),
  });
  await expect(page.locator('.readingGrid')).toBeVisible();
  const act = (name) =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  await act('go:2');
  await page.evaluate(() => globalThis.eval('newIdeas()'));

  const count = page.locator('#ideasCount'),
    menu = page.locator('.pickMenu');
  await count.click();
  await expect(menu.getByRole('option')).toHaveCount(await count.locator('option').count());
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(page.locator('dialog')).toBeVisible();
  await count.press('Enter');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(count).toHaveValue(
    await count
      .locator('option')
      .nth(1)
      .getAttribute('value')
      .then((v) => v ?? '2'),
  );
  await expect(count).toBeFocused();

  await page.fill('#ideasNote', 'Mở bằng cận mắt');
  await act('sendIdeas');
  await expect(page.locator('.ideaLoading')).toBeVisible();
  await act('stopIdeas');
  await expect(page.locator('#ideasInfo')).toContainText('Đã dừng');
  await expect(page.locator('#ideasNote')).toHaveValue('Mở bằng cận mắt');
  expect(stops).toEqual(['job1']);
  await act('sendIdeas');
  await expect.poll(() => jobs).toBe(2);
  await act('close');
  await expect(page.locator('.taskPill')).toContainText('Toàn phim');
  await page.locator('.taskPill').click();
  await expect(page.locator('#taskPanel')).toContainText('Phim Phim thử');
  await page.locator('#taskPanel .stopRun').click();
  await expect(page.locator('.taskPill')).toHaveCount(0);
  expect(stops).toEqual(['job1', 'job2']);
  if (await page.locator('dialog').isVisible()) await act('close');

  await page.evaluate(() => globalThis.eval('spendCredit(38.75)'));
  await expect(page.locator('.spentChip')).toHaveText('−38,75 cr');
  await expect(page.locator('.cell.spending')).toBeVisible();
  await expect(page.locator('.cell.spending')).toHaveCount(0);
  await expect(page.locator('.energy .c2 .digits')).toContainText('61,25 cr');
  expect(errors).toEqual([]);
});
const savedVideo = async (page) => {
  await page.setInputFiles('#scriptFile', {
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(savedProject())),
  });
  await expect(page.locator('.readingGrid')).toBeVisible();
};
test('Hook AI · failed video card, instant deduction, queue and usage log', async ({ page }) => {
  const errors = [];
  let release,
    credits = 100,
    percent = 80;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/hook-ai/**', async (r) => {
    const route = new URL(r.request().url()).pathname.split('/').pop();
    if (route === 'catalog') return r.fulfill({ json: catalog });
    if (route === 'usage')
      return r.fulfill({
        json: [
          { rows: [{ label: 'codex · 5 giờ', minutes: 300, left: percent }], percent, at: Date.now() },
          { rows: [{ label: 'Gemini · 5 giờ', minutes: 300, left: 60 }], percent: 60, at: Date.now() },
          { credits, rows: [], at: Date.now() },
        ],
      });
    if (route === 'quote') return r.fulfill({ json: { cost: 30 } });
    if (route === 'generate') {
      await new Promise((resolve) => (release = resolve));
      return r.fulfill({ json: { id: 'job-one', cost: 30 } });
    }
    if (route === 'status') return r.fulfill({ json: { state: 'failed', reason: 'nsfw', detail: '', refunded: 30 } });
    if (route === 'usage-log')
      return r.fulfill({
        json: {
          text: [
            {
              at: Date.now(),
              kind: 'text',
              task: 'analysis',
              engine: 'Gemini 4 Carbon',
              state: 'done',
              film: 'Phim thử',
              tokens: { input: 41000, output: 1200, cached: 0, total: 42200 },
            },
            {
              at: Date.now() - 5,
              kind: 'text',
              task: 'analysis',
              engine: 'GPT-6.3 Astra',
              state: 'done',
              tokens: { total: 7800 },
            },
          ],
          media: [
            {
              id: 'job-one',
              kind: 'video',
              model: 'kling_4_5_preview',
              display: 'Kling 4.5 Preview',
              at: Date.now(),
              price: 30,
              refunded: 30,
              state: 'failed',
              reason: 'nsfw',
            },
            {
              id: 'x',
              kind: 'image',
              model: 'nano_banana_3',
              display: 'Nano Banana 3',
              at: Date.now(),
              price: 0.75,
              state: 'done',
              reason: '',
            },
          ],
        },
      });
    if (route === 'script') return r.continue();
    return r.abort();
  });
  await page.goto('/hook-ai/');
  await savedVideo(page);
  await page.locator('[data-act="go:4"]').click();
  await expect(page.locator('.energy .c2')).toContainText('100 cr');
  // The page asks for refs first, so start the job where the button would.
  await page.evaluate(() =>
    globalThis.eval(`(async () => {
      draft.prompt = 'An kiss close to the lips, tipsy';
      inputIssue = () => '';
      quoteSet.set(quoteKey(draft, 'video'), { cost: 30, live: true, at: Date.now() });
      generateMedia();
    })()`),
  );
  await expect(page.locator('.c2 .spentChip')).toHaveText('−30 cr');
  await expect.poll(() => !!release).toBe(true);
  await page.locator('[data-act="go:5"]').click();
  const running = page.locator('.boardCard.running');
  await expect(running.locator('.cardRun')).toContainText('Đang gửi ref');
  await expect(running.locator('.runTag')).toHaveText('Đang gen');
  await expect(running.locator('.cardRun time')).toHaveText(/00:0[1-9]/);
  await expect(page.locator('.tabRun')).toHaveText('1');
  // A repeated answer keeps the same card, a new stage draws it again.
  const poll = (status) =>
    page.evaluate(
      (x) => globalThis.eval(`Object.assign(state.jobs.at(-1), ${x}); jobUpdate(state.jobs.at(-1))`),
      status,
    );
  await running.evaluate((el) => (el.dataset.same = 'yes'));
  await poll('{}');
  await expect(running).toHaveAttribute('data-same', 'yes');
  await poll("{ id: 'job-one', status: 'running' }");
  await expect(running.locator('.cardRun')).toContainText('Đang tạo video');
  await expect(running).not.toHaveAttribute('data-same', 'yes');
  await page.locator('[data-act="go:4"]').click();
  credits = 70;
  release();
  const card = page.locator('.failCard');
  await expect(card).toContainText('Bộ lọc nội dung đã chặn cảnh này');
  await expect(card).toContainText('Đã hoàn 30 cr');
  await expect(card.locator('mark')).toHaveText(['hôn, môi sát nhau', 'rượu, say']);
  await expect(card.locator('details p')).toBeHidden();
  await card.getByText('Viết lại nhẹ hơn').click();
  await expect(page.locator('#request')).toHaveValue(/giữ khoảng cách/);
  await page.locator('dialog [data-act=close]').first().click();

  await expect(page.locator('.cell.spending')).toHaveCount(0, { timeout: 9000 });
  percent = 78;
  await page.evaluate(() => globalThis.eval('readUsage()'));
  await expect(page.locator('.c0 .spentChip')).toHaveText('−2%');

  await page.locator('.energy').click();
  await page.getByRole('tab', { name: 'Nhật ký sử dụng' }).click();
  await expect(page.locator('#quotaTab')).toBeHidden();
  await expect(page.locator('.logTiles')).toContainText('0,75 cr');
  await expect(page.locator('.logTiles')).toContainText('42,2k token');
  await expect(page.locator('.logTiles')).toContainText('84% tổng token');
  await expect(page.locator('.barList').first()).toContainText('100%');
  await expect(page.locator('.logList')).toContainText('Bị chặn nội dung');
  await page.locator('[data-act="logKind:image"]').click();
  await expect(page.locator('.logList li')).toHaveCount(1);
  await page.locator('dialog [data-act=close]').first().click();

  await page.locator('[data-act="go:5"]').click();
  await page.locator('[data-act=queue]').click();
  await expect(page.locator('.queueList .queueCost')).toHaveText('30 cr');
  await expect(page.locator('.queueList li')).toContainText('Đã hoàn 30 cr');
  expect(errors).toEqual([]);
});
test('Hook AI · closed steps explain what to finish and analysis can be stopped and continued', async ({ page }) => {
  const errors = [],
    stops = [];
  let jobs = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/missing.mp4', (r) => r.fulfill({ status: 404 }));
  await page.route('**/api/series', (r) =>
    r.fulfill({ json: { series: [{ id: 'progress', title: 'Bộ phim thử', episodes: 1 }] } }),
  );
  await page.route('**/api/hook-ai/**', async (r) => {
    const route = new URL(r.request().url()).pathname.split('/').pop();
    if (route === 'catalog') return r.fulfill({ json: catalog });
    if (route === 'usage') return r.fulfill({ json: [null, null, null] });
    if (route === 'progress')
      return r.fulfill({
        json: {
          name: 'Bộ phim thử',
          id: 'progress',
          files: [
            { name: 'episode.mp4', url: '/missing.mp4' },
            { name: 'episode.srt', text: 'Một dòng phụ đề của phim. '.repeat(1200) },
          ],
        },
      });
    if (route === 'stop') {
      stops.push(r.request().url().split('/').at(-2));
      return r.fulfill({ json: { stopped: true } });
    }
    if (r.request().method() === 'POST') return r.fulfill({ status: 202, json: { job: 'job' + ++jobs } });
    return r.fulfill({ status: 202, json: {} });
  });
  await page.goto('/hook-ai/');
  const act = (name) => page.locator('[data-act="' + name + '"]:visible').first();
  await expect(act('go:2')).toHaveAttribute('data-mode', 'locked');
  await act('go:2').click();
  const guide = page.locator('#flowGuide');
  await expect(guide).toContainText('Cần xong bước 1 trước');
  await guide.getByRole('button').click();
  await expect(guide).toHaveCount(0);
  await expect(page.locator('nav [aria-current=step]')).toContainText('Nguồn phim');

  await act('library').click();
  await act('libraryFilm:progress').click();
  await act('analyzeFilm').click();
  await act('runFilm').click();
  await expect.poll(() => jobs).toBe(2);
  await act('go:0').click();
  await expect(guide).toContainText('Đang phân tích phim');
  await page.keyboard.press('Escape');
  await act('stopAnalysis').click();
  await expect(page.locator('.analysisFailure')).toContainText('Đã dừng phân tích');
  await expect(act('analyzeFilm')).toContainText('Phân tích tiếp');
  expect(stops.sort()).toEqual(['job1', 'job2']);
  expect(errors).toEqual([]);
});

test('Hook AI · change the length, move a cut, add a beat and undo', async ({ page }) => {
  const errors = [],
    sent = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/hook-ai/**', (r) => {
    const route = new URL(r.request().url()).pathname.split('/').pop();
    if (route === 'catalog') return r.fulfill({ json: catalog });
    if (route === 'usage') return r.fulfill({ json: [null, null, null] });
    if (route === 'script') return r.continue();
    if (route === 'rewrite-hook') {
      const body = r.request().postDataJSON();
      sent.push(body);
      const made = { title: 'Beat AI viết', ...Object.fromEntries(body.keys.map((k) => [k, pair])) };
      return r.fulfill({ json: { beats: Object.fromEntries(body.scope.map((i) => [i, made])) } });
    }
    return r.fulfill({ json: {} });
  });
  await page.goto('/hook-ai/');
  await page.locator('#scriptFile').setInputFiles({
    name: 'Phim.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(savedProject())),
  });
  const act = (a) =>
    page
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  await expect(page.locator('.readingGrid')).toBeVisible();
  await act('go:2');
  await act('length');
  await expect(page.locator('#beatRows li')).toHaveCount(4);
  await expect(page.locator('[data-act=beatApply]')).toBeDisabled();

  const cut = page.locator('[data-cut="0"]');
  await cut.focus();
  await page.keyboard.press('ArrowRight');
  await expect(cut).toHaveAttribute('aria-valuenow', '3.5');
  const box = await cut.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x - 70, box.y + 20, { steps: 4 });
  await page.mouse.up();
  expect(+(await cut.getAttribute('aria-valuenow'))).toBeLessThan(3);
  await expect(page.locator('#durationNum')).toHaveValue('12');

  await act('beatInsert:1');
  await page.locator('[data-beatnote="2"]').fill('Cửa bật mở');
  await page.locator('[data-act="beatMode:new"]').click();
  await page.locator('[data-act=beatApply]').click();
  await expect(page.locator('.filmStrip button')).toHaveCount(5);
  expect(sent[0]).toMatchObject({ scope: [2], titles: true });
  expect(sent[0].context.beats[2]).toMatchObject({ isNew: true, note: 'Cửa bật mở' });
  await expect(page.locator('.filmStrip')).toContainText('Beat AI viết');
  await expect(page.locator('.lengthBtn')).toContainText('15s · 5 beat');
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.locator('.filmStrip button')).toHaveCount(4);
  expect(errors).toEqual([]);
});
