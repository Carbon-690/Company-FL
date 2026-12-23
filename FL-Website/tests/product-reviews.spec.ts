import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const host = 'https://wbmymigalgpaictdhxhq.supabase.co';
const date = '2026-05-18T00:00:00Z';
const user = { id: '97b21306-6955-419e-93d5-779970e3810a', email: 'review-reader@example.invalid', email_confirmed_at: date, is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: date };

// Synthetic records exist only at the external API boundary of this private test.
async function setup(page: Page, { signedIn = false, loseResponse = false, total = 6, legacy = false } = {}) {
  const votes = new Set<string>();
  const errors: string[] = [];
  const unsupported: string[] = [];
  const consoleErrors: string[] = [];
  let voteAttempts = 0;
  const historicalCounts = new Map<string, number>();
  const reviews = legacy ? JSON.parse(readFileSync(new URL('../data/legacy-reviews.json', import.meta.url), 'utf8')).reviews.filter((review: { productId: string }) => review.productId === 'xxx2').map((review: { id: string; productId: string; user: string; rating: number; text: string; date: string; isFeatured: boolean; helpfulVotes: number }) => {
    historicalCounts.set(review.id, review.helpfulVotes);
    return { id: review.id, product_id: review.productId, product_title: 'Melody Secret', attribution: review.user, rating: review.rating, body: review.text, created_at: `${review.date}T00:00:00Z`, is_featured: review.isFeatured, verified_purchase: true };
  }) : Array.from({ length: total }, (_, i) => ({ id: `f4000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, product_id: 'xxx2', product_title: 'Melody Secret', avatar_id: 23 + i % 8, attribution: `Test reader ${i + 1}`, rating: i % 2 ? 3 : 5, body: `Private automated test review ${i + 1}. The personal message made this gift feel thoughtful.`, created_at: date, is_featured: false, verified_purchase: i !== 1 }));
  if (legacy) total = reviews.length;
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !loseResponse) consoleErrors.push(message.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (signedIn) await page.addInitScript(({ user, host }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp, iat: exp - 3600, iss: `${host}/auth/v1` })}.external-test`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token', JSON.stringify({ access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'external-test', user }));
  }, { user, host });
  await page.route(`${host}/**`, async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/user') return json(user);
    if (url.pathname === '/rest/v1/profiles') return json({ id: user.id, username: 'test_reader' });
    if (url.pathname === '/functions/v1/foreverlink-api') {
      const { action, payload } = req.postDataJSON();
      if (action === 'catalog.list') return json({ data: { products: [{ id: 'xxx2', title: 'Melody Secret', slug: 'melody-secret', template_key: 'melody-secret', template_version: 2, published: true, price_minor: 9900, currency: 'INR', kind: 'paid', cover_image: null, image_url: '' }], capabilities: {} } });
      if (action === 'admin.status') return json({ data: { is_admin: false } });
      if (action === 'reviews.list') return json({ data: { reviews: reviews.slice(payload.offset || 0, (payload.offset || 0) + payload.limit).map((review: { id: string }) => ({ ...review, helpful_count: (historicalCounts.get(review.id) ?? 14) + Number(votes.has(review.id)), viewer_has_voted: Boolean(req.headers().authorization) && votes.has(review.id) })), total, average: total ? reviews.reduce((sum: number, review: { rating: number }) => sum + review.rating, 0) / total : null } });
      if (action === 'reviews.helpful') {
        voteAttempts++;
        if (!req.headers().authorization) return json({ error: { message: 'Please sign in with a verified account.' } }, 401);
        votes.add(payload.review_id);
        if (loseResponse && voteAttempts === 1) return route.abort('failed');
        return json({ data: { review_id: payload.review_id, helpful_count: 15, viewer_has_voted: true } });
      }
      unsupported.push(action);
    }
    return json({ error: { message: 'Unsupported test boundary' } }, 400);
  });
  return { votes, errors, consoleErrors, unsupported, get voteAttempts() { return voteAttempts; } };
}

const section = (page: Page) => page.getByRole('region', { name: 'Community reviews', exact: true });
const entry = (page: Page) => section(page).getByRole('article', { name: 'Review by Test reader 1', exact: true });

test('public readers see real rating data, conditional badges, and a keyboard accessible drawer', async ({ page, isMobile }) => {
  const state = await setup(page);
  await page.goto('/gifts/melody-secret');
  await expect(page).toHaveTitle('Melody Secret – A Love Confession with Music | Forever Link');
  const rating = page.getByRole('link', { name: /4\.0 out of 5 6 reviews/ });
  await expect(rating).toHaveAttribute('href', '#reviews');
  await rating.click();
  await expect(section(page).getByRole('heading', { name: 'Reviews' })).toBeInViewport();
  await expect(section(page)).toContainText('Based on 6 customer reviews');
  await expect(section(page).getByRole('article')).toHaveCount(4);
  await expect(entry(page).locator('[data-avatar="23"]')).toBeVisible();
  await expect(entry(page)).toContainText('Verified purchaser');
  await expect(section(page).getByRole('article', { name: 'Review by Test reader 2', exact: true })).not.toContainText('Verified purchaser');
  await entry(page).getByRole('button', { name: 'Helpful (14)', exact: true }).click();
  await expect(entry(page).getByRole('status')).toContainText('Sign in with a verified account');
  expect(state.voteAttempts).toBe(0);
  const readMore = section(page).getByRole('button', { name: 'Read more', exact: true });
  await readMore.click();
  const drawer = page.getByRole('dialog', { name: /Community stories/ });
  await expect(drawer.getByRole('article')).toHaveCount(6);
  await expect(drawer.getByRole('article').first().locator('[data-avatar="23"]')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close reviews' })).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
  await page.keyboard.press('Shift+Tab');
  expect(await drawer.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(readMore).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  await section(page).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await section(page).screenshot({ path: `/tmp/product-reviews-${isMobile ? 'mobile' : 'desktop'}.png` });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await readMore.click();
  await drawer.getByRole('button', { name: 'Close reviews', exact: true }).click();
  await expect(drawer).toHaveCount(0);
  await expect(readMore).toBeFocused();
  if (!isMobile) {
    await readMore.click();
    await expect(drawer).toBeVisible();
    await page.mouse.click(5, 300);
    await expect(drawer).toHaveCount(0);
    await expect(readMore).toBeFocused();
  }
  expect(state.consoleErrors).toEqual([]);
  expect(state.errors).toEqual([]); expect(state.unsupported).toEqual([]);
});

test('a vote is shared with the drawer, survives reload, and cannot be repeated', async ({ page }) => {
  const state = await setup(page, { signedIn: true });
  await page.goto('/gifts/melody-secret');
  await entry(page).getByRole('button', { name: 'Helpful (14)', exact: true }).click();
  const thanks = entry(page).getByRole('button', { name: 'Thanks for your feedback (15)', exact: true });
  await expect(thanks).toHaveAttribute('aria-pressed', 'true');
  await expect(thanks).toBeDisabled();
  await section(page).getByRole('button', { name: 'Read more', exact: true }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('article', { name: 'Review by Test reader 1', exact: true }).getByRole('button', { name: 'Thanks for your feedback (15)', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(entry(page).getByRole('button', { name: 'Thanks for your feedback (15)', exact: true })).toBeDisabled();
  expect(state.votes.size).toBe(1); expect(state.voteAttempts).toBe(1);
  expect(state.errors).toEqual([]); expect(state.unsupported).toEqual([]);
});

test('a lost response offers a retry and confirms the single persisted vote', async ({ page }) => {
  const state = await setup(page, { signedIn: true, loseResponse: true });
  await page.goto('/gifts/melody-secret');
  await entry(page).getByRole('button', { name: 'Helpful (14)', exact: true }).click();
  await expect(entry(page).getByRole('status')).toContainText('Could not connect');
  await entry(page).getByRole('button', { name: 'Helpful (14)', exact: true }).click();
  await expect(entry(page).getByRole('button', { name: 'Thanks for your feedback (15)', exact: true })).toBeDisabled();
  expect(state.voteAttempts).toBe(2); expect(state.votes.size).toBe(1);
  expect(state.errors).toEqual([]); expect(state.unsupported).toEqual([]);
});

test('the drawer can browse beyond the first hundred reviews', async ({ page }) => {
  const state = await setup(page, { total: 105 });
  await page.goto('/gifts/melody-secret');
  await section(page).getByRole('button', { name: 'Read more', exact: true }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('article')).toHaveCount(100);
  await drawer.getByRole('button', { name: 'Load more reviews', exact: true }).click();
  await expect(drawer.getByRole('article')).toHaveCount(105);
  await expect(drawer.getByRole('button', { name: 'Load more reviews', exact: true })).toHaveCount(0);
  expect(state.errors).toEqual([]); expect(state.unsupported).toEqual([]);
});

test('owner-confirmed legacy reviews retain their original content, dates and real average', async ({ page, isMobile }) => {
  const state = await setup(page, { legacy: true });
  await page.goto('/gifts/melody-secret');
  await expect(section(page)).toContainText('4.3');
  await expect(section(page)).toContainText('Based on 4 customer reviews');
  const meghna = section(page).getByRole('article', { name: 'Review by Meghna C.', exact: true });
  await expect(meghna).toContainText('10 Apr 2026');
  await expect(meghna).toContainText('Works well. The transition from the music player to the message is smooth. Good for a quick confession without making it awkward.');
  await expect(meghna.getByRole('button', { name: 'Helpful (88)', exact: true })).toBeVisible();
  await expect(section(page).getByText('Verified purchaser', { exact: true })).toHaveCount(4);
  await section(page).scrollIntoViewIfNeeded();
  await section(page).screenshot({ path: `/tmp/product-reviews-legacy-${isMobile ? 'mobile' : 'desktop'}.png` });
  expect(state.errors).toEqual([]); expect(state.consoleErrors).toEqual([]); expect(state.unsupported).toEqual([]);
});

test('a product without reviews has no invented rating or Helpful counts', async ({ page }) => {
  const state = await setup(page, { total: 0 });
  await page.goto('/gifts/melody-secret');
  await expect(section(page)).toContainText('No reviews yet.');
  await expect(page.locator('a[href="#reviews"]')).toHaveCount(0);
  await expect(section(page).getByRole('img')).toHaveCount(0);
  await expect(section(page).getByRole('button')).toHaveCount(0);
  expect(state.errors).toEqual([]); expect(state.consoleErrors).toEqual([]); expect(state.unsupported).toEqual([]);
});
