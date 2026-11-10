import { expect, test } from '@playwright/test';

test('Step 1 preserves readable hero content and controls across responsive sizes', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [496, 950], [768, 1024], [1024, 768], [1440, 1000]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const hero = page.getByRole('region', { name: /make a moment last forever/i });
    const features = hero.getByRole('list', { name: 'The Forever Link experience' });
    await expect(features.getByRole('listitem')).toHaveCount(4);
    const layout = await hero.evaluate(element => {
      const heading = element.querySelector('h1')!;
      const bounds = element.getBoundingClientRect();
      const lines = [...heading.children].map(line => {
        const range = document.createRange();
        range.selectNodeContents(line);
        return { text: line.textContent, rects: [...range.getClientRects()].map(rect => ({ left: rect.left, right: rect.right })) };
      });
      const cards = [...element.querySelectorAll('li')].map(card => card.getBoundingClientRect());
      return {
        lines,
        overflow: document.documentElement.scrollWidth > innerWidth,
        controlsFit: [...element.querySelectorAll('a')].every(link => link.getBoundingClientRect().bottom <= bounds.bottom + 1),
        featuresOverlap: cards.some((a, i) => cards.some((b, j) => j > i && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1)),
      };
    });
    expect(layout.overflow, `no horizontal overflow at ${width}px`).toBe(false);
    expect(layout.controlsFit, `all hero links remain reachable at ${width}px`).toBe(true);
    expect(layout.featuresOverlap, `feature text does not overlap at ${width}px`).toBe(false);
    expect(layout.lines.map(line => line.text)).toEqual(['Make a', 'moment last', 'forever.']);
    for (const line of layout.lines) {
      expect(line.rects, `a deliberate heading line stays intact at ${width}px`).toHaveLength(1);
      expect(line.rects[0].left).toBeGreaterThanOrEqual(0);
      expect(line.rects[0].right).toBeLessThanOrEqual(width + 1);
    }
  }
});

test('Step 1 loads local heading and interface fonts without changing the illustration', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => ({
    serif: document.fonts.check('500 56px "Forever Link Editorial"'),
    italic: document.fonts.check('italic 500 56px "Forever Link Editorial"'),
    sans: document.fonts.check('400 15px "Forever Link Interface"'),
    loaded: performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname),
  }));
  expect(fonts.serif && fonts.italic && fonts.sans).toBe(true);
  expect(fonts.loaded).toEqual(expect.arrayContaining([
    '/assets/fonts/cormorant-garamond/medium-latin.woff2',
    '/assets/fonts/cormorant-garamond/medium-italic-latin.woff2',
    '/assets/fonts/dm-sans/variable-latin.woff2',
  ]));
  const illustration = page.locator('[data-hero-art] img');
  expect(await illustration.evaluate(image => (image as HTMLImageElement).currentSrc)).toContain('/images/hero-mobile-reference-v3.webp');
  expect(await illustration.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('Step 1 keeps enlarged text readable in the existing static fallback', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 150%; }' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'static');
  expect(await page.locator('[data-hero-features]').evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return [...element.querySelectorAll('strong, [class*="featureDetail"]')].every(text => {
      const range = document.createRange();
      range.selectNodeContents(text);
      return [...range.getClientRects()].every(rect => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1);
    });
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});
