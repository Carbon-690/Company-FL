import { expect, test } from '@playwright/test';
import { featured, openReviews } from './helpers/featured-reviews';

for (const { width, height, scale, pinned } of [
  { width: 412, height: 716, scale: 100, pinned: true },
  { width: 360, height: 640, scale: 125, pinned: false },
]) {
  test(`mobile browser bars leave reviews and FAQ in place at ${scale}% text size`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Portrait phone layout.');
    await page.setViewportSize({ width, height });
    const reviews = await openReviews(page);
    await expect(reviews.locator('[data-postcard]')).toBeVisible();
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
    await page.evaluate(() => document.fonts.ready);
    const track = page.locator('[data-story-track]');
    await expect(track).toHaveAttribute('data-scroll', String(pinned));

    const session = await page.context().newCDPSession(page);
    try {
      for (const target of [reviews.locator('h2'), page.locator('#faq-help button[aria-controls]').first()]) {
        await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const top = () => target.evaluate(async el => {
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          return el.getBoundingClientRect().top;
        });
        const before = await top();
        for (const difference of [104, 0]) {
          // The bars change the visible height (dvh) while the small viewport (svh) stays fixed.
          await session.send('Emulation.setSmallViewportHeightDifferenceOverride', { difference });
          await page.setViewportSize({ width, height: height + difference });
          expect(Math.abs(await top() - before)).toBeLessThan(1);
          await expect(track).toHaveAttribute('data-scroll', String(pinned));
        }
      }
    } finally {
      await session.detach();
    }
  });
}

for (const mode of ['native', 'manual']) {
  test(`mobile story to postcard follows the scroll in both directions (${mode})`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Touch layout.');
    const section = await openReviews(page);
    const flight = section.locator('[data-review-flight]');
    const stage = page.locator('[data-story-stage]');
    const opacity = () => stage.evaluate(el => Number(getComputedStyle(el).opacity));
    const card = section.locator('[data-postcard]');
    const stack = card.locator('..');
    const planeLeft = () => flight.locator('g').evaluate(el => el.getBoundingClientRect().left);
    const scrollToArrival = (progress: number) => section.evaluate((el, fraction) => {
      const bounds = el.getBoundingClientRect();
      const start = bounds.top + window.scrollY - window.innerHeight;
      const travel = Math.min(bounds.height, window.innerHeight);
      window.scrollTo({ top: start + travel * fraction, behavior: 'instant' });
    }, progress);

    await expect(card).toBeInViewport();
    await page.evaluate(() => document.fonts.ready);
    await expect(flight).toBeHidden();
    if (mode === 'manual') {
      // Force the same fallback switch used by the hero on older browsers.
      await page.addStyleTag({ content: '[data-story-stage] { --manual-exit: 1; }' });
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    }
    await scrollToArrival(.28);
    await expect(section).toHaveAttribute('data-arriving', mode);
    await expect(flight).toHaveCSS('opacity', '1');
    const early = await opacity();
    expect(early).toBeGreaterThan(.5);
    expect(early).toBeLessThan(1);
    const left = await planeLeft();
    await scrollToArrival(.52);
    await expect.poll(planeLeft).toBeGreaterThan(left + 40);
    expect(await opacity()).toBeLessThan(early);
    expect(await opacity()).toBeGreaterThan(0);
    await expect(stack).not.toHaveCSS('transform', 'none');
    await expect(card).toHaveCSS('opacity', '1');
    await expect(section.getByRole('heading')).toBeInViewport();
    await scrollToArrival(.98);
    await expect(flight).toBeHidden();
    await expect(stage).toHaveCSS('opacity', '0');
    await expect(stack).toHaveCSS('transform', 'none');
    await section.getByRole('button', { name: 'Next review' }).tap();
    await expect(card.getByRole('blockquote')).toContainText(featured[1].body);

    await scrollToArrival(.28);
    await expect.poll(planeLeft).toBeCloseTo(left, 0);
    await expect.poll(opacity).toBeCloseTo(early, 2);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToArrival(.52);
    await expect(flight).toBeHidden();
    await expect(stack).toHaveCSS('transform', 'none');
    await expect(section).not.toHaveAttribute('data-arriving');
    await expect(stage).toHaveCSS('opacity', '1');
  });
}

test('rotating the viewport switches layouts without a reload or device check', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const section = await openReviews(page);
  const cards = section.locator('[data-review-card]:visible');
  await expect(cards).toHaveCount(1);
  await expect(section.getByRole('heading')).toBeInViewport();
  await expect(section.getByRole('button', { name: 'Next review' })).toBeVisible();
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(cards).toHaveCount(featured.length);
  await expect(section.getByRole('heading')).toBeInViewport();
  await expect(section.getByRole('button', { name: 'Scroll down' })).toBeVisible();
  await expect(section.getByRole('button', { name: 'Next review' })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(667);
  await page.setViewportSize({ width: 768, height: 768 });
  await expect(cards).toHaveCount(1);
  await expect(section.getByRole('heading')).toBeInViewport();
  await expect(section.getByRole('button', { name: 'Scroll down' })).toBeHidden();
});

test('mobile review arrival preserves direct links and reduced-motion scrolling', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch layout.');
  const section = await openReviews(page);
  await expect(section.getByRole('heading', { name: 'Your side of the story.' })).toBeInViewport();
  // The heading is server-rendered before the initial hash alignment.
  await expect(section.locator('[data-postcard]')).toBeInViewport();
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await page.keyboard.press('End');
  await expect(page.locator('footer')).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
});
