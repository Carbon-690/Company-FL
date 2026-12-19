import { expect, test } from '@playwright/test';
import { openReviews } from './helpers/featured-reviews';

test('the ribbon ties and unties with the scroll while the store stays in normal flow', async ({ page }) => {
  const reviews = await openReviews(page);
  await expect(reviews.getByRole('article').first()).toBeInViewport();
  await page.evaluate(() => document.fonts.ready);
  const store = page.locator('#store');
  const ribbon = store.locator('[data-gift-ribbon]');
  const stroke = ribbon.locator('> path').first();
  const offset = () => stroke.evaluate(el => parseFloat(getComputedStyle(el).strokeDashoffset));
  const sender = store.locator('[data-portrait="sender"]');
  const heading = store.getByRole('heading', { name: 'Gifts for every feeling.' });
  const start = await reviews.evaluate(el => el.getBoundingClientRect().bottom + scrollY);
  const height = page.viewportSize()!.height;

  async function move(progress: number) {
    const top = height * (1 - progress);
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), start - top);
    await expect.poll(() => store.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(top, 0);
  }

  await move(.28);
  await expect(ribbon).toHaveAttribute('aria-hidden', 'true');
  await expect(ribbon).toHaveCSS('opacity', '1');
  await expect.poll(offset).toBeGreaterThan(.3);
  const drawing = await offset();
  expect(drawing).toBeLessThan(1);
  const left = (await sender.boundingBox())!.x;

  await move(.62);
  await expect.poll(offset).toBe(0);
  await expect.poll(async () => (await sender.boundingBox())!.x).toBeGreaterThan(left + 3);
  await expect(heading).toBeInViewport();
  await expect(store).toHaveCSS('transform', 'none');
  await expect(store).toHaveCSS('filter', 'none');
  await expect(store).toHaveCSS('opacity', '1');
  await expect(store.getByRole('searchbox')).toBeInViewport();

  await move(.28);
  await expect.poll(offset).toBeCloseTo(drawing, 2);
  await expect.poll(async () => (await sender.boundingBox())!.x).toBeCloseTo(left, 0);
  await move(1);
  await expect(ribbon).toHaveCSS('opacity', '0');
  await expect(sender).toHaveCSS('translate', 'none');
  await store.getByRole('searchbox').fill('melody');
  await expect(store.locator('article')).toHaveCount(1);
});

test('without view timelines the same ribbon follows scroll and resize', async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (condition: string, value?: string) => {
      if (condition.includes('animation-timeline')) return false;
      return value === undefined ? supports(condition) : supports(condition, value);
    };
  });
  await openReviews(page);
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const store = page.locator('#store');
  const stroke = store.locator('[data-gift-ribbon] > path').first();
  const offset = () => stroke.evaluate(el => parseFloat(getComputedStyle(el).strokeDashoffset));
  const move = (progress: number) => store.evaluate((el, fraction) => window.scrollBy({
    top: el.getBoundingClientRect().top - innerHeight * (1 - fraction), behavior: 'instant',
  }), progress);
  await move(.3);
  await expect(stroke).toHaveCSS('animation-play-state', 'paused');
  await expect.poll(offset).toBeCloseTo(.5, 1);
  await move(.6);
  await expect.poll(offset).toBe(0);
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width, height: height + 80 });
  // Let the resize handler remeasure the chapters above the store before scrolling.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await move(.3);
  await expect.poll(offset).toBeCloseTo(.5, 1);
});

test('switching to reduced motion mid-scroll gives a static store entrance', async ({ page }) => {
  await openReviews(page);
  const store = page.locator('#store');
  const ribbon = store.locator('[data-gift-ribbon]');
  const halfway = () => store.evaluate(el => window.scrollBy({
    top: el.getBoundingClientRect().top - innerHeight / 2, behavior: 'instant',
  }));
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await halfway();
  await expect(ribbon).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await halfway();
  await expect(ribbon).toHaveCSS('opacity', '0');
  await expect(store.locator('[data-portrait="sender"]')).toHaveCSS('translate', 'none');
  await expect(store.locator('#store-heading em svg')).toHaveCSS('clip-path', 'none');
  await expect(store.getByRole('searchbox')).toBeInViewport();
});

test('a direct store link lands on clear content and survives returning from a gift', async ({ page, isMobile }) => {
  await page.goto('/#store');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await expect(page.locator('#store-heading')).toBeInViewport();
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const storeTop = () => page.locator('#store').evaluate(store => store.getBoundingClientRect().top);
  const savedStoreTop = await storeTop();
  const savedScroll = await page.evaluate(() => scrollY);
  // Click the visible cover. Centering the entire linked card can scroll a short viewport.
  await page.getByRole('link', { name: 'View Melody Secret', exact: true }).locator('img').click();
  await expect(page).toHaveURL(/\/gifts\/melody-secret$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/#store$/);
  // Native scroll anchoring keeps the store in place if async reviews above it change height.
  if (isMobile) await expect.poll(async () => Math.abs(await storeTop() - savedStoreTop)).toBeLessThan(2);
  else await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(savedScroll, 0);
  await expect(page.getByRole('link', { name: 'View Melody Secret', exact: true })).toBeInViewport();
  await expect(page.locator('#store')).toHaveCSS('opacity', '1');
  await page.getByRole('searchbox', { name: 'Search gifts' }).fill('melody');
  await expect(page.locator('#store article')).toHaveCount(1);
});

test('without JavaScript the real store remains clear in normal document flow', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('http://127.0.0.1:5173/');
  await expect(page.locator('#store')).toHaveCSS('transform', 'none');
  await page.locator('#store-heading').scrollIntoViewIfNeeded();
  await expect(page.locator('#store-heading')).toBeInViewport();
  // New gifts can be published without changing the no-JS storefront.
  const gifts = await page.locator('#store article a[aria-label^="View "]').evaluateAll(links =>
    links.map(link => link.getAttribute('aria-label')));
  expect(gifts).toEqual(expect.arrayContaining([
    'View Melody Secret', 'View Valentine Edition', 'View Warm of Kiss',
    'View Hold Me Close', 'View Promises I made', 'View Constellation Love',
  ]));
  await page.close();
});
