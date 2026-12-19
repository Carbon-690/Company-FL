import { expect, test, type Page } from '@playwright/test';
import { mockStoreCatalogue } from './helpers/store-catalogue';

// Stabilize the store height before sampling scroll positions below it.
test.beforeEach(async ({ page }) => { await mockStoreCatalogue(page); });

const aura = (page: Page) => page.locator('[data-aura-background]');

// Compare the rendered gradient layers without coupling the tests to palette colors.
async function auraAppearance(page: Page) {
  return aura(page).locator('[data-aura-blob]').evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    return [style.transform, style.opacity, style.backgroundImage];
  }));
}

async function scrollTo(page: Page, top: number) {
  const target = await page.evaluate(value => {
    // These checks sample intermediate scroll positions; native chapter snapping
    // is independently exercised by natural-snap.spec.ts.
    document.documentElement.style.scrollSnapType = 'none';
    const position = Math.max(0, Math.min(Math.round(value), document.documentElement.scrollHeight - innerHeight));
    window.scrollTo({ top: position, behavior: 'instant' });
    return position;
  }, top);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(target, 0);
}

async function scrollToSection(page: Page, name: string) {
  await expect(page.locator('[data-aura-section="storefront"] a[href="/gifts/melody-secret"]').first()).toBeAttached();
  const top = await page.locator(`[data-aura-section="${name}"]`).first().evaluate(element =>
    element.getBoundingClientRect().top + window.scrollY,
  );
  await scrollTo(page, top);
}

async function auraAt(page: Page, top: number) {
  await scrollTo(page, top);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  return {
    appearance: await auraAppearance(page),
    components: await aura(page).locator('[data-aura-blob]').evaluateAll(elements => elements.flatMap(element => {
      const style = getComputedStyle(element);
      const transform = new DOMMatrixReadOnly(style.transform);
      return [transform.m11, transform.m22, transform.m41, transform.m42, Number(style.opacity)];
    })),
  };
}

test('a single decorative aura covers the viewport without intercepting content', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(aura(page)).toHaveCount(1);
  await expect(aura(page)).toHaveAttribute('aria-hidden', 'true');
  await expect(aura(page)).toHaveAttribute('data-aura-motion', isMobile ? 'static' : 'scroll');
  await expect(aura(page)).toHaveCSS('position', 'fixed');
  await expect(aura(page)).toHaveCSS('pointer-events', 'none');
  const gradients = await aura(page).locator('[data-aura-blob]').evaluateAll(elements =>
    elements.filter(element => getComputedStyle(element).backgroundImage.includes('radial-gradient')).length,
  );
  expect(gradients).toBeGreaterThanOrEqual(2);
  const geometry = await aura(page).evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom, width: innerWidth, height: innerHeight };
  });
  expect(geometry.left).toBeLessThanOrEqual(0);
  expect(geometry.top).toBeLessThanOrEqual(0);
  expect(geometry.right).toBeGreaterThanOrEqual(geometry.width);
  expect(geometry.bottom).toBeGreaterThanOrEqual(geometry.height);
});

test('section colors blend on scroll and return to the same aura when scrolling back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'scroll');
  await scrollTo(page, 0);
  const initial = await auraAppearance(page);

  await scrollToSection(page, 'reviews');
  await expect.poll(() => auraAppearance(page)).not.toEqual(initial);
  const reviews = await auraAppearance(page);
  await scrollToSection(page, 'faq');
  await expect.poll(() => auraAppearance(page)).not.toEqual(reviews);

  const faq = page.getByRole('region', { name: 'A little clarity, before you begin.' });
  const question = faq.getByRole('button', { name: 'When will my gift be ready?' });
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  const answer = page.locator(`[id="${await question.getAttribute('aria-controls')}"]`);
  await expect(answer).toBeVisible();

  await scrollTo(page, 0);
  await expect.poll(() => auraAppearance(page)).toEqual(initial);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('reduced motion holds the aura still and changing preference restores scroll blending', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'static');
  const initial = await auraAppearance(page);
  await scrollToSection(page, 'faq');
  // Give scroll work two paint frames to reveal accidental motion in static mode.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await auraAppearance(page)).toEqual(initial);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'scroll');
  await scrollToSection(page, 'faq');
  const faq = await auraAppearance(page);
  await scrollTo(page, 0);
  await expect.poll(() => auraAppearance(page)).not.toEqual(faq);
});

test('pinned chapters hold their aura before blending smoothly and reverse through the same colors', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'scroll');
  const { top, viewport } = await page.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    viewport: innerHeight,
  }));
  const chapterStart = top + viewport;
  const start = await auraAt(page, chapterStart);
  const held = await auraAt(page, chapterStart + viewport * .54);
  expect(held.appearance).toEqual(start.appearance);

  const early = await auraAt(page, chapterStart + viewport * .66);
  const middle = await auraAt(page, chapterStart + viewport * .775);
  const late = await auraAt(page, chapterStart + viewport * .89);
  const next = await auraAt(page, chapterStart + viewport);
  expect(early.appearance).not.toEqual(start.appearance);
  expect(middle.appearance).not.toEqual(early.appearance);
  expect(late.appearance).not.toEqual(middle.appearance);
  expect(next.appearance).not.toEqual(late.appearance);

  // Every moving coordinate and opacity must stay between the two palettes
  // and move continuously toward the next chapter, without a palette jump.
  for (let index = 0; index < start.components.length; index++) {
    const from = start.components[index];
    const to = next.components[index];
    const sequence = [from, early.components[index], middle.components[index], late.components[index], to];
    for (const value of sequence) {
      expect(value).toBeGreaterThanOrEqual(Math.min(from, to) - .002);
      expect(value).toBeLessThanOrEqual(Math.max(from, to) + .002);
    }
    const direction = Math.sign(to - from);
    for (let sample = 1; sample < sequence.length; sample++) {
      expect((sequence[sample] - sequence[sample - 1]) * direction).toBeGreaterThanOrEqual(-.002);
    }
  }
  const nextHeld = await auraAt(page, chapterStart + viewport * 1.45);
  expect(nextHeld.appearance).toEqual(next.appearance);
  const reversedMiddle = await auraAt(page, chapterStart + viewport * .775);
  expect(reversedMiddle.appearance).toEqual(middle.appearance);
  const reversedStart = await auraAt(page, chapterStart + viewport * .2);
  expect(reversedStart.appearance).toEqual(start.appearance);
});

test('reloading and browser back restore a deep chapter with its matching aura', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#discover');
  await page.evaluate(() => document.fonts.ready);
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'scroll');
  const deepPosition = await page.locator('[data-story-start]').evaluate(element =>
    element.getBoundingClientRect().top + window.scrollY + innerHeight * 3,
  );
  const deep = await auraAt(page, deepPosition);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '3');

  await page.reload();
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(deepPosition, 0);
  await expect.poll(() => auraAppearance(page)).toEqual(deep.appearance);

  const storefront = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gift Store', exact: true });
  if (await storefront.isVisible()) {
    await storefront.click();
  } else {
    await page.getByRole('button', { name: 'Open menu', exact: true }).click();
    await page.getByRole('dialog', { name: 'Site menu' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/gifts$/);
  await expect(page.locator('main h1')).toBeVisible();
  await expect(aura(page)).toHaveAttribute('data-aura-motion', 'scroll');
  await expect.poll(() => auraAppearance(page)).not.toEqual(deep.appearance);
  await page.goBack();
  await expect(page).toHaveURL(/\/#discover$/);
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  // The final native snap area extends past this chapter. Browser Back may
  // place it a few pixels inside the same pinned scene.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(deepPosition - 1);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(deepPosition + 5);
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '3');
  await expect.poll(() => auraAppearance(page)).toEqual(deep.appearance);

  await scrollTo(page, 0);
  await expect.poll(() => auraAppearance(page)).not.toEqual(deep.appearance);
  expect(errors).toEqual([]);
});

test('the aura persists across other website pages without horizontal overflow or runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const route of ['/gifts', '/custom', '/about']) {
    await page.goto(route);
    if (route === '/custom') {
      // The custom-order sketchbook supplies its own paper background.
      await expect(aura(page)).toHaveCount(0);
    } else {
      await expect(aura(page)).toHaveCount(1);
      await expect(aura(page)).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator('main [data-aura-section]').first()).toBeAttached();
    }
    await expect(page.locator('main h1')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), route).toBe(false);
  }
  expect(errors).toEqual([]);
});
