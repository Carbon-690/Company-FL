import { expect, test } from '@playwright/test';

const couple = '/images/forever-link-couple.jpeg';

test('the headline fits two lines and both hero actions are reachable at standard sizes', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [496, 950], [667, 375], [844, 390], [768, 1024], [1024, 768], [1440, 1000]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const hero = page.getByRole('region', { name: /make a moment last forever/i });
    const heading = hero.getByRole('heading', { level: 1 });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(heading.locator(':scope > span')).toHaveText(['Make a moment', 'last forever.']);
    const lines = await heading.evaluate(el => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, `headline at ${width}px`).toBe(2);
    await expect(hero.getByRole('link')).toHaveCount(2);
    for (const [name, href] of [['Create a gift', '/gifts'], ['How it works', '/#discover']]) {
      const link = hero.getByRole('link', { name, exact: true });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toBeInViewport({ ratio: 1 });
      await link.click({ trial: true });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
    await expect(hero.locator('[data-hero-art] img')).toHaveAttribute('src', couple);
  }
});

test('the hero loads its local fonts and preloads only the original couple illustration', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => ({
    serif: document.fonts.check('400 56px "Forever Link Sunset"'),
    hand: document.fonts.check('500 56px "Forever Link Hand"'),
    sans: document.fonts.check('400 15px "Forever Link Interface"'),
    loaded: performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname),
  }));
  expect(fonts.serif && fonts.hand && fonts.sans).toBe(true);
  expect(fonts.loaded).toEqual(expect.arrayContaining([
    '/assets/fonts/dm-serif-display/regular.woff2',
    '/assets/fonts/caveat/medium-latin.woff2',
    '/assets/fonts/dm-sans/variable-latin.woff2',
  ]));
  await expect(page.locator(`link[rel="preload"][as="image"][href="${couple}"]`)).toHaveCount(1);
  expect(fonts.loaded.filter(path => path === couple || path.startsWith('/images/hero-'))).toEqual([couple]);
  const illustration = page.locator('[data-hero-art] img');
  expect(await illustration.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([736, 981]);
});

test('enlarged hero copy reflows without clipping or losing the actions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 150%; }' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  const copy = page.locator('[data-hero-copy]');
  expect(await copy.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (text.nextNode()) {
      if (!text.currentNode.textContent?.trim()) continue;
      range.selectNodeContents(text.currentNode);
      for (const rect of range.getClientRects()) {
        if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1) return false;
      }
    }
    return true;
  })).toBe(true);
  await copy.getByRole('link', { name: 'Create a gift', exact: true }).click({ trial: true });
  await copy.getByRole('link', { name: 'How it works', exact: true }).click({ trial: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});
