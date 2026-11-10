import { expect, test } from '@playwright/test';
import { selectStoryChapter } from './helpers/story-navigation';

test('a fast mobile fling settles at reviews and a fresh swipe continues', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'This boundary treatment is for mobile touch scrolling.');
  await page.goto('/#discover');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await selectStoryChapter(page, 4);
  const { height, width, reviewsTop } = await page.evaluate(() => ({
    height: innerHeight, width: innerWidth,
    reviewsTop: document.querySelector('[data-reviews]')!.getBoundingClientRect().top + scrollY,
  }));
  const session = await page.context().newCDPSession(page);
  const swipe = async (distance: number, interval: number) => {
    // Stay clear of the chapter slider at the center of the final scene.
    const x = width * .85, start = height * .9;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
    for (let i = 1; i <= 6; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: start - distance * i / 6 }] });
      await page.waitForTimeout(interval);
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  await swipe(height * .72, 8);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(reviewsTop, 0);
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await expect(page.locator('#reviews-title')).toBeInViewport();
  // A stopped native fling must not resume after snap enforcement is removed.
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(reviewsTop, 0);

  await swipe(height * .4, 40);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(reviewsTop + 100);
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await session.detach();
});

test('mobile review arrival preserves direct links and reduced-motion scrolling', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile boundary bypasses.');
  await page.goto('/#reviews');
  await expect(page.locator('#reviews-title')).toBeInViewport();
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await page.keyboard.press('End');
  await expect(page.locator('footer')).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
});
