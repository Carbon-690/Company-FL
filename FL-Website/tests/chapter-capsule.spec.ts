import { expect, test } from '@playwright/test';

test('mobile capsule follows scroll continuously through all five chapters and reverses', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#discover');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const top = await page.locator('[data-story-start]').evaluate(element => element.getBoundingClientRect().top + scrollY);
  const dot = page.locator('[data-chapter-dot]');
  for (const chapter of [0, .5, 1, 2, 3, 4, 2, 0]) {
    await page.evaluate(({ top, chapter }) => {
      document.documentElement.style.scrollSnapType = 'none';
      scrollTo({ top: top + chapter * innerHeight, behavior: 'instant' });
    }, { top, chapter });
    await expect.poll(() => dot.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m42))
      .toBeCloseTo(chapter / 4 * 30, 1);
  }
  const range = page.getByRole('slider', { name: 'Story chapter' });
  await expect(range).toHaveAttribute('aria-valuetext', 'Step 1 of 5: Feeling');
  const control = await range.boundingBox();
  expect(control!.width).toBeGreaterThanOrEqual(44);
  expect(control!.height).toBeGreaterThanOrEqual(44);
});

test('mobile capsule supports keyboard and pointer chapter selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#discover');
  const slider = page.getByRole('slider', { name: 'Story chapter' });
  await slider.press('End');
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '4');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Step 5 of 5: Connection');
  await slider.press('Home');
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '0');
  await slider.press('ArrowDown');
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '1');
  const bounds = await slider.boundingBox();
  await slider.click({ position: { x: bounds!.width / 2, y: bounds!.height - 2 } });
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '4');
});

test('capsule is hidden in static flow and desktop keeps its chapter navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#discover');
  await expect(page.getByRole('slider', { name: 'Story chapter' })).toBeHidden();
  await expect(page.locator('[data-story-scene] h2')).toHaveCount(5);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.getByRole('navigation', { name: 'Story chapters' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Story chapter' })).toBeHidden();
});
