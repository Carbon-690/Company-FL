import { expect, test } from '@playwright/test';
import { openReviews } from './helpers/featured-reviews';

test('the invitation comes into focus line by line and keyboard access skips the delay', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Touch follows the swipe without a timed delay.');
  await page.goto('/');
  await expect(page.locator('[data-invitation-stack]')).toHaveAttribute('data-stack-enabled', 'true');
  await page.evaluate(() => document.fonts.ready);
  const intro = page.locator('#final-invitation');
  const action = intro.getByRole('link', { name: 'Explore Gifts' });
  await intro.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect.poll(() => intro.evaluate(el =>
    Array.from(el.querySelectorAll('[data-invitation-reveal]'), line =>
      line.getAnimations().find(animation => animation.effect instanceof KeyframeEffect
        && animation.effect.getKeyframes().some(frame => frame.filter))?.effect?.getTiming().delay)
  )).toEqual([0, 180, 360, 540, 720]);
  await action.focus();
  await expect(action).toHaveCSS('opacity', '1');
  await expect(intro.locator('h2 em')).toHaveCSS('filter', 'none');
});

test('desktop releases both invitations exactly at the bottom of the wrapping', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The invitation fold is a desktop enhancement.');
  await page.goto('/');
  const stack = page.locator('[data-invitation-stack]');
  await expect(stack).toHaveAttribute('data-stack-enabled', 'true');
  await page.evaluate(() => document.fonts.ready);
  const action = page.locator('#final-invitation').getByRole('link', { name: 'Explore Gifts' });
  const custom = page.locator('#custom-invitation');
  const faq = page.locator('#faq-help');
  const headerBottom = await page.getByRole('banner').evaluate(el => el.getBoundingClientRect().bottom);
  const pinnedTop = headerBottom + 24;
  // Reviews can load above the Store during the test. Measure from the
  // invitation boundary so a change above it is not attributed to the fold.
  const boundary = page.locator('[data-invitation-boundary]');
  const pin = await action.evaluate((el: HTMLAnchorElement) => el.offsetTop) - pinnedTop;
  const move = (distance: number) => boundary.evaluate((el, offset) => {
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: 'instant' });
  }, pin + distance);
  const actionTop = () => action.evaluate(el => el.getBoundingClientRect().top);
  const customHeight = () => custom.evaluate(el => el.getBoundingClientRect().height);
  const faqPosition = () => faq.evaluate(el => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top);
  const start = await faqPosition();
  const expandedHeight = await customHeight();
  expect(expandedHeight).toBeGreaterThan(220);
  const expandedWidth = (await custom.boundingBox())!.width;
  await move(100);
  await expect.poll(customHeight).toBeLessThan(expandedHeight * .9);
  expect(await customHeight()).toBeGreaterThan(expandedHeight * .55);
  expect(Math.abs(await actionTop() - pinnedTop)).toBeLessThan(2);
  await expect(custom).toHaveRole('region');
  const heading = await page.locator('#invitation-heading').boundingBox();
  expect(heading!.y + heading!.height).toBeLessThanOrEqual(headerBottom);

  await move(230);
  await expect.poll(() => custom.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeCloseTo(.96, 2);
  expect(await customHeight()).toBeLessThan(expandedHeight * .6);
  expect(Math.abs(await faqPosition() - start)).toBeLessThan(1);
  const before = await custom.boundingBox();
  expect(before!.width).toBeCloseTo(expandedWidth * .96, 0);
  expect(before!.x).toBeCloseTo(expandedWidth * .02, 0);
  expect(before!.y).toBeGreaterThan(pinnedTop);
  const patternBottom = () => boundary.evaluate(el => el.firstElementChild!.getBoundingClientRect().bottom);
  const gap = async () => await patternBottom() - await custom.evaluate(el => el.getBoundingClientRect().bottom);
  // The browser rounds scrollTo, so use the actual travel at the folded position.
  const travel = await boundary.evaluate(el => -el.getBoundingClientRect().top) - pin;
  const contact = travel + await gap();
  const question = faq.locator('button[aria-controls]').first();
  await move(contact - 24);
  expect(Math.abs(await actionTop() - pinnedTop)).toBeLessThan(2);
  expect(await gap()).toBeCloseTo(24, 0);
  await move(contact);
  expect(Math.abs(await actionTop() - pinnedTop)).toBeLessThan(2);
  expect(Math.abs(await gap())).toBeLessThan(1);
  await move(contact + 80);
  expect(Math.abs(await actionTop() - pinnedTop + 80)).toBeLessThan(2);
  expect(Math.abs((await custom.boundingBox())!.y - before!.y + 80)).toBeLessThan(2);
  expect(Math.abs(await gap())).toBeLessThan(1);
  await move(contact + 360);
  expect(await patternBottom()).toBeLessThan(headerBottom);
  expect(await custom.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(headerBottom);
  await expect(question).toBeInViewport({ ratio: 1 });

  // Reverse through the release and tab from the invitations into the FAQ.
  await move(contact - 24);
  await expect.poll(async () => Math.abs(await actionTop() - pinnedTop)).toBeLessThan(2);
  await custom.getByRole('link').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(action).toBeFocused();
  await expect.poll(actionTop).toBeGreaterThanOrEqual(headerBottom);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(question).toBeFocused();
  expect(await question.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThan(await patternBottom());
  await expect(question).toBeInViewport({ ratio: 1 });
  await expect(faq.getByRole('region')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Space');
  await expect(question).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  await expect(faq.getByRole('region')).toBeInViewport({ ratio: 1 });

  await move(-220);
  await expect.poll(customHeight).toBeCloseTo(expandedHeight, 0);
  await move(300);
  await expect.poll(async () => Math.abs(await actionTop() - pinnedTop)).toBeLessThan(2);
  await action.click();
  await expect(page).toHaveURL('/gifts');
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(stack).toHaveAttribute('data-stack-enabled', 'true');
  await move(300);
  await custom.getByRole('link', { name: 'Explore Custom Gifts' }).click();
  await expect(page).toHaveURL(/\/custom$/);
});

test('closing links clear the header and the FAQ opens without a pinned invitation', async ({ page, isMobile }) => {
  for (const id of ['final-invitation', 'custom-invitation', 'faq-help']) {
    await page.goto('/#' + id);
    await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
    const heading = page.locator('#' + id).getByRole('heading').first();
    await expect(heading).toBeInViewport({ ratio: 1 });
    const bottom = await page.getByRole('banner').evaluate(el => el.getBoundingClientRect().bottom);
    await expect.poll(() => heading.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(bottom);
  }
  if (!isMobile) {
    const headerBottom = await page.getByRole('banner').evaluate(el => el.getBoundingClientRect().bottom);
    await expect.poll(() => page.locator('#faq-help').evaluate(el => el.getBoundingClientRect().top))
      .toBeLessThanOrEqual(headerBottom + 1);
  }
  const wrap = await page.locator('[data-invitation-boundary]').evaluate(el => {
    const paper = el.firstElementChild!;
    const faq = document.getElementById('faq-help')!.getBoundingClientRect();
    const custom = document.getElementById('custom-invitation')!.getBoundingClientRect();
    return {
      pattern: getComputedStyle(paper).backgroundImage,
      height: faq.top - custom.bottom,
      end: paper.getBoundingClientRect().bottom - faq.top,
    };
  });
  expect(wrap.pattern).toContain('rose-wrap.svg');
  expect(wrap.height).toBeGreaterThanOrEqual(isMobile ? 60 : -1);
  expect(wrap.height).toBeLessThanOrEqual(isMobile ? 110 : 1);
  expect(Math.abs(wrap.end)).toBeLessThan(1);
});

test('the copy stays on two lines throughout the fold on narrow desktops', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Touch does not shrink the custom invitation.');
  await page.setViewportSize({ width: 820, height: 880 });
  await page.goto('/');
  await expect(page.locator('[data-invitation-stack]')).toHaveAttribute('data-stack-enabled', 'true');
  await page.evaluate(() => document.fonts.ready);
  const custom = page.locator('#custom-invitation');
  const lines = () => custom.locator('p').evaluate((el: HTMLParagraphElement) =>
    Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)));
  expect(await lines()).toBe(2);
  await page.locator('#faq-help').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(() => custom.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeCloseTo(.96, 2);
  expect(await lines()).toBe(2);
});

test('touch reveals the wrapping without resizing the custom link or pinning the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch uses the view timeline instead of the desktop fold.');
  const reviews = await openReviews(page);
  await expect(reviews.getByRole('article').first()).toBeVisible();
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await page.evaluate(() => document.fonts.ready);
  const custom = page.locator('#custom-invitation');
  const link = custom.getByRole('link', { name: 'Explore Custom Gifts' });
  const move = (fraction: number) => custom.evaluate((el, y) => {
    window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight * y, behavior: 'instant' });
  }, fraction);
  const paperCoversEdge = () => custom.evaluate(el =>
    el.contains(document.elementFromPoint(5, el.getBoundingClientRect().top + 32)));
  await move(.72);
  await expect.poll(paperCoversEdge).toBe(true);
  const target = await link.boundingBox();
  await move(.16);
  await expect.poll(paperCoversEdge).toBe(false);
  expect((await link.boundingBox())!.height).toEqual(target!.height);
  await expect(link).toBeInViewport({ ratio: 1 });
  await move(.72);
  await expect.poll(paperCoversEdge).toBe(true);
  await move(.16);
  await link.tap();
  await expect(page).toHaveURL(/\/custom$/);
});

test('opening the browser keeps the invitation in view until the reader scrolls', async ({ page, isMobile }) => {
  const width = isMobile ? 390 : 996;
  await page.setViewportSize({ width, height: 841 });
  await page.goto('/#final-invitation');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const invitation = page.locator('#final-invitation');
  const offset = () => invitation.evaluate(el =>
    el.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom);
  await expect.poll(async () => Math.abs(await offset())).toBeLessThan(2);
  // The browser toolbar can reduce the space available to every story scene.
  await page.setViewportSize({ width, height: 797 });
  await expect.poll(async () => Math.abs(await offset())).toBeLessThan(2);
  await page.mouse.wheel(0, 240);
  await expect.poll(offset).toBeLessThan(-150);
  await page.setViewportSize({ width, height: 791 });
  await expect.poll(offset).toBeLessThan(-150);
});

test('reduced motion and short screens keep the invitation in normal flow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const stack = page.locator('[data-invitation-stack]');
  const custom = page.locator('#custom-invitation');
  await expect(stack).toHaveCSS('position', 'static');
  await expect(custom).toHaveCSS('transform', 'none');
  await expect(custom).toHaveCSS('clip-path', 'none');
  expect(await custom.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(220);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 900, height: 320 });
  await expect(stack).toHaveCSS('position', 'static');
  await expect(custom).toHaveCSS('transform', 'none');
});
