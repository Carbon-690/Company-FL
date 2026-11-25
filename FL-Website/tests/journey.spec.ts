import { expect, test } from '@playwright/test';
import { scrollToStoryChapter } from './helpers/story-navigation';

test('hero discovery leads through the five-chapter journey to gifts', async ({ page }) => {
  await page.goto('/');
  const discoverLink = page.getByRole('link', { name: 'Scroll to discover Forever Link' });
  await expect(discoverLink).toHaveAttribute('href', '#discover');
  await discoverLink.click();
  await expect(page).toHaveURL(/\/#discover$/);

  const journey = page.getByRole('region', { name: 'The Red Thread Journey', exact: true });
  await expect(journey).toBeVisible({ timeout: 3_000 });
  await expect(journey).toHaveAttribute('id', 'discover');
  await expect(journey.getByRole('navigation', { name: 'Story chapters', includeHidden: true })).toHaveCount(0);
  const titles = [
    'Have something in heart.',
    'Discover the relevant artefact.',
    'Personalize it for you.',
    'Delivered to you.',
    'Share the QR or link to your loved one.',
  ];
  for (const [index, title] of titles.entries()) {
    await scrollToStoryChapter(page, index);
    await expect(journey.getByRole('heading', { name: title, exact: true })).toBeInViewport();
  }

  await page.locator('#final-invitation').getByRole('link', { name: /^explore gifts$/i }).click();
  await expect(page).toHaveURL(/\/gifts$/);
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.' })).toBeVisible();
});

test('enlarged text keeps chapter numbers clear of their headings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const journey = page.getByRole('region', { name: 'The Red Thread Journey', exact: true });

  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const overlaps = await journey.getByRole('listitem').evaluateAll(items => items.flatMap(item => {
      const number = item.querySelector('span[aria-hidden="true"]');
      const heading = item.querySelector('h2');
      if (!number || !heading) return ['Missing chapter number or heading'];
      return number.getBoundingClientRect().right > heading.getBoundingClientRect().left
        ? [heading.textContent] : [];
    }));
    expect(overlaps, `chapter number spacing at 200% text and ${width}px`).toEqual([]);
  }
});

test('journey stays contained and static for reduced motion at responsive widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const journey = page.getByRole('region', { name: 'The Red Thread Journey', exact: true });
  await expect(journey).toBeVisible({ timeout: 3_000 });
  await page.evaluate(() => document.fonts.ready);
  const sceneImages = journey.locator('img');
  await expect(sceneImages).toHaveCount(5);

  for (const width of [320, 375, 768, 900, 901, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const image of await sceneImages.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(element => {
        const imageElement = element as HTMLImageElement;
        return imageElement.complete && imageElement.naturalWidth > 0;
      }), { message: `scene image loads at ${width}px` }).toBe(true);
    }

    const layout = await journey.evaluate(section => {
      const sectionBounds = section.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const copy = Array.from(section.querySelectorAll('h1, h2, h3, p'));
      const escapedCopy = copy.filter(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.left < -1 || bounds.right > viewportWidth + 1
          || bounds.top < sectionBounds.top - 1 || bounds.bottom > sectionBounds.bottom + 1
          || element.scrollWidth > element.clientWidth + 1
          || element.scrollHeight > element.clientHeight + 1;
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
