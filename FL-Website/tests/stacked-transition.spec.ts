import { expect, test } from '@playwright/test';

test('reviews blend from white into the aura throughout the handoff and reverse with scrolling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  const reviews = page.locator('[data-reviews]');
  const colors = page.locator('[data-review-aura-colors]');
  const top = await reviews.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const height = await page.evaluate(() => innerHeight);
  const moveTo = (fraction: number) => page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top - height + fraction * height);
  const opacity = () => colors.evaluate(el => Number(getComputedStyle(el).opacity));
  await moveTo(.05);
  await expect(colors).toBeAttached();
  await expect.poll(opacity).toBeLessThan(.05);
  await moveTo(.5);
  await expect.poll(opacity).toBeGreaterThan(.3);
  expect(await opacity()).toBeLessThan(.7);
  // A solid base prevents step five showing through the emerging colors.
  await expect(page.locator('[data-review-aura]')).toHaveCSS('background-color', 'rgb(250, 249, 247)');
  await moveTo(.9);
  await expect.poll(opacity).toBeGreaterThan(.9);
  await moveTo(.5);
  await expect.poll(opacity).toBeLessThan(.7);
  expect(await opacity()).toBeGreaterThan(.3);
  await moveTo(1.05);
  await expect.poll(opacity).toBe(1);
  await expect(page.locator('[data-story-stage]')).toBeHidden();
});

// The reviews section should cover a pinned, receding final scene in both
// scroll directions; without that overlap the section transition is a cut.
test('step five recedes behind the incoming reviews and reverses on scroll back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const root = page.locator('[data-cinematic-experience]');
  const stage = page.locator('[data-story-stage]');
  const reviews = page.locator('[data-reviews]');
  await expect(root).toHaveAttribute('data-motion', 'cinematic');
  const top = await reviews.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const height = await page.evaluate(() => innerHeight);
  const moveTo = (offset: number) => page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top - height + offset * height);
  await moveTo(.05);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '4');
  await moveTo(.5);
  await expect.poll(() => stage.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeLessThan(.96);
  const geometry = await stage.evaluate(el => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom }));
  const incoming = await reviews.evaluate(el => el.getBoundingClientRect().top);
  expect(incoming).toBeGreaterThan(0);
  expect(incoming).toBeLessThan(height);
  expect(geometry.bottom).toBeGreaterThan(incoming);
  await expect(page.locator('[data-review-aura]')).toHaveCSS('background-color', 'rgb(250, 249, 247)');
  const covering = await page.evaluate(y => Boolean(document.querySelector('[data-reviews]')?.contains(document.elementFromPoint(innerWidth / 2, y))), Math.min(height - 1, incoming + 20));
  expect(covering).toBe(true);
  await moveTo(.05);
  await expect.poll(() => stage.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeGreaterThan(.97);
  await moveTo(1.05);
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await expect(page.getByRole('heading', { name: 'Some words stay with us.' })).toBeVisible();
  await expect(page.locator('[data-review-aura-colors]')).toHaveCSS('opacity', '1');
  // The covered story must remain hidden once the handoff completes.
  await expect(stage).toBeHidden();
  await moveTo(1.3);
  await expect(stage).toBeHidden();
  await moveTo(.5);
  await expect(stage).toBeVisible();
  await expect(page.locator('[data-review-aura]')).toBeVisible();
});

test('enabling reduced motion during the transition restores normal flow', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const root = page.locator('[data-cinematic-experience]');
  const stage = page.locator('[data-story-stage]');
  const reviews = page.locator('[data-reviews]');
  await expect(root).toHaveAttribute('data-motion', 'cinematic');
  await reviews.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }));
  await expect.poll(() => stage.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeLessThan(.96);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(root).toHaveAttribute('data-motion', 'static');
  await expect(stage).toHaveCSS('transform', 'none');
  await expect(stage).not.toHaveAttribute('inert');
  const overlap = await page.evaluate(() => document.querySelector('[data-reviews]')!.getBoundingClientRect().top - document.querySelector('[data-story-track]')!.getBoundingClientRect().bottom);
  expect(overlap).toBeGreaterThanOrEqual(-1);
});

test('reduced motion keeps the story and reviews in normal document flow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.locator('[data-story-stage]')).toHaveCSS('transform', 'none');
  const overlap = await page.evaluate(() => {
    const story = document.querySelector('[data-story-track]')!.getBoundingClientRect();
    const reviews = document.querySelector('[data-reviews]')!.getBoundingClientRect();
    return reviews.top - story.bottom;
  });
  expect(overlap).toBeGreaterThanOrEqual(-1);
});

test('a direct reviews link remains at the reviews section after initialization', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/#reviews');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const heading = page.getByRole('heading', { name: 'Some words stay with us.' });
  await expect(heading).toBeInViewport();
  await page.waitForTimeout(500);
  await expect(heading).toBeInViewport();
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await expect(page.locator('[data-story-stage]')).toBeHidden();
});
