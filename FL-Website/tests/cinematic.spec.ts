import { expect, test, type Page } from '@playwright/test';
import { scrollToStoryChapter } from './helpers/story-navigation';

async function scrollToPosition(page: Page, top: number) {
  // Inspect arbitrary animation frames independently of browser landing rules.
  // Real native wheel/touch snapping is covered in natural-snap.spec.ts.
  await page.evaluate(value => {
    document.documentElement.style.scrollSnapType = 'none';
    window.scrollTo({ top: value, behavior: 'instant' });
  }, top);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top, 0);
}

async function introTransitionPosition(page: Page, fraction: number) {
  return page.locator('[data-intro-track]').evaluate((element, progress) => {
    const bounds = element.getBoundingClientRect();
    const hero = element.querySelector<HTMLElement>('[data-hero-layer]')!;
    // A tall hero has a reading stop before the existing dissolve begins.
    const reading = Math.max(0, hero.offsetHeight - window.innerHeight);
    const transition = bounds.height - window.innerHeight - reading;
    return bounds.top + window.scrollY + reading + transition * progress;
  }, fraction);
}

const chapterTitles = [
  'He thinks of her.',
  'He makes it personal.',
  'The link comes to him.',
  'He shares it. She smiles.',
];

test('mobile hero fills its surface and keeps every control reachable', async ({ page }) => {
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [496, 950]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
    const hero = page.locator('section[aria-labelledby="hero-title"]');
    const discover = hero.getByRole('link', { name: 'How it works', exact: true });
    const art = hero.locator('[data-hero-art] img');
    await expect(discover).toBeInViewport({ ratio: 1 });
    const heroBounds = await hero.boundingBox();
    const discoverBounds = await discover.boundingBox();
    const artBounds = await art.boundingBox();
    // The top quarter of the source is blank paper, so the image box itself may overlap the buttons.
    expect(discoverBounds!.y + discoverBounds!.height, `couple follows the actions at ${width}px`)
      .toBeLessThan(artBounds!.y + artBounds!.height / 2);
    expect(heroBounds!.y + heroBounds!.height - artBounds!.y - artBounds!.height,
      `the hero does not leave an unused bottom band at ${width}px`).toBeLessThanOrEqual(12);
  }
});

for (const { name, css } of [
  { name: 'fractional container widths', css: '[data-cinematic-experience] { width: calc(100% - .75px); }' },
  { name: 'page scaling', css: 'html { zoom: 1.1; }' },
]) {
  test(`${name} retain the dissolve when hero content fits`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'This animation is a desktop enhancement.');
    await page.setViewportSize({ width: 1280, height: 844 });
    await page.goto('/');
    const experience = page.locator('[data-cinematic-experience]');
    await expect(experience).toHaveAttribute('data-motion', 'cinematic');
    await page.addStyleTag({ content: css });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await expect(experience).toHaveAttribute('data-motion', 'cinematic');

    const travel = await experience.locator('[data-intro-track]').evaluate(element => (
      element.getBoundingClientRect().height - window.innerHeight
    ));
    await scrollToPosition(page, travel * .7);
    await expect.poll(() => experience.locator('[data-hero-layer]').evaluate(element => (
      Number(getComputedStyle(element).opacity)
    ))).toBeLessThan(.5);
    await expect(experience.getByRole('heading', { name: chapterTitles[0], exact: true })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });
}

test('genuinely oversized hero content still uses readable flow', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await page.addStyleTag({ content: '[data-hero-copy] { width: calc(100% + 4px); }' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect(experience).toHaveAttribute('data-motion', 'static');
  await expect(experience.locator('[data-story-scene] h2')).toHaveText(chapterTitles);
  await expect(experience.locator('[data-story-scene]').first()).toHaveCSS('position', 'relative');
});

test('the hero reveals one continuous first chapter without replaying it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  const firstHeading = experience.getByRole('heading', { name: chapterTitles[0], exact: true, includeHidden: true });
  await expect(firstHeading).toHaveCount(1);
  const heroEnd = await experience.locator('[data-intro-track]').evaluate(element => (
    element.getBoundingClientRect().top + window.scrollY + element.getBoundingClientRect().height - window.innerHeight
  ));
  await scrollToPosition(page, heroEnd - 2);
  await expect(firstHeading).toBeInViewport();
  const before = await firstHeading.boundingBox();
  await scrollToPosition(page, heroEnd + 2);
  await expect(firstHeading).toBeInViewport();
  const after = await firstHeading.boundingBox();
  expect(Math.abs(after!.y - before!.y), 'chapter 01 stays in place as the hero finishes').toBeLessThan(1);
  const viewport = await page.evaluate(() => window.innerHeight);
  await scrollToPosition(page, heroEnd + viewport + 2);
  await expect(experience.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '1');
  await expect(experience.getByRole('heading', { name: chapterTitles[1], exact: true })).toBeVisible();
  await scrollToPosition(page, heroEnd + 2);
  await expect(firstHeading).toBeInViewport();
});

test('scrolling dissolves the hero into the first story scene', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  const hero = experience.locator('[data-hero-layer]');
  const copy = experience.locator('[data-hero-copy]');
  await expect(hero).toHaveCSS('opacity', '1');
  const intro = await experience.locator('[data-intro-track]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    travel: element.getBoundingClientRect().height - window.innerHeight,
  }));
  await scrollToPosition(page, await introTransitionPosition(page, .7));
  await expect.poll(() => hero.evaluate(element => Number(getComputedStyle(element).opacity))).toBeLessThan(.5);
  await expect.poll(() => copy.evaluate(element => Number(getComputedStyle(element).opacity))).toBeLessThan(.2);
  await scrollToPosition(page, intro.top);
  await expect(hero).toHaveCSS('opacity', '1');
  await expect(copy).toHaveCSS('opacity', '1');
});

test('scrolling advances through every chapter and reverses without a blank stage', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  const geometry = await journey.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    viewport: window.innerHeight,
  }));

  for (const index of [0, 1, 2, 3, 2, 1, 0]) {
    await scrollToPosition(page, geometry.top + index * geometry.viewport + 2);
    const activeScene = journey.locator('[data-story-scene][data-active="true"]');
    await expect(activeScene).toHaveAttribute('data-index', String(index));
    await expect(activeScene.getByRole('heading')).toHaveText(chapterTitles[index]);
    await expect(activeScene).toHaveCSS('opacity', '1');
    await expect(activeScene).toBeInViewport();
    await expect.poll(() => activeScene.locator('img').first().evaluate(element => {
      const image = element as HTMLImageElement;
      return image.complete && image.naturalWidth > 0;
    })).toBe(true);
    await expect(journey.getByRole('heading')).toHaveCount(1);
  }
  await expect(page.locator('#store')).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test('a chapter deep link opens the pinned story and scrolling reaches the final chapter', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/#chapter-delivery');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(journey.locator('[data-story-stage]')).toBeInViewport();
  await expect(journey.getByRole('heading', { name: 'The link comes to him.' })).toBeInViewport();
  await expect(journey.locator('[data-story-scene][data-active="true"] img').first()).toHaveAttribute('src', '/assets/story/gift-steps.webp');
  await scrollToStoryChapter(page, 3);
  await expect(journey.getByRole('heading', { name: chapterTitles[3] })).toBeInViewport();
});

test('reduced motion keeps the selected chapter and changing preference resets stale animation styles', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  const geometry = await journey.locator('[data-story-start]').evaluate(element => ({
    top: element.getBoundingClientRect().top + window.scrollY,
    viewport: window.innerHeight,
  }));
  await scrollToPosition(page, geometry.top + geometry.viewport * 2);
  await expect(journey.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '2');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(experience).toHaveAttribute('data-motion', 'static');
  await expect(journey.getByRole('heading')).toHaveText(chapterTitles[2]);
  const scenes = journey.locator('[data-story-scene]');
  await expect(scenes).toHaveCount(4);
  for (const scene of await scenes.all()) {
    await expect(scene).not.toHaveAttribute('aria-hidden', 'true');
    await expect(scene).toHaveCSS('opacity', '1');
    await expect(scene).toHaveCSS('position', 'relative');
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await scrollToPosition(page, 0);
  await expect(page.locator('[data-hero-layer]')).toHaveCSS('opacity', '1');
  await expect(journey.getByRole('heading')).toHaveCount(1);
});

test('leaving and returning to the homepage reinitializes scrolling without runtime errors', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await page.locator('[data-hero-copy]').getByRole('link', { name: /^create a gift$/i }).click();
  await expect(page).toHaveURL(/\/gifts$/);
  await page.getByRole('link', { name: 'Forever Link home' }).click();
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await expect(page.getByRole('heading', { name: /make a moment.*last forever/i })).toBeVisible();
  await scrollToPosition(page, await introTransitionPosition(page, .7));
  await expect.poll(() => page.locator('[data-hero-layer]').evaluate(element => Number(getComputedStyle(element).opacity))).toBeLessThan(.5);
  expect(errors).toEqual([]);
});

test('the four-chapter story remains readable before JavaScript runs', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://127.0.0.1:5173', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(journey.getByRole('heading')).toHaveText(chapterTitles);
  for (const scene of await journey.locator('[data-story-scene]').all()) {
    await expect(scene).toHaveCSS('position', 'relative');
    await expect(scene).toHaveCSS('opacity', '1');
  }
  await context.close();
});

test('restoration retains the current chapter after reload and browser back on a discovery URL', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/#discover');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  // Wait for the initial #discover alignment before moving to another chapter.
  await expect.poll(() => journey.locator('[data-story-start]').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
  const deliveryPosition = await journey.locator('[data-story-start]').evaluate(element => (
    element.getBoundingClientRect().top + window.scrollY + window.innerHeight * 2
  ));
  await scrollToPosition(page, deliveryPosition);
  const activeScene = journey.locator('[data-story-scene][data-active="true"]');
  await expect(activeScene).toHaveAttribute('data-index', '2');

  await page.reload();
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await expect(activeScene).toHaveAttribute('data-index', '2');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(deliveryPosition, 0);

  await page.goto('/gifts');
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/#discover$/);
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  await expect(activeScene).toHaveAttribute('data-index', '2');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(deliveryPosition, 0);
});

test('hero actions leave the keyboard focus order after the hero exits', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.goto('/');
  const experience = page.locator('[data-cinematic-experience]');
  await expect(experience).toHaveAttribute('data-motion', 'cinematic');
  const hero = experience.locator('[data-hero-layer]');
  await scrollToPosition(page, (await introTransitionPosition(page, 1)) + 5);
  await expect(hero).toHaveJSProperty('inert', true);
  await expect(hero).toHaveAttribute('aria-hidden', 'true');
  await scrollToPosition(page, 0);
  await expect(hero).toHaveJSProperty('inert', false);
  await expect(hero).not.toHaveAttribute('aria-hidden', 'true');
  await expect(hero.getByRole('link', { name: /^create a gift$/i })).toBeVisible();
});

test('short landscape viewports use readable flow instead of overlapping hero controls', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  await expect(page.getByRole('heading', { name: /make a moment.*last forever/i })).toBeVisible();
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(journey.locator('h2')).toHaveText(chapterTitles);
  await expect(journey.getByRole('heading')).toHaveText(chapterTitles[0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
