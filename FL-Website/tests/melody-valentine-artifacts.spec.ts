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
  const directory = resolve(process.cwd(), '../Digital-Artifacts', definition.folder);
  const headers = await readFile(resolve(directory, '_headers'), 'utf8').catch(() => '');
  const csp = /^  Content-Security-Policy: (.+)$/m.exec(headers)?.[1];
  for (const host of ['https://fonts.googleapis.com/**', 'https://cdnjs.cloudflare.com/**', 'https://cdn.jsdelivr.net/**']) {
    await page.route(host, route => route.fulfill({ body: '', contentType: route.request().resourceType() === 'script' ? 'text/javascript' : 'text/css' }));
  }
  await page.route(`${definition.shell}/**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (name.includes('..')) return route.fulfill({ status: 404 });
    try {
      const body = await readFile(resolve(directory, name));
      const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
      await route.fulfill({ body, contentType: types[extname(name)] || 'application/octet-stream', ...(csp ? { headers: { 'Content-Security-Policy': csp, 'Referrer-Policy': 'no-referrer' } } : {}) });
    } catch { await route.fulfill({ status: 404 }); }
  });
  const photo = await readFile(resolve(process.cwd(), '../Digital-Artifacts/Valentine Edition/asset/mene1.jpg'));
  const audio = await readFile(resolve(process.cwd(), '../Digital-Artifacts/Melody Secret/asset/music1.mp3'));
  await page.route(`${api}/media/**`, route => route.fulfill({ body: definition.key === 'melody-secret' ? audio : photo, contentType: definition.key === 'melody-secret' ? 'audio/mpeg' : 'image/jpeg' }));
}

for (const definition of definitions) {
  test(`${definition.key}: missing capability stays private without reload polling`, async ({ page }) => {
    await serve(page, definition);
    let calls = 0;
    await page.route(`${api}/**`, route => { calls++; return json(route, fixture(definition)); });
    await page.goto(definition.shell);
    await expect(page.locator('#access-message')).toContainText('gift link');
    await expect(page.locator('#gift-content')).toBeHidden();
    expect(calls).toBe(0);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  });

  test(`${definition.key}: server PIN and delayed hydration gate the native scene`, async ({ page }) => {
    await serve(page, definition);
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
      if (body.pin !== '654321') return json(route, { error: { code: 'PIN_INVALID' } }, 401);
      await delayed; return json(route, fixture(definition));
    });
    await page.goto(`${definition.shell}/#gift=${token}`);
    await expect(page.locator('#pin-form')).toBeVisible();
    await page.getByLabel('Gift PIN', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#access-message')).toContainText('PIN');
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.getByLabel('Gift PIN', { exact: true }).fill('654321');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#gift-content')).toBeHidden();
    release();
    await expect(page.locator('#gift-content')).toBeVisible();
    await expect(page).toHaveTitle(/Fixture recipient/);
    await page.screenshot({ path: `/tmp/${definition.key}-opening-${test.info().project.name}.png`, fullPage: false, animations: 'disabled' });
    if (definition.key === 'valentine-edition') {
      await expect(page.locator('[data-couple-names]')).toHaveText('Fixture sender & Fixture recipient');
      await expect(page.locator('.gallery-card img')).toHaveCount(5);
      await expect(page.locator('.gallery-card img').first()).toHaveAttribute('src', `${api}/media/${ids[0]}?session=${session}`);
      await expect(page.locator('.date-badge').first()).toContainText('29 February 2024');
      await expect(page.locator('#bucket-list')).toContainText('<script>window.injected=true</script>');
      await page.locator('.gallery-card').first().click();
      await expect(page.locator('.gallery-card').first()).toHaveClass(/flipped/);
      await page.locator('#envelope-wrapper').click();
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
      await expect(page.locator('#text-2')).toContainText('Fixture recipient');
      await page.locator('#text-4-container').click({ force: true });
      await page.clock.runFor(2600);
      await expect(page.locator('#music-card-container')).toHaveClass(/active/);
      await expect(page.locator('#lyric-wrapper')).toContainText('<img src=x onerror="window.injected=true">');
      await expect(page.locator('#track-name')).toHaveText('Forever yours');
      await page.locator('#btn-next').click();
      await expect(page.locator('#track-name')).toHaveText('Wanna be yours');
    }
    expect(await page.evaluate(() => (window as Window & { injected?: boolean }).injected)).toBeUndefined();
    expect(errors).toEqual([]);
    await page.screenshot({ path: `/tmp/${definition.key}-${test.info().project.name}.png`, fullPage: false, animations: 'disabled' });
  });

  test(`${definition.key}: owner preview revocation clears private text and media`, async ({ page }) => {
    await serve(page, definition);
    let calls = 0;
    await page.route(`${api}/session`, route => ++calls === 1
      ? json(route, fixture(definition, { preview: true }))
      : json(route, { error: { code: 'SESSION_REVOKED' } }, 403));
    await page.goto(`${definition.shell}/#preview=${session}`);
    await expect(page.locator('#preview-label')).toBeVisible();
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
