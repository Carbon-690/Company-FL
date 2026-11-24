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

async function openWarmDeck(page: Page) {
  await page.locator('#startBtn').click();
  const charge = page.locator('#chargeHeart');
  for (let count = 0; count < 17; count++) await charge.dispatchEvent('pointerdown');
  await charge.dispatchEvent('pointerup');
  await expect(page.locator('#meterTrack')).toHaveAttribute('aria-valuenow', '100');
  await page.locator('#envelope').click();
  const cards = page.locator('#deck > .card-item');
  await expect(cards).toHaveCount(5);
  await expect(page.locator('#deckCounter')).toHaveText('1 / 5');
  return cards;
}

for (const product of products) {
  const isPromises = product.key === 'promises-i-made';
  const entryPath = '/v2/';
  const shell = `https://${product.key}.test${entryPath}`;
  const artifact = resolve(process.cwd(), '../Digital-Artifacts/Dynamic-Hydrated-Artifacts', product.folder);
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
    await page.route(`${shell}**`, async route => {
      const pathname = new URL(route.request().url()).pathname;
      const name = pathname.slice(entryPath.length) || 'index.html';
      if (name.includes('..')) return route.fulfill({ status: 404 });
      try {
        const body = await readFile(resolve(artifact, decodeURIComponent(name)));
        const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg' };
        await route.fulfill({ body, contentType: types[extname(name)] ?? 'application/octet-stream', ...(csp ? { headers: { 'Content-Security-Policy': csp, 'Referrer-Policy': 'no-referrer' } } : {}) });
      } catch { await route.fulfill({ status: 404 }); }
    });
    const photo = await readFile(resolve(process.cwd(), '../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Promises I made/asset/mene1.jpg'));
    await page.route(`${api}/media/**`, route => route.fulfill({ body: photo, contentType: 'image/jpeg' }));
  }

  test(`${product.key}: fragmentless and invalid links make no private request or reload`, async ({ page }) => {
    await serve(page);
    let calls = 0;
    await page.route(`${api}/**`, route => { calls++; return json(route, fixture()); });
    await page.goto(shell);
    const demoLabel = page.getByText('Demo gift', { exact: true });
    await expect(demoLabel).toBeVisible();
    await expect(page.locator(product.entry)).toBeVisible();
    await expect(page.locator('#pin-form')).toBeHidden();
    if (isPromises) {
      await expect.poll(() => page.locator('.flip-card img').evaluateAll(images =>
        images.length === 5 && images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
      await page.screenshot({ path: `/tmp/promises-demo-${test.info().project.name}.png` });
    } else {
      const cards = await openWarmDeck(page);
      for (const [index, caption] of [
        'Forever yours 💗', 'I love laughing with you.', 'You make ordinary days feel special.',
        'I’d relive this moment with you.', 'I’d choose you every time.',
      ].entries()) {
        const card = cards.last();
        const image = card.locator('img');
        await expect(image).toHaveAttribute('src', `assets/mene ${index + 1}.jpeg`);
        await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
        await expect(card.locator('.body')).toHaveText(caption);
        await card.click();
        await expect(cards).toHaveCount(4 - index);
      }
      await expect(page.locator('#finalGif')).toBeVisible();
      const startFilter = await page.locator('#scene').evaluate(scene => new Promise<string>(resolve => {
        const overlay = document.getElementById('finalOverlay')!;
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(getComputedStyle(scene).filter);
        });
        observer.observe(overlay, { attributes: true, attributeFilter: ['aria-hidden'] });
      }));
      expect(startFilter).toBe('blur(0px) brightness(1)');
      await expect(page.locator('#finalText')).toHaveText('You make my world blurry with love 👀✨ ..');
      const giftsUrl = 'https://foreverlink.online/gifts';
      const credit = page.getByRole('link', { name: 'Crafted by ForeverLink', exact: true });
      await expect(credit).toHaveAttribute('href', giftsUrl);
      await expect(page.getByRole('button', { name: /Replay Experience/ })).toHaveCount(0);
      await page.route(giftsUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>ForeverLink Gifts</title>' }));
      await credit.click();
      await expect(page).toHaveURL(giftsUrl);
    }
    for (const fragment of ['#', '#gift=', '#gift=invalid', `#preview=${session}`]) {
      await page.goto(`${shell}${fragment}`);
      await expect(page.getByRole('heading', { name: 'Gift unavailable' })).toBeVisible();
      await expect(page.locator('#access-message')).toContainText('gift link');
      await expect(page.locator('#gift-content')).toBeHidden();
      await expect(demoLabel).toBeHidden();
    }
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
    await page.goto(`${shell}#gift=${token}`);
    await expect(page.locator('#gift-content')).toBeHidden();
    release();
    await expect(page.locator('#gift-content')).toBeVisible();
    await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
    await expect(page.locator(product.entry)).toBeVisible();
    expect(await page.title()).toContain(product.key === 'promises-i-made' ? 'Promises' : 'Warm');
    await page.screenshot({ path: `/tmp/${product.key}-entry-${test.info().project.name}.png`, fullPage: false });
    if (product.key === 'promises-i-made') {
      await expect(page.locator('#dynamic-name')).toHaveText('Fixture recipient');
      for (let count = 0; count < 15; count++) await page.locator('#tap-target').click({ force: true });
      await expect(page.locator('#final-screen')).toBeVisible();
      // The floating envelope is never stationary for Playwright's actionability check.
      await page.locator('#the-envelope').click({ force: true });
      await expect(page.locator('#final-title')).toHaveText('Promises I Made');
      await expect(page.locator('#envelope-recipient')).toHaveText('Fixture recipient');
      const cards = page.locator('.flip-card');
      await expect(cards).toHaveCount(5);
      const { photos, promises } = fixture().data.payload;
      for (const [index, photo] of photos.entries()) {
        const card = cards.nth(photos.length - index - 1);
        await expect(card).toContainText(`Promise #${index + 1}`);
        await expect(card.locator('img')).toHaveAttribute('src', photo.url);
        await card.click();
        await expect(card).toHaveClass(/is-flipped/);
        await expect(card.locator('p')).toHaveText(promises![index]);
        await card.click();
        await expect(card).toHaveClass(/is-collected/);
      }
      await expect(page.locator('#keepsake-gallery')).toBeVisible();
      await expect(page.locator('#gallery-grid p')).toHaveText(promises!);
      await page.screenshot({ path: `/tmp/promises-gallery-${test.info().project.name}.png`, fullPage: true });
      await page.getByRole('button', { name: 'Replay Experience' }).click();
      await expect(page.locator('#tap-counter')).toHaveText('0 / 15');
      await expect(page.locator('#tap-target')).toBeVisible();
    } else {
      const cards = await openWarmDeck(page);
      const sceneBounds = await page.locator('#scene').boundingBox();
      expect(sceneBounds).not.toBeNull();
      expect(Math.abs(sceneBounds!.x + sceneBounds!.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);
      for (const [index, id] of ids.entries()) {
        await expect(cards.nth(4 - index).locator('img')).toHaveAttribute('src', `${api}/media/${id}?session=${session}`);
      }
      await expect(page.getByRole('button', { name: /Previous/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Restart', exact: true })).toHaveCount(0);
      await cards.last().click();
      await expect(cards).toHaveCount(4);
      await expect(page.locator('#deckCounter')).toHaveText('2 / 5');
      await page.screenshot({ path: `/tmp/${product.key}-deck-${test.info().project.name}.png`, fullPage: false });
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
      return request.pin === '0421' ? json(route, fixture()) : json(route, { error: { code: 'PIN_INVALID' } }, 401);
    });
    await page.goto(`${shell}#gift=${token}`);
    await expect(page.locator('#pin-form')).toBeVisible();
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
    await page.getByLabel('Gift PIN', { exact: true }).fill('1234');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#access-heading')).toHaveText('Check the gift PIN');
    await expect(page.locator('#gift-content')).toBeHidden();
    await page.getByLabel('Gift PIN', { exact: true }).fill('0421');
    await page.getByRole('button', { name: 'Unlock gift' }).click();
    await expect(page.locator('#gift-content')).toBeVisible();
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  });

  test(`${product.key}: recipient session revocation and expiry dispose private content and pending animation`, async ({ page }) => {
    await serve(page);
    await page.clock.install();
    await page.route(`${api}/open`, route => json(route, fixture()));
    await page.route(`${api}/session`, route => json(route, { error: { code: 'SESSION_REVOKED' } }, 403));
    await page.goto(`${shell}#gift=${token}`);
    await expect(page.locator('#gift-content')).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.locator('img[src*="session="]')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Fixture recipient');
    await page.route(`${api}/open`, route => json(route, fixture({ expires_at: new Date(Date.now() + 1000).toISOString() })));
    await page.getByRole('button', { name: 'Try again' }).click();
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
      if (++calls === 4) return json(route, { error: { code: 'GIFT_UNAVAILABLE' } }, 404);
      const data = fixture(calls === 3 ? { template_key: 'hold-me-close' } : {});
      if (calls === 1) data.data.payload.photos[0].url = 'https://example.com/private.jpg';
      if (calls === 2) data.data.payload.photos[1] = data.data.payload.photos[0];
      return json(route, data);
    });
    await page.goto(`${shell}#gift=${token}`);
    for (let attempt = 1; attempt <= 4; attempt++) {
      await expect(page.locator('#access-heading')).toHaveText('Gift unavailable');
      await expect(page.locator('#gift-content')).toBeHidden();
      await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
      await expect(page.locator('img[src*="session="], img[src^="https://example.com"]')).toHaveCount(0);
      if (attempt < 4) await page.getByRole('button', { name: 'Try again' }).click();
    }
    expect(calls).toBe(4);
  });
}
