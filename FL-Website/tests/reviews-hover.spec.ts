import { expect, test } from '@playwright/test';
import { openReviews } from './helpers/featured-reviews';

test('hover slows only the row under the pointer and the pause control stops both', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Mouse interaction.');
  await page.setViewportSize({ width: 1440, height: 900 });
  const section = await openReviews(page);
  const rows = section.locator('[data-review-row]');
  await expect(rows).toHaveCount(2);
  await page.mouse.wheel(0, 80);
  await expect(section.locator('[data-reviews-revealed]')).toHaveCSS('opacity', '1');

  const playback = () => rows.evaluateAll(elements => elements.map(row => {
    const animation = row.querySelector('[data-review-card]')!.getAnimations()[0];
    return [animation.playState, animation.playbackRate];
  }));
  await expect.poll(playback).toEqual([['running', 1], ['running', 1]]);
  for (const index of [0, 1]) {
    const note = rows.nth(index).getByRole('article').nth(1);
    const bounds = (await note.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await expect.poll(playback).toEqual(index === 0 ? [['running', .22], ['running', 1]] : [['running', 1], ['running', .22]]);
    await expect(note).toHaveCSS('filter', 'none');
  }
  await page.mouse.move(30, 140);
  await expect.poll(playback).toEqual([['running', 1], ['running', 1]]);

  await section.getByRole('button', { name: 'Pause reviews' }).click();
  await expect.poll(playback).toEqual([['paused', 1], ['paused', 1]]);
  await section.getByRole('button', { name: 'Play reviews' }).click();
  await expect.poll(playback).toEqual([['running', 1], ['running', 1]]);
});
