import { expect, test } from '@playwright/test';
import { scrollToStoryChapter } from './helpers/story-navigation';

test('scrolling out of the hero reveals step 1 before advancing to step 2', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const { top, viewport, readingEnd } = await page.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY, viewport: innerHeight,
    readingEnd: Math.max(0, document.querySelector<HTMLElement>('[data-hero-layer]')!.offsetHeight - innerHeight),
  }));
  await page.mouse.move(100, 150);
  await page.mouse.wheel(0, viewport * .7);
  if (readingEnd > 1) {
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(readingEnd, 0);
    await page.mouse.wheel(0, viewport * .7);
  }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top, 0);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '0');
  await expect(page.locator('[data-hero-layer]')).toHaveCSS('opacity', '0');
  await page.mouse.wheel(0, viewport * .7);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top + viewport, 0);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '1');
});

test('native scrolling stops at complete chapters and reverses through the same dissolve', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'y mandatory');
  const { top, viewport } = await page.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    viewport: window.innerHeight,
  }));
  // Enter through the real discovery action, including any tall-hero reading stop.
  await page.locator('[data-hero-copy]').getByRole('link', { name: 'How it works', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top, 0);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '0');
  await page.mouse.move(100, 150);
  for (const [delta, index] of [[viewport * .7, 1], [-viewport * .7, 0]]) {
    await page.mouse.wheel(0, delta);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top + index * viewport, 0);
    await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', String(index));
    await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveCSS('opacity', '1');
  }
});

test('native snapping leaves the final invitation and footer reachable', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await page.locator('#final-invitation').scrollIntoViewIfNeeded();
  await expect(page.locator('#final-invitation')).toBeInViewport();
  await page.keyboard.press('End');
  await expect(page.locator('footer')).toBeInViewport();
  await expect(page.locator('footer')).toBeVisible();
});

test('section 03 uses ordinary scrolling and snapping resumes when returning to the story', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await page.locator('[data-reviews]').evaluate(element => window.scrollTo({
    top: element.getBoundingClientRect().top + window.scrollY + 5, behavior: 'instant',
  }));
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(100, 150);
  await page.mouse.wheel(0, 60);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before + 60, 0);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(before + 60, 0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'y mandatory');
});

test('the final chapter exits without an extra snap acceleration', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/#discover');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const { top, viewport } = await page.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    viewport: window.innerHeight,
  }));
  await scrollToStoryChapter(page, 3);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top + 3 * viewport, 0);
  await page.mouse.move(100, 150);
  await page.mouse.wheel(0, Math.round(viewport * .95));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(Math.round(top + 3 * viewport) + Math.round(viewport * .95), 0);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, Math.round(viewport * .1));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before + Math.round(viewport * .1), 0);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(before + Math.round(viewport * .1), 0);
});

test('short-phone hero stays readable and static layouts have no snap enforcement', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await page.mouse.move(100, 150);
  await page.mouse.wheel(0, 40);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(10);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
});

test('the footer immediately follows the final invitation and its help section', async ({ page }) => {
  await page.goto('/');
  const closingSection = page.locator('main > [data-invitation-boundary]:last-child');
  await expect(closingSection.locator('#final-invitation')).toHaveCount(1);
  await expect(closingSection.locator('#faq-help')).toHaveCount(1);
  await expect(page.locator('main + footer')).toHaveCount(1);
});
