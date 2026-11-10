import { expect, type Page } from '@playwright/test';

export async function selectStoryChapter(page: Page, index: number) {
  const slider = page.getByRole('slider', { name: 'Story chapter' });
  if (!await slider.isVisible()) {
    await page.locator(`[data-chapter-control="${index}"]`).click();
    return;
  }
  const start = await page.locator('[data-story-start]').evaluate(element => element.getBoundingClientRect().top + scrollY);
  const viewport = await page.evaluate(() => innerHeight);
  const settle = (chapter: number) => expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(start + chapter * viewport, 0);
  const boundary = index < 2 ? 0 : 4;
  await slider.press(boundary === 0 ? 'Home' : 'End');
  await settle(boundary);
  for (let current = boundary; current !== index;) {
    const direction = current < index ? 1 : -1;
    await slider.press(direction === 1 ? 'ArrowDown' : 'ArrowUp');
    current += direction;
    await settle(current);
  }
  await expect(slider).toHaveValue(String(index + 1));
}
