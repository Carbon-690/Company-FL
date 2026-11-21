import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Browser plugin is not available. Exercise the actual standalone artifact in
// Chromium, replacing only the external authorization/media HTTP boundary.
const artifact = fileURLToPath(new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close/', import.meta.url));
const shell = 'https://hold-artifact.test/v2/';
const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/gift';
const token = 'a'.repeat(64);
const session = 'b'.repeat(64);
const ids = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003'];
const fixture = (overrides: Record<string, unknown> = {}) => ({ data: {
  session, expires_at: new Date(Date.now() + 300_000).toISOString(), preview: false,
  template_key: 'hold-me-close', template_version: 2,
  payload: {
    recipient: 'Fixture recipient', sender: 'Fixture sender', message: 'A private letter\nwith another line.',
    final_message: '<img src=x onerror="window.injected=true">',
    photos: ids.map(id => ({ id, url: `${api}/media/${id}?session=${session}` })), music: null,
  }, ...overrides,
} });

async function serve(page: Page) {
  const headersFile = await readFile(resolve(artifact, '_headers'), 'utf8').catch(() => '');
  const csp = /^  Content-Security-Policy: (.+)$/m.exec(headersFile)?.[1];
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
  await page.route(`${shell}**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    const name = pathname.slice('/v2/'.length) || 'index.html';
    if (name.includes('..')) return route.fulfill({ status: 404 });
    try {
      const body = await readFile(resolve(artifact, name));
      const type: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
      await route.fulfill({ body, contentType: type[extname(name)] || 'application/octet-stream', ...(csp ? { headers: { 'Content-Security-Policy': csp, 'Referrer-Policy': 'no-referrer' } } : {}) });
    } catch { await route.fulfill({ status: 404 }); }
  });
  const photoFixture = await readFile(resolve(artifact, 'assets/sad_bear.gif'));
  await page.route(`${api}/media/**`, route => route.fulfill({ body: photoFixture, contentType: 'image/gif' }));
}

const json = (route: Parameters<Parameters<Page['route']>[1]>[0], body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

test('fragmentless storefront link opens the public demo without a private API request', async ({ page }) => {
  await serve(page);
  let calls = 0;
  await page.route(`${api}/**`, route => { calls++; return json(route, fixture()); });
  await page.goto(shell);
  await expect(page.getByText('Demo gift', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Receive Your Hug' })).toBeVisible();
  await expect(page.locator('#pin-form')).toBeHidden();
  await expect(page.locator('.polaroid-card img')).toHaveCount(3);
  await expect.poll(() => page.locator('.polaroid-card img').evaluateAll(images =>
    images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
  expect(await page.locator('.polaroid-card img').evaluateAll(images => images.map(image => image.getAttribute('src'))))
    .toEqual(['assets/demo-memory-1.jpg', 'assets/demo-memory-2.jpg', 'assets/demo-memory-3.jpg']);
  expect(calls).toBe(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('invalid, retired preview and rejected gift links never fall back to the demo', async ({ page }) => {
  await serve(page);
  const requests: string[] = [];
  await page.route(`${api}/**`, route => {
    requests.push(new URL(route.request().url()).pathname);
    return json(route, { error: { code: 'GIFT_UNAVAILABLE' } }, 404);
  });
  await page.goto(shell);
  await expect(page.getByText('Demo gift', { exact: true })).toBeVisible();
  for (const fragment of ['#gift=', '#gift=invalid', `#preview=${session}`]) {
    await page.goto(shell + fragment);
    await expect(page.locator('#access-heading')).toHaveText('Gift unavailable');
    await expect(page.locator('#gift-content')).toBeHidden();
    await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
  }
  expect(requests).toEqual([]);
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.locator('#access-heading')).toHaveText('Gift unavailable');
  await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
  expect(requests).toEqual(['/functions/v1/foreverlink-api/gift/open']);
});

test('waits for authorized hydration, initializes once and preserves hug letter and ordered cards', async ({ page }) => {
  await serve(page);
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  let openCalls = 0;
  await page.route(`${api}/open`, async route => {
    openCalls++;
    expect(route.request().postDataJSON()).toEqual({ token, template_key: 'hold-me-close', template_version: 2 });
    await delayed; await json(route, fixture());
  });
  await page.route(`${api}/session`, route => json(route, fixture()));
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()); });
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(page.locator('#start-btn')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Fixture recipient');
  release();
  await expect(page.locator('#waiting-text')).toContainText('Fixture recipient');
  await expect(page.getByText('Demo gift', { exact: true })).toBeHidden();
  await expect(page.locator('#start-btn')).toBeEnabled();
  await expect(page.locator('#card1 img')).toHaveAttribute('src', `${api}/media/${ids[0]}?session=${session}`);
  await expect(page.locator('#final-message')).toHaveText('<img src=x onerror="window.injected=true">');
  expect(await page.evaluate(() => (window as Window & { injected?: boolean }).injected)).toBeUndefined();
  await page.locator('#start-btn').click();
  await expect(page.locator('#message-card')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#bonus-section')).toBeVisible();
  await page.getByRole('button', { name: 'Chapter I: Letter' }).click();
  await page.getByRole('button', { name: 'Open letter' }).press('Enter');
  await expect(page.locator('.envelope')).toHaveClass(/open/);
  await expect(page.locator('#letter-body')).toHaveText('A private letter\nwith another line.');
  await page.getByRole('button', { name: 'Chapter II: Memories' }).click();
  const top = page.locator('.polaroid-card').first();
  const initialTop = await top.getAttribute('id');
  await top.click();
  await expect.poll(() => page.locator('.polaroid-card').first().getAttribute('id')).not.toBe(initialTop);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#celebration-screen')).toBeVisible();
  expect(await page.locator('#confetti-container > div').count()).toBeGreaterThan(0);
  expect(openCalls).toBe(1);
  expect(errors).toEqual([]);
  await page.evaluate(() => { location.hash = ''; });
  await expect(page.getByText('Demo gift', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Fixture recipient');
  await expect(page.locator('img[src*="?session="]')).toHaveCount(0);
});

test('PIN challenge and wrong PIN keep the gift private until a successful retry', async ({ page }) => {
  await serve(page);
  let requests = 0;
  await page.route(`${api}/open`, route => {
    requests++;
    const request = route.request().postDataJSON();
    if (!request.pin) return json(route, { data: { pin_required: true } });
    if (!/^[0-9]{4}$/.test(request.pin)) return json(route, { error: { code: 'INVALID_REQUEST', message: 'PIN must contain exactly 4 digits.' } }, 400);
    if (request.pin === '0421') return json(route, fixture());
    return json(route, { error: { code: 'PIN_INVALID', message: 'Wrong PIN' } }, 401);
  });
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.locator('#pin-form')).toBeVisible();
  const pinInput = page.getByLabel('Gift PIN', { exact: true });
  await pinInput.fill('123');
  await page.getByRole('button', { name: 'Unlock gift' }).click();
  await expect(page.locator('#pin-form')).toBeVisible();
  expect(await pinInput.evaluate(input => (input as HTMLInputElement).checkValidity())).toBe(false);
  expect(requests).toBe(1);
  await expect(page.locator('#pin-hint')).toContainText('exactly 4 digits');
  await pinInput.fill('1234');
  await page.getByRole('button', { name: 'Unlock gift' }).click();
  await expect(page.locator('#access-message')).toContainText('PIN');
  await expect(page.locator('#gift-content')).toBeHidden();
  await pinInput.fill('0421');
  await page.getByRole('button', { name: 'Unlock gift' }).click();
  await expect(page.locator('#waiting-text')).toContainText('Fixture recipient');
  expect(requests).toBe(3);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('recipient session revocation clears personalized DOM and media', async ({ page }) => {
  await serve(page);
  await page.route(`${api}/open`, route => json(route, fixture()));
  await page.route(`${api}/session`, route => {
    expect(route.request().postDataJSON()).toEqual({ session });
    return json(route, { error: { code: 'SESSION_REVOKED', message: 'Unavailable' } }, 403);
  });
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.locator('#waiting-text')).toContainText('Fixture recipient');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(page.locator('body')).not.toContainText('Fixture recipient');
  await expect(page.locator('.polaroid-card img')).toHaveCount(0);
  await expect(page.locator('#bg-music')).toHaveCount(0);
  await expect(page.locator('#access-message')).toContainText('unavailable');
});

test('expiry clears private content without waiting for another interaction', async ({ page }) => {
  await serve(page);
  await page.clock.install();
  await page.route(`${api}/open`, route => json(route, fixture({ expires_at: new Date(Date.now() + 1000).toISOString() })));
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.locator('#waiting-text')).toContainText('Fixture recipient');
  await page.locator('#start-btn').click({ force: true });
  await page.clock.fastForward(1100);
  await expect(page.locator('#gift-content')).toBeHidden({ timeout: 4000 });
  await page.clock.fastForward(5000);
  await expect(page.locator('#confetti-container > div')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('A private letter');
});

test('unsafe media is rejected and network failure can be retried', async ({ page }) => {
  await serve(page);
  let attempt = 0;
  await page.route(`${api}/open`, route => {
    attempt++;
    if (attempt === 1) return route.abort('failed');
    const response = fixture();
    response.data.payload.photos[0].url = 'https://example.com/customer.jpg';
    return json(route, response);
  });
  await page.goto(`${shell}#gift=${token}`);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('#access-message')).toContainText('unavailable');
  await expect(page.locator('#gift-content')).toBeHidden();
  await expect(page.locator('img[src^="https://example.com"]')).toHaveCount(0);
});


test('a stalled request times out without a reload and permits a successful retry', async ({ page }) => {
  await serve(page);
  await page.clock.install();
  let attempts = 0;
  await page.route(`${api}/open`, async route => {
    attempts++;
    if (attempts === 1) return;
    await json(route, fixture());
  });
  await page.goto(`${shell}#gift=${token}`);
  await expect.poll(() => attempts).toBe(1);
  await page.clock.fastForward(12001);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('#gift-content')).toBeHidden();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('#waiting-text')).toContainText('Fixture recipient');
  expect(new URL(page.url()).hash).toBe(`#gift=${token}`);
  expect(attempts).toBe(2);
});
