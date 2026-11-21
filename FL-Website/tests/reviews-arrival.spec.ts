import { expect, test } from '@playwright/test';
test('mobile reviews scroll natively with one copy of each card and working arrow controls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch layout');
  await page.goto('/#reviews');
  const reviews = page.locator('[data-reviews]');
  const viewport = reviews.getByRole('group', { name: /Review cards/ });
  const cards = reviews.locator('[data-review-card]');
  await expect(viewport).toHaveCSS('overflow-x', 'auto');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  const labels = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')));
  expect(labels.length).toBeGreaterThan(1);
  expect(new Set(labels).size).toBe(labels.length);
  await reviews.getByRole('button', { name: 'Next review', exact: true }).click();
  await expect.poll(() => viewport.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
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
