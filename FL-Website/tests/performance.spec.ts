import { expect, test } from '@playwright/test';
import { gifts } from '../app/data/gifts';
import { mockStoreCatalogue } from './helpers/store-catalogue';

test('store portraits share one image at the required display resolution', async ({ page, isMobile }) => {
  await mockStoreCatalogue(page);
  const requests: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/assets/story/gift-steps')) requests.push(pathname);
  });
  await page.goto('/gifts');
  const portraits = page.locator('#store [data-portrait] img');
  const original = '/assets/story/gift-steps.webp';
  const mobile = '/assets/story/gift-steps-store-627.webp';
  const expected = isMobile ? mobile : original;
  const sources = () => portraits.evaluateAll(images => images.map(node => {
    const image = node as HTMLImageElement;
    return image.naturalWidth ? new URL(image.currentSrc).pathname : '';
  }));
  await expect.poll(sources).toEqual([expected, expected]);
  expect(requests).toEqual([expected]);

  if (isMobile) {
    // A wider 3x display needs more than 627 pixels for the double-width sheet.
    await page.setViewportSize({ width: 430, height: 932 });
    await expect.poll(sources).toEqual([original, original]);
  }
});

test('mobile store prioritises four gifts and fetches later artwork as it approaches', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Two-column phone layout');
  const items = Array.from({ length: 18 }, (_, index) => ({
    ...gifts[0], id: `gift-${index}`, slug: `gift-${index}`, title: `Gift ${index}`,
    image: `/assets/store/tickets/melody-secret.webp?slot=${index}`,
  }));
  await mockStoreCatalogue(page, { items });
  const requests = new Set<string>();
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.searchParams.has('slot')) requests.add(url.pathname + url.search);
  });
  await page.goto('/gifts');
  const cards = page.locator('#store article[data-gift]');
  await expect(cards).toHaveCount(items.length);
  await expect(cards.locator('img[loading="eager"][fetchpriority="high"]')).toHaveCount(4);
  await expect(cards.nth(5).locator('img')).toHaveAttribute('loading', 'lazy');
  await expect.poll(() => requests.size).toBeGreaterThanOrEqual(6);
  expect([...requests].sort()).toEqual(items.slice(0, 6).map(gift => gift.image));

  const last = cards.last();
  await expect(last.locator('a').first()).toHaveAttribute('href', '/gifts/gift-17');
  await expect(last.locator('img')).toHaveCount(0);
  await last.scrollIntoViewIfNeeded();
  await expect.poll(() => last.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(686);
  expect(requests.has(items[17].image)).toBeTruthy();

  // A previously distant result must load immediately when a search moves it to the top.
  await page.getByRole('searchbox', { name: 'Search gifts' }).fill('gift 11');
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('img')).toHaveAttribute('src', items[11].image);
  await expect(cards.locator('img')).toHaveAttribute('fetchpriority', 'high');
});

test('touch homepage uses native chapters and skips the desktop transitions', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch layout');
  const motionRequests: string[] = [];
  page.on('request', request => {
    if (/\/[^/]*(?:gsap|ScrollTrigger)[^/]*\.js(?:\?|$)/i.test(request.url())) motionRequests.push(request.url());
  });
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-cinematic-ready', 'true');
  await expect(experience).toHaveAttribute('data-motion', 'static');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await expect(page.locator('#reviews + #store')).toHaveCSS('position', 'relative');
  await expect(page.locator('[data-story-scene]').last()).toHaveCSS('position', 'relative');
  await page.goto('/#chapter-connection');
  await expect(page).toHaveURL(/#chapter-connection$/);
  await expect(page.locator('#chapter-connection h2')).toBeInViewport();
  expect(motionRequests).toEqual([]);
});

test('startup keeps the cinematic layout stable and fonts local', async ({ page }) => {
  const remoteFonts: string[] = [];
  page.on('request', request => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) remoteFonts.push(request.url());
  });
  await page.addInitScript(() => {
    (window as typeof window & { startupShift: number }).startupShift = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
        if (!entry.hadRecentInput) (window as typeof window & { startupShift: number }).startupShift += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as typeof window & { startupShift: number }).startupShift)).toBeLessThan(.1);
  expect(remoteFonts).toEqual([]);
  expect(await page.locator('[data-hero-art] img').first().evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('completed cinematic scenes stay idle during later scrolling and restore on reverse', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The pinned story is a desktop enhancement.');
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await page.evaluate(() => {
    document.documentElement.style.scrollSnapType = 'none';
    const reviews = document.querySelector('[data-reviews]')!;
    window.scrollTo({ top: reviews.getBoundingClientRect().top + scrollY + innerHeight, behavior: 'instant' });
  });
  await page.waitForTimeout(400);
  const changes = await page.evaluate(async () => {
    const changes: string[] = [];
    const observer = new MutationObserver(records => changes.push(...records.map(record => (record.target as Element).tagName + ':' + record.attributeName)));
    const hero = document.querySelector('[data-hero-layer]')!;
    observer.observe(hero, { attributes: true, subtree: true });
    for (const scene of document.querySelectorAll('[data-story-scene]')) observer.observe(scene, { attributes: true, subtree: true });
    const start = scrollY;
    for (let i = 1; i <= 12; i++) {
      window.scrollTo({ top: start + i * 4, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    }
    await new Promise(requestAnimationFrame);
    observer.disconnect();
    return changes;
  });
  expect(changes).toEqual([]);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('[data-hero-layer]')).toHaveCSS('opacity', '1');
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
});

test('static story remains readable without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto('/');
    await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
    await expect(page.locator('[data-story-scene]')).toHaveCount(4);
    await expect(page.locator('[data-story-scene]').first()).toHaveCSS('position', 'relative');
    expect(await page.locator('[data-story-scene] img').first().evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('heading', { name: 'He shares it. She smiles.', exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('mobile shares two illustration sheets across all four scenes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch layout');
  const chapterRequests: string[] = [];
  page.on('request', request => {
    if (/\/assets\/story\/.*\.webp/.test(request.url())) chapterRequests.push(new URL(request.url()).pathname);
  });
  await page.goto('/#discover');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  for (const button of await page.locator('[data-story-actions] button[aria-pressed]').all()) {
    await button.click();
    await expect.poll(() => page.locator('[data-story-scene][data-active="true"] img').evaluateAll(images =>
      images.every(image => (image as HTMLImageElement).naturalWidth > 0),
    )).toBe(true);
  }
  expect(chapterRequests.sort()).toEqual(['/assets/story/couple-story.webp', '/assets/story/gift-steps.webp']);
});
