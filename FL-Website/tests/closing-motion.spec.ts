import { expect, test, type Locator } from '@playwright/test';

// Move the start of a section this far into the viewport, in either direction.
async function enter(section: Locator, pixels: number) {
  await section.evaluate(async (el, distance) => {
    window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight + distance, behavior: 'instant' });
    // Let the browser sample the new scroll position before reading both animation tracks.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, pixels);
}

const opacity = (target: Locator) => target.evaluate(el => Number(getComputedStyle(el).opacity));

test('mobile headings and support artwork follow the swipe without moving tap targets', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile scroll timelines');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const invitation = page.locator('#final-invitation');
  const firstLine = invitation.locator('h2 span');
  const handwritten = invitation.locator('h2 em');
  const action = invitation.getByRole('link', { name: 'Explore Gifts' });
  const actionOffset = () => action.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const start = await actionOffset();

  await enter(invitation, 175);
  await expect.poll(() => opacity(handwritten)).toBeGreaterThan(.35);
  const midway = await opacity(handwritten);
  expect(midway).toBeLessThan(.9);
  expect(await opacity(firstLine)).toBeGreaterThan(midway);
  await enter(invitation, 400);
  await expect(handwritten).toHaveCSS('opacity', '1');
  expect(await actionOffset()).toBeCloseTo(start, 0);
  await enter(invitation, 175);
  await expect.poll(() => opacity(handwritten)).toBeCloseTo(midway, 2);

  const faq = page.locator('#faq-help');
  const heading = faq.locator('h2');
  await enter(faq, 115);
  await expect.poll(() => opacity(heading)).toBeGreaterThan(.35);
  expect(await opacity(heading)).toBeLessThan(.95);
  await enter(faq, 470);
  await expect(heading).toHaveCSS('opacity', '1');
  const second = faq.locator('button[aria-controls]').nth(1);
  await second.tap();
  await expect(second).toHaveAttribute('aria-expanded', 'true');

  const support = page.locator('[data-faq-support]');
  const bubbles = support.locator('h3 svg');
  await enter(support, 56);
  await expect.poll(() => opacity(bubbles.last())).toBeGreaterThan(0);
  const reply = await opacity(bubbles.last());
  expect(reply).toBeLessThan(.8);
  expect(await opacity(bubbles.first())).toBeGreaterThan(reply);
  await enter(support, 240);
  // Keep the settled frame painted when the support artwork leaves its entry range.
  for (const bubble of [bubbles.first(), bubbles.last()]) {
    await expect(bubble).toHaveCSS('animation-fill-mode', 'both');
    await expect(bubble).toHaveCSS('opacity', '1');
    await expect.poll(() => bubble.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).isIdentity)).toBe(true);
  }
  await expect(support.getByRole('heading')).toBeInViewport({ ratio: 1 });
  await enter(support, 56);
  await expect.poll(() => opacity(bubbles.last())).toBeCloseTo(reply, 2);
});

test('the footer ribbon draws with the swipe only on the mobile homepage', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const footer = page.getByRole('contentinfo');
  const ribbon = footer.locator('[data-gift-ribbon]');
  const stroke = ribbon.locator('> path').first();
  const offset = () => stroke.evaluate(el => parseFloat(getComputedStyle(el).strokeDashoffset));
  await expect(ribbon).toHaveCSS('opacity', '1');
  if (isMobile) {
    await enter(footer, 65);
    await expect.poll(offset).toBeGreaterThan(0);
    const partial = await offset();
    expect(partial).toBeLessThan(.9);
    await enter(footer, 250);
    await expect.poll(offset).toBe(0);
    await expect(footer.locator('p')).toHaveCSS('opacity', '1');
    await enter(footer, 65);
    await expect.poll(offset).toBeCloseTo(partial, 2);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
  await expect.poll(offset).toBe(0);
  await expect(stroke).toHaveCSS('animation-name', 'none');
  for (const selector of ['#invitation-heading span', '#faq-help h2', '[data-faq-support] h3 svg:last-child', '#footer p']) {
    await expect(page.locator(selector)).toHaveCSS('animation-name', 'none');
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/gifts');
  await expect(stroke).toHaveCSS('animation-name', 'none');
  await expect(ribbon).toHaveCSS('opacity', '1');
  await expect(footer.locator('p')).toHaveCSS('animation-name', 'none');
});
