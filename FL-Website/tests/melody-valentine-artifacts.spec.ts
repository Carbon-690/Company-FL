import { test, expect, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

// Browser plugin is absent. Chromium exercises each real standalone artifact;
// only the external authorization, private media and CDN boundaries are routed.
const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/gift';
const token = 'a'.repeat(64);
const session = 'b'.repeat(64);
const ids = Array.from({ length: 5 }, (_, n) => `10000000-0000-4000-8000-${String(n + 1).padStart(12, '0')}`);
const media = (id: string) => ({ id, url: `${api}/media/${id}?session=${session}` });
const definitions = [
  { folder: 'Melody Secret', key: 'melody-secret', shell: 'https://melody-artifact.test', payload: {
    recipient: 'Fixture recipient', message: '<img src=x onerror="window.injected=true"> A private confession.',
    instagram: 'fixture.person', music: ids.slice(0, 2).map(media),
  } },
  { folder: 'Valentine Edition', key: 'valentine-edition', shell: 'https://valentine-artifact.test', payload: {
    recipient: 'Fixture recipient', sender: 'Fixture sender', message: '<img src=x onerror="window.injected=true"> A private letter.',
    first_meeting: '2024-02-29', first_date: '2024-03-01', proposal_date: '2024-04-02',
    promise: 'A private promise.', bucket_list: '<script>window.injected=true</script> Travel together.',
    final_message: 'A private ending.', photos: ids.map(media),
  } },
];
type Definition = typeof definitions[number];
const fixture = (definition: Definition, overrides: Record<string, unknown> = {}) => ({ data: {
  session, expires_at: new Date(Date.now() + 300_000).toISOString(), preview: false,
  template_key: definition.key, template_version: 2, payload: definition.payload, ...overrides,
} });
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function serve(page: Page, definition: Definition) {
  const source = resolve(process.cwd(), '../Digital-Artifacts/Dynamic-Hydrated-Artifacts');
  const directory = resolve(source, definition.folder);
  const headers = await readFile(resolve(directory, '_headers'), 'utf8').catch(() => '');
  const csp = /^  Content-Security-Policy: (.+)$/m.exec(headers)?.[1];
  for (const host of ['https://fonts.googleapis.com/**', 'https://cdnjs.cloudflare.com/**', 'https://cdn.jsdelivr.net/**']) {
    await page.route(host, route => route.fulfill({ body: '', contentType: route.request().resourceType() === 'script' ? 'text/javascript' : 'text/css' }));
  }
  await page.route(`${definition.shell}/**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    const name = pathname.replace(/^\/(?:v2\/)?/, '') || 'index.html';
    if (name.includes('..')) return route.fulfill({ status: 404 });
    try {
      const body = await readFile(resolve(directory, name));
      const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
      await route.fulfill({ body, contentType: types[extname(name)] || 'application/octet-stream', ...(csp ? { headers: { 'Content-Security-Policy': csp, 'Referrer-Policy': 'no-referrer' } } : {}) });
    } catch { await route.fulfill({ status: 404 }); }
  });
  const isMelody = definition.key === 'melody-secret';
  const mediaBytes = await readFile(resolve(directory, isMelody ? 'asset/music1.mp3' : 'asset/mene1.jpg'));
  await page.route(`${api}/media/**`, route => route.fulfill({ body: mediaBytes, contentType: isMelody ? 'audio/mpeg' : 'image/jpeg' }));
}

test('valentine-edition: only a fragmentless URL opens the bundled demo', async ({ page }) => {
  const definition = definitions[1];
  await serve(page, definition);
  let calls = 0;
  await page.route(`${api}/open`, route => {
    calls++;
    return json(route, { error: { code: 'GIFT_UNAVAILABLE' } }, 404);
  });
  const entrypoint = `${definition.shell}/v2/`;
  const demo = page.getByText('Demo gift', { exact: true });
  await page.goto(entrypoint);
  await expect(demo).toBeVisible();
  await expect(page.locator('#pin-form')).toBeHidden();
  await expect(page.locator('[data-couple-names]')).toHaveText('Kabir & Aashi');
  await expect(page.locator('.gallery-card img')).toHaveCount(5);
  await expect(page.locator('.letter-card')).toHaveCount(1);
  await expect(page.locator('#final-msg')).toHaveText('Aashi, will you be my Valentine?');
  await expect(page.locator('#celebration-title')).toHaveText('Okay, I’m blushing');
  for (const fragment of ['#gift=', '#gift=invalid', '#preview=old', '#']) {
    await page.goto(entrypoint + fragment);
    await expect(page.getByRole('heading', { name: 'Gift unavailable' })).toBeVisible();
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(demo).toBeHidden();
  }
  expect(calls).toBe(0);
  await page.goto(`${entrypoint}#gift=${token}`);
  await expect(page.getByRole('heading', { name: 'Gift unavailable' })).toBeVisible();
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(demo).toBeHidden();
  expect(calls).toBe(1);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('melody-secret: fragmentless /v2/ renders the bundled demo without a PIN or gift API', async ({ page }) => {
  const definition = definitions[0];
  await serve(page, definition);
  await page.route(`${definition.shell}/v2/runtime-config.js*`, route => route.fulfill({
    contentType: 'text/javascript', body: "export const apiBase = '';",
  }));
  let calls = 0;
  await page.route(`${api}/**`, route => { calls++; return route.abort(); });
  await page.goto(`${definition.shell}/v2/`);
  await expect(page.getByText('Demo gift', { exact: true })).toBeVisible();
  await expect(page.locator('#pin-form')).toBeHidden();
  await expect(page).toHaveTitle('A message for My Love');
  await page.clock.install();
  await page.getByRole('button', { name: 'Tap to Open' }).click();
  await page.clock.runFor(27000);
  await expect(page.locator('#text-2')).toHaveText('My Love 💓');
  await page.locator('#text-4-container').click({ force: true });
  await page.clock.runFor(2600);
  await expect(page.locator('#lyric-wrapper')).toContainText('Every moment with you feels like my favorite song on repeat.');
  await expect(page.locator('#lyric-wrapper')).toContainText('Would you go on a date with me?');
  await expect(page.locator('#track-name')).toHaveText('Samjho Na');
  await page.locator('#btn-next').click();
  await expect(page.locator('#track-name')).toHaveText('Paro');
  expect(calls).toBe(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('melody-secret: narrow music card groups clauses and fits intact text', async ({ page }) => {
  const definition = definitions[0];
  const chinese = '和你在一起的每一个平凡瞬间都让我觉得很幸福我想陪你听喜欢的歌一起走过更多四季';
  const family = '👨‍👩‍👧';
  const message = ['Your laugh, your kindness, the way you listen.', chinese.repeat(2), family.repeat(16)].join('\n\n');

  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await serve(page, definition);
  await page.route(`${api}/open`, route => json(route, fixture(definition, {
    payload: { ...definition.payload, message },
  })));
  await page.goto(`${definition.shell}/v2/#gift=${token}`);
  await expect(page.locator('#start-overlay')).toBeVisible();
  await page.clock.install();
  await page.locator('#start-overlay').click();
  await page.clock.runFor(27000);
  await page.locator('#text-4-container').click({ force: true });
  await expect(page.locator('#music-card-container')).toHaveClass(/active/);

  const { cues, readableHeight } = await page.locator('#canvas-section').evaluate(canvas => ({
    cues: Array.from(canvas.querySelectorAll<HTMLElement>('.lyric-line[data-time]'), line => ({
      text: line.textContent ?? '',
      height: line.offsetHeight,
    })),
    // The top and bottom 14% of the mask are faded.
    readableHeight: canvas.clientHeight * 0.72,
  }));
  const text = cues.map(cue => cue.text);
  const tallestCue = Math.max(...cues.map(cue => cue.height));
  expect(text.some(cue => cue.includes('Your laugh, your kindness,'))).toBe(true);
  expect(text.join('').replace(/\s/gu, '')).toBe(message.replace(/\s/gu, ''));
  expect(text.every(cue => !/[👨👩👧\u200d]/u.test(cue.replaceAll(family, '')))).toBe(true);
  expect(tallestCue).toBeGreaterThan(0);
  expect(tallestCue).toBeLessThanOrEqual(readableHeight + 1);
});

test('melody-secret: invalid fragments and rejected gift links cannot fall back to the demo', async ({ page }) => {
  const definition = definitions[0];
  await serve(page, definition);
  const entrypoint = `${definition.shell}/v2/`;
  let calls = 0;
  await page.route(`${api}/open`, route => {
    calls++;
    return json(route, { error: { code: 'GIFT_UNAVAILABLE' } }, 404);
  });
  await page.goto(entrypoint);
  await expect(page.getByText('Demo gift', { exact: true })).toBeVisible();
  for (const fragment of ['#gift=', '#gift=invalid', '#other', '#']) {
    await page.goto(entrypoint + fragment);
    await expect(page.getByRole('heading', { name: 'Gift unavailable' })).toBeVisible();
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
  }
  expect(calls).toBe(0);
  await page.goto(`${entrypoint}#gift=${token}`);
  await expect.poll(() => calls).toBe(1);
  await expect(page.getByRole('heading', { name: 'Gift unavailable' })).toBeVisible();
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
});

for (const definition of definitions) {
  test(`${definition.key}: server PIN and delayed hydration gate the native scene`, async ({ page }) => {
    await serve(page, definition);
    if (definition.key === 'melody-secret') {
      await page.addInitScript(() => {
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          if (this instanceof HTMLAudioElement && this.src.includes('/gift/media/')) {
            Object.defineProperty(window, 'fixtureGiftAudio', { value: this, configurable: true });
          }
          return play.call(this);
        };
      });
    }
    let release!: () => void;
    const delayed = new Promise<void>(resolve => { release = resolve; });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => {
      // Chromium reports the deliberately rejected wrong-PIN response itself.
      const expectedPinDenial = entry.location().url === `${api}/open` && entry.text().includes('401');
      if (entry.type() === 'error' && !expectedPinDenial) errors.push(entry.text());
    });
    await page.route(`${api}/open`, async route => {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ token, template_key: definition.key, template_version: 2 });
      if (!body.pin) return json(route, { data: { pin_required: true } });
      if (body.pin !== '0421') return json(route, { error: { code: 'PIN_INVALID' } }, 401);
      await delayed; return json(route, fixture(definition));
    });
    await page.goto(`${definition.shell}/#gift=${token}`);
    await expect(page.locator('#pin-form')).toBeVisible();
    const unlock = page.getByRole('button', { name: definition.key === 'melody-secret' ? 'Open gift' : 'Unlock gift' });
    await page.getByLabel('Gift PIN', { exact: true }).fill('1234');
    await unlock.click();
    await expect(page.locator('#pin-error')).toContainText('Incorrect PIN');
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.getByLabel('Gift PIN', { exact: true }).fill('0421');
    await unlock.click();
    await expect(page.locator('#gift-content')).toBeHidden();
    release();
    await expect(page.locator('#gift-content')).toBeVisible();
    await expect(page).toHaveTitle(/Fixture recipient/);
    await page.screenshot({ path: `/tmp/${definition.key}-opening-${test.info().project.name}.png`, fullPage: false, animations: 'disabled' });
    if (definition.key === 'valentine-edition') {
      await expect(page.locator('[data-couple-names]')).toHaveText('Fixture sender & Fixture recipient');
      await expect.poll(() => page.locator('.gallery-card img').evaluateAll(images => images.map(img => img.getAttribute('src'))))
        .toEqual(ids.map(id => `${api}/media/${id}?session=${session}`));
      await expect(page.locator('.date-badge')).toHaveText(['29 February 2024', '1 March 2024', '2 April 2024']);
      await expect(page.locator('#days')).toHaveText(String(Math.floor((Date.now() - Date.UTC(2024, 1, 29)) / 86_400_000)));
      await expect(page.locator('#bucket-list')).toContainText('<script>window.injected=true</script>');
      await expect(page.locator('#coupon-text')).toHaveText('A private promise.');
      await page.locator('.gallery-card').first().click();
      await expect(page.locator('.gallery-card').first()).toHaveClass(/flipped/);
      // The closed envelope floats continuously, so open it by keyboard.
      await page.locator('#envelope-wrapper').press('Enter');
      await expect(page.locator('#envelope-wrapper')).toHaveClass(/open/);
      await expect(page.locator('.letter-card')).toContainText('<img src=x onerror="window.injected=true">');
      // Its existing pulse continuously changes the button's bounding box.
      await page.locator('#question-card .yes-btn').click({ force: true });
      await expect(page.locator('#celebration-overlay')).toHaveClass(/visible/);
      await expect(page.locator('#celebration-text')).toHaveText('A private ending.');
    } else {
      await expect(page.locator('#start-overlay')).toBeVisible();
      await page.clock.install();
      await page.locator('#start-overlay').click();
      await page.clock.runFor(27000);
      await expect(page.locator('#text-2')).toHaveText('Fixture recipient 💓');
      await page.locator('#text-4-container').click({ force: true });
      await page.clock.runFor(2600);
      await expect(page.locator('#music-card-container')).toHaveClass(/active/);
      await expect(page.locator('.sealed-letter')).toHaveJSProperty('complete', true);
      await expect(page.locator('#lyric-wrapper')).toContainText('<img src=x onerror="window.injected=true">');
      await expect(page.locator('#track-name')).toHaveText('Forever yours');
      await page.locator('#btn-next').click();
      await expect(page.locator('#track-name')).toHaveText('Wanna be yours');
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await page.evaluate(expectedUrl => {
        const audio = (window as Window & { fixtureGiftAudio?: HTMLAudioElement }).fixtureGiftAudio;
        if (audio?.src !== expectedUrl) throw new Error('Wrong private track URL');
        // Advance the media clock independently of the scene clock.
        Object.defineProperty(audio, 'currentTime', { value: 20 });
        audio.dispatchEvent(new Event('timeupdate'));
      }, media(ids[1]).url);
      await page.clock.runFor(27000);
      await expect(page.getByRole('button', { name: 'I need some time to think' })).toBeVisible();
    }
    expect(await page.evaluate(() => (window as Window & { injected?: boolean }).injected)).toBeUndefined();
    expect(errors).toEqual([]);
    await page.screenshot({ path: `/tmp/${definition.key}-${test.info().project.name}.png`, fullPage: false, animations: 'disabled' });
    if (definition.key === 'melody-secret') {
      const instagram = 'https://ig.me/m/fixture.person';
      await page.route(instagram, route => route.fulfill({ contentType: 'text/html', body: '<title>Reply fixture</title>' }));
      await page.getByRole('button', { name: 'I feel the same way' }).click();
      await expect(page).toHaveURL(instagram);
    }
  });

  test(`${definition.key}: recipient session revocation clears private text and media`, async ({ page }) => {
    await serve(page, definition);
    await page.route(`${api}/open`, route => json(route, fixture(definition)));
    await page.route(`${api}/session`, route => json(route, { error: { code: 'SESSION_REVOKED' } }, 403));
    await page.goto(`${definition.shell}/#gift=${token}`);
    await expect(page.locator('#gift-content')).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.locator('body')).not.toContainText('Fixture recipient');
    await expect(page.locator('[src*="?session="]')).toHaveCount(0);
    await expect(page.locator('#access-message')).toContainText('unavailable');
  });

  test(`${definition.key}: expiry stops the scene and wrong-template payload fails closed`, async ({ page }) => {
    await serve(page, definition);
    await page.clock.install();
    let calls = 0;
    await page.route(`${api}/open`, route => json(route, fixture(definition, ++calls === 1
      ? { expires_at: new Date(Date.now() + 1000).toISOString() }
      : { template_key: 'hold-me-close' })));
    await page.goto(`${definition.shell}/#gift=${token}`);
    await expect(page.locator('#gift-content')).toBeVisible();
    if (definition.key === 'melody-secret') await page.locator('#start-overlay').click();
    await page.clock.fastForward(1100);
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.clock.runFor(30000);
    await expect(page.locator('body')).not.toContainText('Fixture recipient');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('#access-message')).toContainText('unavailable');
    await expect(page.locator('#gift-content')).toBeHidden();
  });

  test(`${definition.key}: private media cannot be replaced by an external URL`, async ({ page }) => {
    await serve(page, definition);
    const payload = { ...definition.payload };
    const field = definition.key === 'melody-secret' ? 'music' : 'photos';
    Object.assign(payload, { [field]: [
      { id: ids[0], url: 'https://example.com/private.jpg' },
      ...ids.slice(1, definition.key === 'melody-secret' ? 2 : 5).map(media),
    ] });
    await page.route(`${api}/open`, route => json(route, fixture(definition, { payload })));
    await page.goto(`${definition.shell}/#gift=${token}`);
    await expect(page.locator('#access-message')).toContainText('unavailable');
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.locator('[src^="https://example.com"]')).toHaveCount(0);
  });
}

test('valentine-edition: invalid calendar dates cannot initialize a gift', async ({ page }) => {
  const definition = definitions[1];
  await serve(page, definition);
  await page.route(`${api}/open`, route => json(route, fixture(definition, { payload: { ...definition.payload, first_meeting: '2025-02-29' } })));
  await page.goto(`${definition.shell}/#gift=${token}`);
  await expect(page.locator('#access-message')).toContainText('unavailable');
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(page.locator('.gallery-card')).toHaveCount(0);
});

test('valentine-edition: an omitted final message uses the default celebration', async ({ page }) => {
  const definition = definitions[1];
  await serve(page, definition);
  const payload = { ...definition.payload, final_message: undefined };
  await page.route(`${api}/open`, route => json(route, fixture(definition, { payload })));
  await page.goto(`${definition.shell}/v2/#gift=${token}`);
  await page.locator('#yes-btn').click({ force: true });
  await expect(page.locator('#celebration-title')).toHaveText('You are my home');
  await expect(page.locator('#celebration-text')).toHaveText('You make every day feel special. Thank you for choosing us. 💖');
});

test('valentine-edition: specific timeline notes and filled bucket items reach the gift in order', async ({ page }) => {
  const definition = definitions[1];
  await serve(page, definition);
  let bucket_list_extra: string[] = [];
  await page.route(`${api}/open`, route => json(route, fixture(definition, { payload: {
    ...definition.payload, first_date_note: 'A rainy coffee date.', bucket_list_extra,
  } })));
  for (const extras of [[], ['Momos after class'], ['Momos after class', 'Make a playlist']]) {
    bucket_list_extra = extras;
    if (extras.length) await page.reload();
    else await page.goto(`${definition.shell}/v2/#gift=${token}`);
    await expect(page.locator('#timeline-container')).toContainText('A rainy coffee date.');
    await expect(page.locator('#timeline-container')).toContainText('The moment our eyes met');
    await expect(page.locator('#bucket-list .bucket-item')).toHaveText([definition.payload.bucket_list!, ...extras]);
  }
});

test('melody-secret: omitted music keeps fixed tracks and invalid Instagram fails closed', async ({ page }) => {
  const definition = definitions[0];
  await serve(page, definition);
  let calls = 0;
  await page.route(`${api}/open`, route => json(route, fixture(definition, { payload: {
    ...definition.payload, music: [], instagram: ++calls === 1 ? '' : 'person/../../evil',
  } })));
  await page.goto(`${definition.shell}/#gift=${token}`);
  await expect(page.locator('#gift-content')).toBeVisible();
  await page.clock.install();
  await page.locator('#start-overlay').click();
  await page.clock.runFor(27000);
  await page.locator('#text-4-container').click({ force: true });
  await page.clock.runFor(2600);
  await expect(page.locator('#track-name')).toHaveText('Samjho Na');
  await page.locator('#btn-next').click();
  await expect(page.locator('#track-name')).toHaveText('Paro');
  await page.evaluate(() => { location.hash = `gift=${'c'.repeat(64)}`; });
  await expect(page.locator('#access-message')).toContainText('unavailable');
  await expect(page.locator('#gift-content')).toBeHidden();
});
