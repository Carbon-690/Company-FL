import type { Page } from '@playwright/test';

export async function scrollToStoryChapter(page: Page, index: number) {
  const start = page.locator('[data-story-start]');
  if (!await start.isVisible()) {
    await page.locator(`[data-story-scene][data-index="${index}"] h2`).scrollIntoViewIfNeeded();
    return;
  }
  await start.evaluate((element, chapter) => scrollTo({
    top: element.getBoundingClientRect().top + scrollY + chapter * innerHeight,
    behavior: 'instant',
  }), index);
}
