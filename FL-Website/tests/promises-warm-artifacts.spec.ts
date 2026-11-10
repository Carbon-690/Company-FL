import { test, expect, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

// Browser plugin not available. These run the native static artifacts in
// Chromium with explicit private-API/media fixtures, not live acceptance.
const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/gift';
const token = 'a'.repeat(64);
const session = 'b'.repeat(64);
const ids = Array.from({ length: 5 }, (_, index) => `10000000-0000-4000-8000-00000000000${index + 1}`);
const products = [
  { folder: 'Promises I made', key: 'promises-i-made', entry: '#tap-target' },
  { folder: 'Warm of Kiss', key: 'warm-of-kiss', entry: '#startBtn' },
] as const;
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

for (const product of products) {
  const shell = `https://${product.key}.test`;
  const artifact = resolve(process.cwd(), '../Digital-Artifacts', product.folder);
  const fixture = (overrides: Record<string, unknown> = {}) => ({ data: {
    session, expires_at: new Date(Date.now() + 300_000).toISOString(), preview: false,
    template_key: product.key, template_version: 2,
    payload: {
      ...(product.key === 'promises-i-made' ? { recipient: 'Fixture recipient', promises: ['<img src=x onerror="window.injected=true">', 'Promise two', 'Promise three', 'Promise four', 'Promise five'] } : {}),
      photos: ids.map(id => ({ id, url: `${api}/media/${id}?session=${session}` })),
    }, ...overrides,
  } });

  async function serve(page: Page) {
    const headersFile = await readFile(resolve(artifact, '_headers'), 'utf8').catch(() => '');
    const csp = /^  Content-Security-Policy: (.+)$/m.exec(headersFile)?.[1];
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
    await page.route(`${shell}/**`, async route => {
      const pathname = new URL(route.request().url()).pathname;
      const name = pathname === '/' ? 'index.html' : pathname.slice(1);
      if (name.includes('..')) return route.fulfill({ status: 404 });
      try {
        const body = await readFile(resolve(artifact, decodeURIComponent(name)));
        const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg' };
        await route.fulfill({ body, contentType: types[extname(name)] ?? 'application/octet-stream', ...(csp ? { headers: { 'Content-Security-Policy': csp, 'Referrer-Policy': 'no-referrer' } } : {}) });
      } catch { await route.fulfill({ status: 404 }); }
    });
    const photo = await readFile(resolve(process.cwd(), '../Digital-Artifacts/Promises I made/asset/mene1.jpg'));
    await page.route(`${api}/media/**`, route => route.fulfill({ body: photo, contentType: 'image/jpeg' }));
  }

  test(`${product.key}: missing and malformed links make no private request or reload`, async ({ page }) => {
    await serve(page);
    let calls = 0;
    await page.route(`${api}/**`, route => { calls++; return json(route, fixture()); });
    await page.goto(shell);
    await expect(page.locator('#access-message')).toContainText('gift link');
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.evaluate(() => { location.hash = 'gift=invalid'; });
    await expect(page.locator('#access-message')).toContainText('gift link');
    expect(calls).toBe(0);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
    await expect(page.locator('body')).not.toContainText('Tamsi');
  });

  test(`${product.key}: authorized hydration starts once and preserves the native ordered scene`, async ({ page }) => {
    await serve(page);
    let release!: () => void;
    const delayed = new Promise<void>(resolve => { release = resolve; });
    let opens = 0;
    await page.route(`${api}/open`, async route => {
      opens++;
      expect(route.request().postDataJSON()).toEqual({ token, template_key: product.key, template_version: 2 });
      await delayed; await json(route, fixture());
    });
    await page.route(`${api}/session`, route => json(route, fixture()));
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', event => { if (event.type() === 'error') errors.push(event.text()); });
    await page.goto(`${shell}/#gift=${token}`);
    await expect(page.locator('#gift-content')).toBeHidden();
    release();
    await expect(page.locator('#gift-content')).toBeVisible();
    await expect(page.locator(product.entry)).toBeVisible();
    expect(await page.title()).toContain(product.key === 'promises-i-made' ? 'Promises' : 'Warm');
    await page.screenshot({ path: `/tmp/${product.key}-entry-${test.info().project.name}.png`, fullPage: false });
    if (product.key === 'promises-i-made') {
      await expect(page.locator('#dynamic-name')).toHaveText('Fixture recipient');
      for (let count = 0; count < 15; count++) await page.locator('#tap-target').click({ force: true });
      await expect(page.locator('#final-screen')).toBeVisible();
      await page.locator('#the-envelope').click();
      const first = page.locator('.flip-card').last();
      await expect(first).toContainText('Promise #1');
      await expect(first.locator('img')).toHaveAttribute('src', `${api}/media/${ids[0]}?session=${session}`);
      await first.click();
      await expect(first).toHaveClass(/is-flipped/);
      await expect(first.locator('p')).toHaveText('<img src=x onerror="window.injected=true">');
      await first.click();
      await expect(first).toHaveClass(/is-tossed/);
      expect(await page.locator('.flip-card').count()).toBe(5);
    } else {
      await page.locator('#startBtn').click();
      const sceneBounds = await page.locator('#scene').boundingBox();
      expect(sceneBounds).not.toBeNull();
      expect(Math.abs(sceneBounds!.x + sceneBounds!.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);
      for (let count = 0; count < 17; count++) await page.locator('#scene1 h2').dispatchEvent('pointerdown');
      await expect(page.locator('#scene2')).toBeVisible();
      await page.locator('#envelope').click();
      await expect(page.locator('#deck > .card-item')).toHaveCount(5);
      const first = page.locator('#deck > .card-item').last();
      await expect(first.locator('img')).toHaveAttribute('src', `${api}/media/${ids[0]}?session=${session}`);
      await first.click();
      await expect(page.locator('#deck > .card-item')).toHaveCount(4);
      await page.screenshot({ path: `/tmp/${product.key}-deck-${test.info().project.name}.png`, fullPage: false });
      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await expect(page.locator('#startOverlay')).toBeVisible();
      await expect(page.locator('#deck > .card-item')).toHaveCount(0);
    }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(opens).toBe(1);
    expect(await page.evaluate(() => (window as Window & { injected?: boolean }).injected)).toBeUndefined();
    expect(errors).toEqual([]);
    await page.screenshot({ path: `/tmp/${product.key}-scene-${test.info().project.name}.png`, fullPage: false });
  });

  test(`${product.key}: PIN challenge and wrong PIN keep the scene private until retry`, async ({ page }) => {
    await serve(page);
    await page.route(`${api}/open`, route => {
      const request = route.request().postDataJSON();
      if (!request.pin) return json(route, { data: { pin_required: true } });
      return request.pin === '654321' ? json(route, fixture()) : json(route, { error: { code: 'PIN_INVALID' } }, 401);
    });
    await page.goto(`${shell}/#gift=${token}`);
    await expect(page.locator('#pin-form')).toBeVisible();
    await page.getByLabel('Gift PIN', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#access-heading')).toHaveText('Check the gift PIN');
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.getByLabel('Gift PIN', { exact: true }).fill('654321');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#gift-content')).toBeVisible();
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  });

  test(`${product.key}: preview revocation and expiry dispose private content and pending animation`, async ({ page }) => {
    await serve(page);
    await page.clock.install();
    let calls = 0;
    await page.route(`${api}/session`, route => {
      calls++;
      return calls === 1 ? json(route, fixture({ preview: true })) : json(route, { error: { code: 'SESSION_REVOKED' } }, 403);
    });
    await page.goto(`${shell}/#preview=${session}`);
    await expect(page.locator('#preview-label')).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.locator('img[src*="session="]')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Fixture recipient');
    await page.route(`${api}/open`, route => json(route, fixture({ expires_at: new Date(Date.now() + 1000).toISOString() })));
    await page.evaluate(value => { location.hash = `gift=${value}`; }, token);
    await expect(page.locator('#gift-content')).toBeVisible();
    await page.locator(product.entry).click({ force: true });
    await page.clock.fastForward(1100);
    await expect(page.locator('#access-message')).toContainText('expired');
    await page.clock.fastForward(6000);
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.locator('.emoji-particle, .sprinkle, .floating-emoji, img[src*="session="]')).toHaveCount(0);
  });

  test(`${product.key}: rejects unsafe, duplicate and cross-template payloads before hydration`, async ({ page }) => {
    await serve(page);
    let calls = 0;
    await page.route(`${api}/open`, route => {
      const data = fixture(calls === 2 ? { template_key: 'hold-me-close' } : {});
      if (calls === 0) data.data.payload.photos[0].url = 'https://example.com/private.jpg';
      if (calls === 1) data.data.payload.photos[1] = data.data.payload.photos[0];
      calls++;
      return json(route, data);
    });
    await page.goto(`${shell}/#gift=${token}`);
    for (let attempt = 0; attempt < 3; attempt++) {
      await expect(page.locator('#access-heading')).toHaveText('Gift unavailable');
      await expect(page.locator('#gift-content')).toBeHidden();
      await expect(page.locator('img[src*="session="], img[src^="https://example.com"]')).toHaveCount(0);
      if (attempt < 2) await page.getByRole('button', { name: 'Try again' }).click();
    }
    expect(calls).toBe(3);
  });
}
