import { expect, test } from '@playwright/test';
import { scrollToStoryChapter } from './helpers/story-navigation';

test('hero discovery leads through the four-chapter journey to gifts', async ({ page }) => {
  await page.goto('/');
  const discoverLink = page.locator('[data-hero-copy]').getByRole('link', { name: 'How it works', exact: true });
  await expect(discoverLink).toHaveAttribute('href', '/#discover');
  await discoverLink.click();
  await expect(page).toHaveURL(/\/#discover$/);

  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(journey).toBeVisible({ timeout: 3_000 });
  await expect(journey).toHaveAttribute('id', 'discover');
  await expect(journey.getByRole('group', { name: 'Story scenes' })).toBeVisible();
  const titles = [
    'He thinks of her.',
    'He makes it personal.',
    'The link comes to him.',
    'He shares it. She smiles.',
  ];
  for (const [index, title] of titles.entries()) {
    await scrollToStoryChapter(page, index);
    await expect(journey.getByRole('heading', { name: title, exact: true })).toBeInViewport();
  }

  await page.locator('#final-invitation').getByRole('link', { name: /^explore gifts$/i }).click();
  await expect(page).toHaveURL(/\/gifts$/);
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.' })).toBeVisible();
});

test('enlarged text keeps headings clear of the copy and drawings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#discover');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.evaluate(() => document.fonts.ready);
  const scenes = page.locator('[data-story-scene]');
  await expect(scenes).toHaveCount(4);
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const overlaps = await scenes.evaluateAll(items => items.flatMap(item => {
      const heading = item.querySelector('h2')!.getBoundingClientRect();
      const body = item.querySelector('p')!.getBoundingClientRect();
      const drawing = item.querySelector('figure')!.getBoundingClientRect();
      return heading.bottom > body.top || body.bottom > drawing.top || item.scrollWidth > item.clientWidth + 1
        ? [item.querySelector('h2')!.textContent] : [];
    }));
    expect(overlaps, `scene spacing at 200% text and ${width}px`).toEqual([]);
  }
});

test('journey stays contained and static for reduced motion at responsive widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const journey = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(journey).toBeVisible({ timeout: 3_000 });
  await page.evaluate(() => document.fonts.ready);
  const artwork = journey.locator('[data-scene-art]');
  await expect(artwork).toHaveCount(4);

  for (const width of [320, 375, 768, 900, 901, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (let i = 0; i < 4; i++) {
      await journey.locator('button[aria-pressed]').nth(i).click();
      await expect(artwork.nth(i)).toBeVisible();
      await expect.poll(() => artwork.nth(i).locator('img[alt]:not([alt=""])').evaluateAll(images =>
        images.length === 2 && images.every(image => (image as HTMLImageElement).naturalWidth > 0),
      ), { message: `both drawings load at ${width}px` }).toBe(true);
    }

    const layout = await journey.evaluate(section => {
      const sectionBounds = section.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const copy = Array.from(section.querySelectorAll('h1, h2, h3, p'));
      const escapedCopy = copy.filter(element => {
        // The italic type extends past the heading's line box. Check actual
        // text bounds against the scene and the paragraph that follows it.
        const text = document.createRange();
        text.selectNodeContents(element);
        const bounds = text.getBoundingClientRect();
        const next = element.nextElementSibling?.getBoundingClientRect();
        return bounds.left < -1 || bounds.right > viewportWidth + 1
          || bounds.top < sectionBounds.top - 1 || bounds.bottom > sectionBounds.bottom + 1
          || element.scrollWidth > element.clientWidth + 1
          || (next && bounds.bottom > next.top + 1)
          || (getComputedStyle(element).overflowY !== 'visible' && element.scrollHeight > element.clientHeight + 1);
      }).map(element => element.textContent?.trim());
      return {
        documentOverflows: document.documentElement.scrollWidth > viewportWidth,
        sectionOverflows: sectionBounds.left < -1 || sectionBounds.right > viewportWidth + 1,
        escapedCopy,
        runningAnimations: section.getAnimations({ subtree: true })
          .filter(animation => animation.playState === 'running').length,
      };
    });
    expect(layout.documentOverflows, `document containment at ${width}px`).toBe(false);
    expect(layout.sectionOverflows, `journey containment at ${width}px`).toBe(false);
    expect(layout.escapedCopy, `readable copy containment at ${width}px`).toEqual([]);
    expect(layout.runningAnimations, `static reduced-motion journey at ${width}px`).toBe(0);
  }
});
