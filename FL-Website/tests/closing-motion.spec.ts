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
  const firstLine = invitation.locator('h2 span span').first();
  const handwritten = invitation.locator('h2 em');
  const action = invitation.getByRole('link', { name: 'Explore Gifts' });
  const actionOffset = () => action.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const start = await actionOffset();

  await enter(invitation, 190);
  await expect.poll(() => opacity(handwritten)).toBeGreaterThan(.35);
  const midway = await opacity(handwritten);
  expect(midway).toBeLessThan(.9);
  const secondLine = invitation.locator('h2 span span').last();
  expect(await opacity(firstLine)).toBeGreaterThan(await opacity(secondLine));
  expect(await opacity(secondLine)).toBeGreaterThan(midway);
  expect(await opacity(invitation.locator('p').last())).toBeLessThan(midway);
  await enter(invitation, 400);
  await expect(handwritten).toHaveCSS('opacity', '1');
  expect(await actionOffset()).toBeCloseTo(start, 0);
  await enter(invitation, 190);
  await expect.poll(() => opacity(handwritten)).toBeCloseTo(midway, 2);

  const custom = page.locator('#custom-invitation');
  const tools = custom.locator('span:has(> img)');
  const customLink = custom.getByRole('link');
  const linkOffset = () => customLink.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const before = await linkOffset();
  await enter(custom, 155);
  const partial = await opacity(tools);
  expect(partial).toBeGreaterThan(.2);
  expect(partial).toBeLessThan(1);
  await expect(custom.locator('p')).toHaveCSS('opacity', '1');
  await enter(custom, 490);
  await expect(tools).toHaveCSS('transform', 'none');
  expect(await linkOffset()).toBeCloseTo(before, 0);
  await enter(custom, 155);
  await expect.poll(() => opacity(tools)).toBeCloseTo(partial, 2);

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
  await expect(faq.getByRole('region').locator('p')).toHaveCSS('animation-duration', '0.2s');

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

test('the invitation recedes on exit, reverses and stays readable on focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch invitation');
  await page.goto('/#final-invitation');
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const section = page.locator('#final-invitation');
  const message = section.locator(':scope > div');
  const action = section.getByRole('link');
  const exit = (fraction: number) => section.evaluate((el, part) => {
    const header = parseFloat(getComputedStyle(el).scrollMarginTop);
    const rect = el.getBoundingClientRect();
    const travel = Math.min(rect.height, innerHeight - header);
    scrollBy({ top: rect.bottom - header - (1 - part) * travel, behavior: 'instant' });
  }, fraction);
  const scale = () => message.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
  await expect(message).toHaveCSS('opacity', '1');
  await exit(.46);
  await expect.poll(() => opacity(message)).toBeCloseTo(.5, 1);
  await expect.poll(scale).toBeCloseTo(.94, 2);
  await expect(action).toBeInViewport({ ratio: 1 });
  expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await exit(.96);
  await expect(message).toHaveCSS('opacity', '0');
  await expect(page.locator('#custom-invitation h3')).toBeInViewport();
  await exit(.46);
  await expect.poll(() => opacity(message)).toBeCloseTo(.5, 1);
  await page.keyboard.press('Tab');
  await action.focus();
  await expect(message).toHaveCSS('opacity', '1');
  await action.blur();
  await exit(0);
  await expect.poll(scale).toBe(1);
  await action.tap();
  await expect(page).toHaveURL(/\/gifts$/);
});

test('touch browsers without scroll timelines get a short entrance once per section', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch fallback');
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (property: string, value?: string) => value !== undefined
      ? supports(property, value)
      : !property.includes('view-timeline') && supports(property);
  });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  for (const [id, selector] of [['final-invitation', 'h2 span span:first-child'], ['custom-invitation', 'h3'], ['faq-help', 'h2']]) {
    const section = page.locator('#' + id);
    const title = section.locator(selector);
    await enter(section, 190);
    await expect(title).toHaveCSS('animation-duration', '0.5s');
    await expect(title).toHaveCSS('opacity', '1');
    await enter(section, -30);
    await enter(section, 190);
    expect(await title.evaluate(el => el.getAnimations().length)).toBe(0);
    if (id === 'final-invitation') {
      await section.evaluate(el => {
        const { top, height } = el.getBoundingClientRect();
        scrollBy({ top: top + height / 2 - parseFloat(getComputedStyle(el).scrollMarginTop), behavior: 'instant' });
      });
      await expect(section).toHaveAttribute('data-closing', '');
      await expect.poll(() => opacity(section.locator(':scope > div'))).toBeCloseTo(.43, 1);
      await enter(section, 190);
      await expect(section).not.toHaveAttribute('data-closing');
      await expect(section.locator(':scope > div')).toHaveCSS('opacity', '1');
    }
  }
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
  for (const selector of ['#invitation-heading span span:first-child', '#final-invitation > div', '#custom-invitation h3', '#custom-invitation span:has(> img)',
    '#faq-help h2', '#faq-help h2 em', '#faq-help [role="region"]:not([hidden]) p', '[data-faq-support] h3 svg:last-child', '#footer p']) {
    await expect(page.locator(selector)).toHaveCSS('animation-name', 'none');
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/gifts');
  await expect(stroke).toHaveCSS('animation-name', 'none');
  await expect(ribbon).toHaveCSS('opacity', '1');
  await expect(footer.locator('p')).toHaveCSS('animation-name', 'none');
});
