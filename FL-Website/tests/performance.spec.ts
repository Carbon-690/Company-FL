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
  await expect(page.locator('[data-spatial-spacer]')).toBeHidden();
  await expect(page.locator('[data-story-scene]').last()).toHaveCSS('position', 'relative');
  await page.getByRole('link', { name: 'Go to chapter 5: Connection' }).click();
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
  expect(await page.locator('picture img').first().evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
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
    await expect(page.locator('[data-story-scene]')).toHaveCount(5);
    await expect(page.locator('[data-story-scene]').first()).toHaveCSS('position', 'relative');
    expect(await page.locator('[data-story-scene] noscript img').first().evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('heading', { name: 'Share the QR or link to your loved one.', exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('mobile story loads nearby artwork and fetches a distant chapter when linked', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch layout');
  const chapterRequests: string[] = [];
  page.on('request', request => { if (/\/assets\/story\/scene-/.test(request.url())) chapterRequests.push(request.url()); });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const loadChapter = async (chapter: string) => {
    await page.locator(`#chapter-${chapter}`).scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator(`#chapter-${chapter} [data-scene-art] > img`).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  };
  await loadChapter('feeling');
  expect(chapterRequests.some(url => url.includes('scene-05'))).toBe(false);
  await loadChapter('connection');
  expect(chapterRequests.some(url => url.includes('scene-05'))).toBe(true);
});
