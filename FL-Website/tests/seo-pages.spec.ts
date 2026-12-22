import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, test, type Page } from '@playwright/test';
import type { BackendProduct, Catalog } from '../app/lib/backend';
import demos from '../app/data/store-demos.json' with { type: 'json' };
import { hasGiftEditor } from '../app/lib/personalization';

const origin = 'https://foreverlink.online';
let catalog: Catalog;
let product: BackendProduct;

test.beforeAll(async () => {
  const snapshot = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8')) as { catalog: Catalog };
  catalog = snapshot.catalog;
  product = catalog.products.find(item => item.published && item.template_version === 2) || catalog.products[0];
  expect(product, 'Build the published-catalogue Pages output before running production browser checks.').toBeTruthy();
});

type Boundary = { calls: string[]; failures: string[]; catalog: Catalog; outage: boolean };
async function publicBoundary(page: Page, update?: (state: Boundary) => void) {
  const state: Boundary = { calls: [], failures: [], catalog: structuredClone(catalog), outage: false };
  update?.(state);
  page.on('pageerror', error => state.failures.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydration|hydrating|server rendered|Minified React error/i.test(message.text())) state.failures.push(message.text());
  });
  // No checkout, auth, writes, or notifications are allowed through this boundary.
  // Catalogue and review responses are local fixtures; catalogue image reads may
  // still reach the public image host used by the production build.
  await page.route('**/functions/v1/foreverlink-api**', async route => {
    const request = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const action = request.method() === 'GET' ? new URL(request.url()).searchParams.get('action') || '' : request.postDataJSON()?.action;
    state.calls.push(action);
    const send = (data: unknown, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(data) });
    if (action === 'catalog.list') return state.outage ? send({ error: { message: 'Fixture catalogue unavailable.' } }, 503) : send({ data: state.catalog });
    if (action === 'reviews.list') return send({ data: { reviews: [], total: 0, average: null } });
    if (action === 'reviews.featured') return send({ data: { reviews: [] } });
    state.failures.push(`Unexpected API action: ${action}`);
    return send({ error: { message: 'Only public read actions are permitted in the SEO browser suite.' } }, 400);
  });
  return state;
}

async function expectCanonical(page: Page, path: string) {
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${origin}${path}`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${origin}${path}`);
}

async function productSchema(page: Page) {
  const values = await page.locator('script[type="application/ld+json"]').allTextContents();
  return values.flatMap(value => {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : parsed['@graph'] || [parsed];
  }).find(value => value['@type'] === 'Product');
}

test('public Pages routes contain useful content and metadata with JavaScript disabled', async ({ browser, baseURL, viewport, isMobile, hasTouch }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport, isMobile, hasTouch, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    for (const path of ['/', '/gifts', '/custom', '/about', '/help', '/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html', ...catalog.products.map(item => `/gifts/${item.slug}`)]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      expect(new URL(page.url()).pathname, `${path}: public route must retain its URL`).toBe(path);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toBeVisible();
      await expectCanonical(page, path);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S.{30,}/);
      if (path === '/gifts') {
        const cards = page.locator('#store article[data-gift]');
        await expect(cards).toHaveCount(catalog.products.length);
        for (const item of catalog.products) {
          const link = cards.locator(`a[href="/gifts/${item.slug}"]`).first();
          await expect(link).toBeVisible();
          if (item.image_url || item.cover_image) await expect(link.locator('img')).toHaveAttribute('src', /\S/);
        }
      }
      if (path.startsWith('/gifts/')) {
        const item = catalog.products.find(candidate => path === `/gifts/${candidate.slug}`)!;
        await expect(page.locator('h1')).toHaveText(item.title);
        expect((await productSchema(page)).name).toBe(item.title);
        await expect(page.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', `/personalise/${item.slug}`);
        if (item.demo_url) {
          const published = demos[item.template_key as keyof typeof demos];
          const known = item.template_version === 2 && published && [published, published + 'v2/'].includes(item.demo_url);
          const expected = known ? (hasGiftEditor(item.template_key) ? `/gift-previews/${item.template_key}/` : published) : item.demo_url;
          await expect(page.getByRole('link', { name: /Open live preview/ })).toHaveAttribute('href', expected);
        }
      }
    }
  } finally { await context.close(); }
});

test('hydrated catalogue navigation reaches product and private personalisation without API writes', async ({ page }) => {
  const boundary = await publicBoundary(page);
  await page.goto('/gifts');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  await page.locator(`a[href="/gifts/${product.slug}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/gifts/${product.slug}/?$`));
  await expect(page.locator('h1')).toHaveText(product.title);
  await expect(page).toHaveTitle(new RegExp(product.title));
  await expectCanonical(page, `/gifts/${product.slug}`);
  await page.getByRole('link', { name: /Personalise this gift/i }).click();
  await expect(page).toHaveURL(new RegExp(`/personalise/${product.slug}/?$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.getByLabel('Their name', { exact: true })).toBeVisible();
  expect(boundary.failures).toEqual([]);
  expect(boundary.calls.every(action => ['catalog.list', 'reviews.list', 'reviews.featured'].includes(action))).toBe(true);
});

test('newly published catalogue slugs get current titles, canonical, schema and price during client navigation', async ({ page }) => {
  const fixture: BackendProduct = {
    ...product, id: 'seo-fixture-new-public-gift', slug: 'seo-fixture-new-gift', title: 'SEO Fixture Memory Gift',
    tagline: 'A small interactive collection of shared moments, with a message made personal.',
    head_description: 'A small interactive collection of shared moments, with a message made personal.',
    kind: 'paid', price_minor: 12345, currency: 'INR', published: true,
  };
  const unpublished = { ...fixture, id: 'seo-fixture-private-gift', slug: 'seo-fixture-private-gift', title: 'Private SEO Fixture Gift', published: false };
  const boundary = await publicBoundary(page, state => state.catalog.products.push(fixture, unpublished));
  await page.goto('/gifts');
  const link = page.locator(`a[href="/gifts/${fixture.slug}"]`).first();
  await expect(link).toBeVisible();
  await expect(page.locator(`a[href="/gifts/${unpublished.slug}"]`)).toHaveCount(0);
  await link.click();
  await expect(page.locator('h1')).toHaveText(fixture.title);
  await expect(page).toHaveTitle(`${fixture.title} Personalized Digital Gift | Forever Link`);
  await expectCanonical(page, `/gifts/${fixture.slug}`);
  await expect.poll(async () => (await productSchema(page))?.name).toBe(fixture.title);
  expect((await productSchema(page)).offers).toMatchObject({ price: '123.45', priceCurrency: 'INR', url: `${origin}/gifts/${fixture.slug}` });
  expect(boundary.failures).toEqual([]);
});

test('a product removed since the build becomes unavailable and noindex after catalogue refresh', async ({ page }) => {
  const boundary = await publicBoundary(page, state => { state.catalog.products = state.catalog.products.filter(item => item.id !== product.id); });
  await page.goto(`/gifts/${product.slug}`);
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  await expect(page.locator('h1')).toHaveText('Gift not found.');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  expect(boundary.failures).toEqual([]);
});

test('a temporary API outage retains readable prerendered product content and metadata', async ({ page }) => {
  const boundary = await publicBoundary(page, state => { state.outage = true; });
  const response = await page.goto(`/gifts/${product.slug}`);
  expect(response?.status()).toBe(200);
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  await expect(page.locator('h1')).toHaveText(product.title);
  await expect(page).toHaveTitle(new RegExp(product.title));
  await expectCanonical(page, `/gifts/${product.slug}`);
  expect((await productSchema(page)).name).toBe(product.title);
  await expect(page.getByRole('button', { name: /Personalise this gift/i })).toBeDisabled();
  expect(boundary.failures).toEqual([]);
});

test('private account/admin pages stay noindex and public query/slash variants keep a clean canonical', async ({ page }) => {
  const boundary = await publicBoundary(page);
  for (const path of ['/account', '/admin']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname, `${path}: private route must retain its URL`).toBe(path);
    expect(response?.headers()['x-robots-tag']).toMatch(/noindex/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  }
  for (const path of ['/gifts/?utm_source=seo-regression', `/gifts/${product.slug}/?utm_source=seo-regression`]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expectCanonical(page, path.split('?')[0].replace(/\/$/, ''));
  }
  for (const [path, heading] of [['/privacy-policy.html', 'Privacy Policy'], ['/terms-and-conditions.html', 'Terms & Conditions'], ['/refund-policy.html', 'Refund Policy']]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    await expectCanonical(page, path);
    await expect(page.locator('main h1')).toContainText(heading);
  }
  expect(boundary.failures).toEqual([]);
});

test('home, store and custom preserve responsive layouts after production hydration', async ({ page }, info) => {
  const boundary = await publicBoundary(page);
  for (const [path, name] of [['/', 'home'], ['/gifts', 'store'], ['/custom', 'custom']]) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expectCanonical(page, path);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBe(true);
    if (process.env.SEO_SCREENSHOTS === '1') {
      const directory = join(tmpdir(), 'foreverlink-seo-screenshots');
      await mkdir(directory, { recursive: true });
      await page.screenshot({ path: join(directory, `${info.project.name}-${name}.png`), animations: 'disabled' });
    }
  }
  expect(boundary.failures).toEqual([]);
});
