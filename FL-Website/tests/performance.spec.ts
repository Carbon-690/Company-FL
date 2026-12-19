import { expect, test } from '@playwright/test';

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
