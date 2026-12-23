import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, test, type Page } from '@playwright/test';
import type { BackendProduct, Catalog } from '../app/lib/backend';
import demos from '../app/data/store-demos.json' with { type: 'json' };
import { valentineGifts, valentinePath } from '../app/data/valentine-gifts';
import { anniversaryGifts, anniversaryPath } from '../app/data/anniversary-gifts';
import { longDistanceGifts, longDistancePath } from '../app/data/long-distance-gifts';
import { birthdayPath } from '../app/data/occasion-collections';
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
    for (const path of ['/', '/gifts', birthdayPath, valentinePath, anniversaryPath, longDistancePath, '/custom', '/about', '/help', '/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html', ...catalog.products.map(item => `/gifts/${item.slug}`)]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      expect(new URL(page.url()).pathname, `${path}: public route must retain its URL`).toBe(path);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toBeVisible();
      if ((path === birthdayPath && !catalog.products.some(item => item.categories?.includes('birthday'))) ||
          (path === longDistancePath && !longDistanceGifts(catalog.products).length) ||
          (path === anniversaryPath && !anniversaryGifts(catalog.products).length) ||
          (path === valentinePath && !valentineGifts(catalog.products).length)) {
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
        continue;
      }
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

test('gift questions open by touch or keyboard and change with the gift', async ({ page, isMobile }) => {
  const boundary = await publicBoundary(page);
  const slugs = ['for-those-days', 'missing-you-oclock'];
  test.skip(!slugs.every(slug => catalog.products.some(item => item.slug === slug && item.template_key === slug && item.template_version === 2)),
    'Both letter gifts must be published.');
  await page.goto('/gifts/for-those-days');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  const faq = page.locator('section[aria-labelledby="gift-faq-title"]');
  await expect(faq.locator('summary')).toHaveCount(6);
  await expect(faq.locator('details[open] summary')).toContainText('Open When letter');
  const dates = faq.locator('details').filter({ hasText: 'five letters' });
  const toggle = dates.locator('summary');
  await expect(dates.locator('p')).toBeHidden();
  if (isMobile) await toggle.tap();
  else await toggle.press('Enter');
  await expect(dates.locator('p')).toBeVisible();
  await expect(dates.locator('p')).toContainText('midnight');
  if (isMobile) await toggle.tap();
  else await toggle.press('Space');
  await expect(dates.locator('p')).toBeHidden();
  await page.getByRole('navigation', { name: 'More gift ideas' }).locator('a[href="/gifts/missing-you-oclock"]').click();
  await expect(faq.locator('details[open] summary')).toContainText('just our names');
  await expect(faq).not.toContainText('Open When letter');
  expect(boundary.failures).toEqual([]);
});

test('a shopper can follow a related gift, return and choose the other suggestion', async ({ page, isMobile }) => {
  const boundary = await publicBoundary(page);
  const [book, picnic, wishes] = ['birthday-book', 'birthday-picnic', 'make-some-wishes']
    .map(slug => catalog.products.find(item => item.slug === slug && item.template_version === 2 && item.template_key === slug));
  test.skip(!book || !picnic || !wishes, 'These birthday gifts must be published together.');
  await page.goto('/gifts/birthday-book');
  const ideas = page.getByRole('navigation', { name: 'More gift ideas' });
  const links = ideas.getByRole('link');
  await expect(links).toHaveCount(2);
  await expect(links.first()).toContainText('No photos handy?');
  await expect(links.last()).toContainText('3–5 photos');
  for (const [index, target] of [picnic!, wishes!].entries()) {
    const link = links.nth(index);
    await expect(link).toContainText(target.title);
    if (isMobile) await link.tap();
    else {
      await link.focus();
      await link.press('Enter');
    }
    await expectCanonical(page, '/gifts/' + target.slug);
    await expect(page.locator('main h1')).toHaveText(target.title);
    await expect(page.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', '/personalise/' + target.slug);
    await page.goBack();
    await expectCanonical(page, '/gifts/birthday-book');
  }
  expect(boundary.failures).toEqual([]);
});

test('related gift links follow the refreshed catalogue and disappear when no match remains', async ({ page }) => {
  const boundary = await publicBoundary(page, state => {
    state.catalog.products = ['birthday-book', 'birthday-picnic', 'make-some-wishes'].map(slug => ({
      ...product, id: slug, slug, template_key: slug, template_version: 2, title: 'Updated ' + slug, published: slug !== 'make-some-wishes',
    }));
  });
  await page.goto('/gifts');
  await page.locator('#store a[href="/gifts/birthday-book"]').first().click();
  const ideas = page.getByRole('navigation', { name: 'More gift ideas' });
  await expect(ideas.getByRole('link')).toHaveCount(1);
  await expect(ideas.getByRole('link')).toContainText('Updated birthday-picnic');
  boundary.catalog.products = boundary.catalog.products.slice(0, 1);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link').click();
  await page.locator('#store a[href="/gifts/birthday-book"]').first().click();
  await expect(page.locator('main h1')).toHaveText('Updated birthday-book');
  await expect(ideas).toHaveCount(0);
  expect(boundary.failures).toEqual([]);
});

test('Store guides open collections and Back restores the current search and filter', async ({ page, isMobile }) => {
  const boundary = await publicBoundary(page);
  await page.goto('/gifts');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  const store = page.locator('#store');
  const guides = store.getByRole('navigation', { name: 'Gift guides by occasion' });
  const category = store.getByRole('button', { name: 'Birthday', exact: true });
  const search = store.getByRole('searchbox');
  await category.click();
  await search.fill('birthday');
  const count = await store.locator('article[data-gift]').count();
  const targets = [
    { path: birthdayPath, title: 'Birthday gifts', gifts: catalog.products.filter(item => item.categories?.includes('birthday')) },
    { path: valentinePath, title: 'Valentine’s Day gifts', gifts: valentineGifts(catalog.products).map(choice => choice.product) },
    { path: anniversaryPath, title: 'Anniversary gifts', gifts: anniversaryGifts(catalog.products).map(choice => choice.product) },
    { path: longDistancePath, title: 'Long-distance gifts', gifts: longDistanceGifts(catalog.products).map(choice => choice.product) },
  ];
  for (const { path, title, gifts } of targets) {
    const link = guides.getByRole('link', { name: title, exact: true });
    if (!gifts.length) {
      await expect(link).toHaveCount(0);
      continue;
    }
    await expect(link).toHaveAttribute('href', path);
    if (isMobile) await link.tap();
    else await link.press('Enter');
    await expectCanonical(page, path);
    await expect(page.locator('main article')).toHaveCount(gifts.length);
    await page.goBack();
    await expectCanonical(page, '/gifts');
    await expect(category).toHaveAttribute('aria-pressed', 'true');
    await expect(search).toHaveValue('birthday');
    await expect(store.locator('article[data-gift]')).toHaveCount(count);
  }
  expect(boundary.failures).toEqual([]);
});

test('gift comparisons follow the current catalogue when a gift changes category or disappears', async ({ page, isMobile }) => {
  const album = { ...product, id: 'album', slug: 'all-our-sundays', template_key: 'all-our-sundays', template_version: 2,
    categories: ['anniversary'], title: 'Album', demo_url: undefined };
  const second = { ...album, id: 'year', slug: 'a-year-together', template_key: 'a-year-together', title: 'Year' };
  const boundary = await publicBoundary(page, state => { state.catalog.products = [album, second]; });
  await page.goto('/gifts');
  const guides = page.getByRole('navigation', { name: 'Gift guides by occasion' });
  await expect(guides.getByRole('link')).toHaveCount(1);
  await page.locator('#store a[href="/gifts/all-our-sundays"]').first().click();
  const compare = page.locator('main').getByRole('link', { name: 'Compare anniversary gifts' });
  await expect(compare).toHaveAttribute('href', anniversaryPath);
  if (isMobile) await compare.tap();
  else await compare.press('Enter');
  await expectCanonical(page, anniversaryPath);
  await expect(page.locator('main article')).toHaveCount(2);
  boundary.catalog.products = [{ ...album, categories: ['love'] }, { ...second, published: false }];
  await page.goBack();
  await expectCanonical(page, '/gifts/all-our-sundays');
  await expect(page.locator('main a[href^="/occasions/"]')).toHaveCount(0);
  await page.goBack();
  await expectCanonical(page, '/gifts');
  await expect(guides).toHaveCount(0);
  expect(boundary.failures).toEqual([]);
});

const collections = [
  {
    name: 'Valentine’s Day', path: valentinePath, select: valentineGifts, target: 'melody-secret',
    shortcuts: ['melody-secret'], free: 'warm-of-kiss',
    question: 'Can I make it early and send it on 14 February?', answer: '24-hour link',
  },
  {
    name: 'Anniversary', path: anniversaryPath, select: anniversaryGifts, target: 'all-our-sundays',
    shortcuts: ['all-our-sundays', 'miles-apart'], free: 'promises-i-made',
    question: 'Can I make the gift before our anniversary?', answer: 'when Forever Link releases the gift',
  },
  {
    name: 'Long-distance', path: longDistancePath, select: longDistanceGifts, target: 'missing-you-oclock',
    shortcuts: ['missing-you-oclock', 'for-those-days'], free: 'hold-me-close',
    question: 'Do we both need to be online at the same time?', answer: 'when Forever Link releases the gift',
  },
];

for (const collection of collections) test(`${collection.name} shoppers can compare gifts, preview each sample and return from gift details`, async ({ page, isMobile }) => {
  const boundary = await publicBoundary(page);
  const choices = collection.select(catalog.products);
  test.skip(!choices.length, 'The collection has no published gifts.');
  await page.goto('/gifts');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  if (collection.path === anniversaryPath) {
    const store = page.locator('#store');
    await store.getByRole('button', { name: 'Anniversary', exact: true }).click();
    await expect(store.locator('article[data-gift]')).toHaveCount(catalog.products.filter(item => item.categories?.includes('anniversary')).length);
  }
  await page.getByRole('contentinfo').getByRole('link', { name: collection.name + ' Gifts' }).click();
  await expectCanonical(page, collection.path);
  const cards = page.getByRole('region', { name: 'Compare ' + collection.name + ' gifts' }).getByRole('article');
  await expect(cards).toHaveCount(choices.length);
  await expect(page.locator('main iframe')).toHaveCount(0);
  for (const [index, { product: gift, photos }] of choices.entries()) {
    const card = cards.nth(index);
    await expect(card).toContainText(photos);
    const jump = page.locator(`main a[href="#gift-${gift.slug}"]`);
    if (isMobile && (collection.shortcuts.includes(gift.slug) || (gift.slug === collection.free && gift.kind === 'free' && gift.price_minor === 0)) &&
        !(await card.innerText()).includes('Temporarily unavailable')) {
      await jump.tap();
      await expect(card.getByRole('heading')).toBeInViewport();
      expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(60);
    }
    if (!gift.demo_url) continue;
    const preview = card.getByRole('link', { name: 'Preview ' + gift.title, exact: true });
    if (isMobile) await preview.tap();
    else await preview.press('Enter');
    const dialog = page.getByRole('dialog', { name: gift.title + ' preview' });
    await expect(dialog.locator('iframe')).toHaveAttribute('tabindex', '0');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(preview).toBeInViewport();
    if (!isMobile) await expect(preview).toBeFocused();
  }
  const question = page.getByText(collection.question, { exact: true });
  if (isMobile) await question.tap();
  else await question.press('Space');
  await expect(page.locator('main details[open] p')).toContainText(collection.answer);
  const gift = choices.find(choice => choice.slug === collection.target)?.product || choices[0].product;
  await page.getByRole('link', { name: 'View gift details for ' + gift.title }).click();
  await expectCanonical(page, '/gifts/' + gift.slug);
  await expect(page.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', '/personalise/' + gift.slug);
  await page.goBack();
  await expectCanonical(page, collection.path);
  expect(boundary.failures).toEqual([]);
});

test('Miles Apart links to both guides and long-distance advice follows current availability', async ({ page, isMobile }) => {
  const apart = { ...product, id: 'apart', slug: 'miles-apart', template_key: 'miles-apart', template_version: 2,
    categories: ['love', 'anniversary'], title: 'Miles Apart', kind: 'paid' as const, price_minor: 6900, currency: 'INR' };
  const hug = { ...apart, id: 'hug', slug: 'hold-me-close', template_key: 'hold-me-close', categories: ['care'], title: 'New paid hug' };
  const album = { ...apart, id: 'album', slug: 'all-our-sundays', template_key: 'all-our-sundays', title: 'Our album' };
  const boundary = await publicBoundary(page, state => { state.catalog.products = [hug, apart, album]; });
  await page.goto('/gifts');
  const guides = page.getByRole('navigation', { name: 'Gift guides by occasion' });
  await expect(guides.getByRole('link')).toHaveCount(2);
  await page.locator('#store a[href="/gifts/miles-apart"]').first().click();
  await expectCanonical(page, '/gifts/miles-apart');
  const links = page.locator('main a[href^="/occasions/"]');
  for (const [index, path] of [anniversaryPath, longDistancePath].entries()) {
    await expect(links).toHaveCount(2);
    const link = links.nth(index);
    await expect(link).toHaveAttribute('href', path);
    if (isMobile) await link.tap();
    else await link.press('Enter');
    await expectCanonical(page, path);
    await expect(page.locator('main article')).toHaveCount(2);
    if (path === anniversaryPath) {
      await page.goBack();
      await expectCanonical(page, '/gifts/miles-apart');
      await expect(link).toBeInViewport();
    }
  }
  await expect(page.locator('#gift-hold-me-close')).toContainText('₹69');
  await expect(page.locator('#gift-hold-me-close')).not.toContainText('24 hours');
  await expect(page.locator('main nav')).toHaveCount(0);
  await expect(page.locator('main details')).toHaveCount(2);
  await page.getByText('Can we plan our next visit without photos together?', { exact: true }).click();
  const answer = page.locator('main details[open] p');
  await expect(answer).toContainText('numbers stay fixed');
  await expect(answer.getByRole('link')).toHaveAttribute('href', '/gifts/miles-apart');
  boundary.catalog.products = [album];
  await page.reload();
  await expect(page.getByText(/no long-distance gifts available/i)).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('main article, main details, main nav, script[type="application/ld+json"]')).toHaveCount(0);
  expect(boundary.failures).toEqual([]);
});

test('Anniversary refresh updates the album, removes stale advice and handles an empty selection', async ({ page }) => {
  const album = { ...product, id: 'album', slug: 'all-our-sundays', template_key: 'all-our-sundays', template_version: 2,
    categories: ['anniversary'], title: 'Our updated album', kind: 'paid' as const, price_minor: 12900, currency: 'INR', demo_url: undefined };
  const boundary = await publicBoundary(page, state => {
    state.outage = true;
    state.catalog.products = [album,
      { ...album, id: 'reassigned', slug: 'miles-apart', template_key: 'miles-apart', categories: ['love'] },
      { ...album, id: 'draft', slug: 'a-year-together', template_key: 'a-year-together', published: false },
      { ...album, id: 'cards', slug: 'promises-i-made', template_key: 'promises-i-made', title: 'Paid promises' },
    ];
  });
  await page.goto(anniversaryPath + '?ref=seo');
  const retry = page.getByRole('link', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await expect(page.locator('main article')).toHaveCount(anniversaryGifts(catalog.products).length);
  boundary.outage = false;
  await retry.click();
  await expect(page.locator('main article')).toHaveCount(2);
  await expectCanonical(page, anniversaryPath);
  await expect(page.locator('main article').first()).toContainText('₹129');
  await expect(page.locator('main a[href="#gift-promises-i-made"]')).toHaveCount(0);
  await expect(page.locator('main article').last()).not.toContainText('24 hours');
  await expect(page.locator('main details')).toHaveCount(2);
  await page.getByText('Can I invite them on a date with just one photo?', { exact: true }).click();
  const answer = page.locator('main details[open] p');
  await expect(answer).toContainText('skip the captions');
  await expect(answer.getByRole('link', { name: album.title })).toHaveAttribute('href', '/gifts/all-our-sundays');
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
  const list = schema.map(value => JSON.parse(value)).find(value => value['@type'] === 'ItemList');
  expect(list.itemListElement.map((item: { name: string }) => item.name)).toEqual([album.title, 'Paid promises']);
  boundary.catalog.products = [{ ...album, categories: ['love'] }];
  await page.reload();
  await expect(page.getByText(/no anniversary gifts available/i)).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('main article, main details, main nav, script[type="application/ld+json"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Browse all gifts' }).click();
  await expectCanonical(page, '/gifts');
  expect(boundary.failures).toEqual([]);
});

test('Valentine collection recovers from outages and removes unavailable shortcuts and stale listings', async ({ page }) => {
  const boundary = await publicBoundary(page, state => { state.outage = true; });
  await page.goto(valentinePath);
  const retry = page.getByRole('link', { name: 'Try again' });
  await expect(retry).toBeVisible();
  const cards = page.locator('main article');
  await expect(cards).toHaveCount(valentineGifts(catalog.products).length);
  const gift = { ...product, id: 'rose', slug: 'the-rose-i-kept', template_key: 'the-rose-i-kept', template_version: 2,
    kind: 'paid' as const, title: 'Updated Rose', price_minor: 15900, currency: 'INR', demo_url: undefined };
  boundary.catalog.products = [gift, { ...gift, id: 'kiss', slug: 'warm-of-kiss', template_key: 'warm-of-kiss',
    kind: 'free', title: 'Updated Kiss', price_minor: 0 }, { ...gift, id: 'draft', slug: 'melody-secret', template_key: 'melody-secret', published: false }];
  boundary.catalog.capabilities.free_claims_enabled = false;
  boundary.outage = false;
  await retry.click();
  await expect(cards.first()).toContainText('Updated Rose');
  await expect(retry).toHaveCount(0);
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('₹159');
  await expect(cards.last()).toContainText('Temporarily unavailable');
  await expect(page.locator('main a[href^="#gift-"]')).toHaveCount(0);
  await expect(page.locator('main details summary')).toHaveCount(2);
  await expect(cards.getByRole('link', { name: /Preview/ })).toHaveCount(0);
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
  const list = schema.map(value => JSON.parse(value)).find(value => value['@type'] === 'ItemList');
  expect(list.itemListElement.map((item: { name: string }) => item.name)).toEqual(['Updated Rose', 'Updated Kiss']);
  boundary.catalog.products = [];
  await page.reload();
  await expect(page.getByText('There are no Valentine’s Day gifts available right now.')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Browse all gifts' }).click();
  await expectCanonical(page, '/gifts');
  expect(boundary.failures).toEqual([]);
});

test('birthday shoppers can try a sample, go back and choose a gift', async ({ page }) => {
  const boundary = await publicBoundary(page);
  const items = catalog.products.filter(item => item.categories?.includes('birthday'));
  test.skip(!items.length, 'The birthday collection has no published gifts.');
  await page.goto('/gifts');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  const filter = page.locator('#store').getByRole('button', { name: 'Birthday', exact: true });
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#store article[data-gift]')).toHaveCount(items.length);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Birthday Gifts' }).click();
  await expectCanonical(page, '/occasions/birthday');
  const cards = page.getByRole('region', { name: 'Compare birthday gifts' }).getByRole('article');
  await expect(cards).toHaveCount(items.length);
  await expect(page.locator('main iframe')).toHaveCount(0);
  const picnic = items.find(item => item.template_key === 'birthday-picnic');
  if (picnic?.demo_url) {
    const preview = page.getByRole('link', { name: 'Preview ' + picnic.title, exact: true });
    await preview.focus();
    await preview.press('Enter');
    const dialog = page.getByRole('dialog', { name: picnic.title + ' preview' });
    await expect(dialog.locator('iframe')).toHaveAttribute('tabindex', '0');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(preview).toBeFocused();
    await page.getByRole('link', { name: 'View gift details for ' + picnic.title }).click();
    await expectCanonical(page, '/gifts/' + picnic.slug);
    await page.getByRole('link', { name: 'Open live preview' }).click();
    await expect(dialog.locator('iframe')).toHaveAttribute('tabindex', '0');
    await dialog.getByRole('button', { name: 'Close preview' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', '/personalise/' + picnic.slug);
    await page.goBack();
    await expectCanonical(page, '/occasions/birthday');
  }
  await page.getByText('How long does the link work?', { exact: true }).click();
  await expect(page.locator('main details[open] p')).toBeVisible();
  await page.getByRole('link', { name: 'Browse all gifts' }).click();
  await expectCanonical(page, '/gifts');
  expect(boundary.failures).toEqual([]);
});

test('a failed birthday preview offers a direct link and can be retried in place', async ({ page }) => {
  const airmail = catalog.products.find(item => item.template_key === 'birthday-airmail' && item.categories?.includes('birthday'));
  test.skip(!airmail?.demo_url, 'Birthday Airmail needs a published demo.');
  const boundary = await publicBoundary(page);
  await page.route('**/gift-previews/birthday-airmail/gift-loader.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: "export function loadRecipientGift() { parent.postMessage('store-demo:error', location.origin); }",
  }), { times: 1 });
  await page.goto('/occasions/birthday');
  await expect.poll(() => boundary.calls.includes('catalog.list')).toBe(true);
  const preview = page.getByRole('link', { name: 'Preview ' + airmail!.title, exact: true });
  await preview.click();
  const dialog = page.getByRole('dialog', { name: airmail!.title + ' preview' });
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Open the demo directly' })).toHaveAttribute('href', '/gift-previews/birthday-airmail/');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(dialog.locator('iframe')).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
  await expect(preview).toBeInViewport();
  expect(boundary.failures).toEqual([]);
});

test('birthday collection refreshes availability, price and search metadata together', async ({ page }) => {
  const fixture = { ...product, id: 'birthday-fixture', slug: 'birthday-fixture', title: 'Birthday Fixture',
    template_key: 'fixture', categories: ['birthday'], price_minor: 15900, currency: 'INR', demo_url: undefined };
  const boundary = await publicBoundary(page, state => {
    state.catalog.products = [fixture, { ...fixture, id: 'draft', slug: 'draft', published: false }, { ...product, categories: ['love'] }];
  });
  await page.goto('/occasions/birthday?ref=seo');
  const card = page.locator('main article');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('₹159');
  await expect(card.getByRole('link', { name: /Preview/ })).toHaveCount(0);
  await expectCanonical(page, '/occasions/birthday');
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
  const list = schema.map(value => JSON.parse(value)).find(value => value['@type'] === 'ItemList');
  expect(list.itemListElement.map((item: { url: string }) => item.url)).toEqual([origin + '/gifts/birthday-fixture']);
  boundary.catalog.products = [];
  await page.reload();
  await expect(page.getByText('There are no birthday gifts available right now.')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByRole('link', { name: 'Browse all gifts' })).toBeVisible();
  expect(boundary.failures).toEqual([]);
});

test('a catalogue reorder keeps the opening grid stable while prices refresh', async ({ page }) => {
  const ids = catalog.products.map(item => item.id);
  test.skip(ids.length < 2, 'Reordering requires at least two published gifts.');
  const boundary = await publicBoundary(page, state => {
    // The admin moved the last gift to first after Pages rendered the store.
    const products = state.catalog.products;
    products.unshift(products.pop()!);
    products[1].price_minor = 98700;
    products[1].currency = 'INR';
  });
  await page.goto('/gifts');
  const cards = page.locator('#store article[data-gift]');
  const order = () => cards.evaluateAll(items => items.map(item => item.getAttribute('data-gift')));
  // A changed price proves the live response has been applied.
  await expect(cards.filter({ hasText: '₹987' })).toHaveCount(1);
  expect(await order()).toEqual(ids);

  // An explicit change of results can adopt the latest published positions.
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await search.fill(catalog.products[0].title);
  await page.getByRole('button', { name: 'Clear search' }).click();
  expect(await order()).toEqual(boundary.catalog.products.map(item => item.id));
  expect(boundary.failures).toEqual([]);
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
  // The first published gift can use either editor after a Store reorder.
  if (hasGiftEditor(product.template_key)) {
    const editor = page.frameLocator(`iframe[src="/gift-editors/${product.template_key}/"]`);
    await expect(editor.locator('main:not([inert])')).toBeVisible();
  } else {
    await expect(page.getByLabel('Their name', { exact: true })).toBeVisible();
  }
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
  const boundary = await publicBoundary(page, state => {
    state.catalog.products.unshift(fixture, unpublished);
  });
  await page.goto('/gifts');
  const link = page.locator(`a[href="/gifts/${fixture.slug}"]`).first();
  await expect(link).toBeVisible();
  await expect(page.locator('#store article[data-gift]').last()).toHaveAttribute('data-gift', fixture.id);
  await expect(page.locator(`a[href="/gifts/${unpublished.slug}"]`)).toHaveCount(0);
  await link.click();
  await expect(page.locator('h1')).toHaveText(fixture.title);
  const questions = page.locator('section[aria-labelledby="gift-faq-title"] details');
  await expect(questions).toHaveCount(3);
  await expect(questions.first().locator('p')).toBeVisible();
  await expect(page).toHaveTitle(`${fixture.title} Personalized Digital Gift | Forever Link`);
  await expectCanonical(page, `/gifts/${fixture.slug}`);
  await expect.poll(async () => (await productSchema(page))?.name).toBe(fixture.title);
  expect((await productSchema(page)).offers).toMatchObject({ price: '123.45', priceCurrency: 'INR', url: `${origin}/gifts/${fixture.slug}` });
  expect(boundary.failures).toEqual([]);
});

test('product markup follows updated price, hosting and checkout availability', async ({ page }) => {
  const boundary = await publicBoundary(page, state => {
    Object.assign(state.catalog.capabilities, {
      payments_enabled: false, artifacts_enabled: true, delivery_channels: { email: true, whatsapp: true },
    });
    Object.assign(state.catalog.products[0], { kind: 'paid', price_minor: 14500, currency: 'INR', hosting_months: 2 });
  });
  const item = boundary.catalog.products[0];
  const path = '/gifts/' + item.slug;
  await page.goto(path);
  await expect(page.locator('main')).toContainText('₹145');
  await expect(page.locator('main')).toContainText('2 months of hosting included');
  const paid = await productSchema(page);
  expect(paid.sku).toBe(item.id);
  expect(paid.additionalProperty.value).toBe('2 months');
  expect(paid.offers.price).toBe('145.00');
  expect(paid.offers.availability).toBeUndefined();

  Object.assign(item, { kind: 'free', price_minor: 0 });
  boundary.catalog.capabilities.free_claims_enabled = true;
  await page.reload();
  await expect(page.locator('main')).toContainText('24 hours of hosting included');
  const free = await productSchema(page);
  expect(free.additionalProperty.value).toBe('24 hours');
  expect(free.offers).toMatchObject({ price: '0.00', availability: 'https://schema.org/OnlineOnly' });
  expect(boundary.failures).toEqual([]);
});

test('a product removed since the build becomes unavailable and noindex after catalogue refresh', async ({ page }) => {
  const boundary = await publicBoundary(page, state => { state.catalog.products = state.catalog.products.filter(item => item.id !== product.id); });
  await page.goto('/gifts');
  await expect(page.locator('#store article[data-gift]')).toHaveCount(boundary.catalog.products.length);
  await expect(page.locator(`#store a[href="/gifts/${product.slug}"]`)).toHaveCount(0);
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
  expect((await productSchema(page)).offers?.availability).toBeUndefined();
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
