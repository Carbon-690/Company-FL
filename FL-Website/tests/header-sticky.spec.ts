import { expect, test } from '@playwright/test';

test('the hero header stays on the same paper through the story and customer reviews', async ({ page }) => {
  await page.goto('/');
  const header = page.getByRole('banner');
  const appearance = () => header.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      paper: style.backgroundColor,
      border: style.borderBottomColor,
      divider: getComputedStyle(element.firstElementChild!).boxShadow,
      top: element.getBoundingClientRect().top,
    };
  });
  const hero = await appearance();
  expect(hero.divider).not.toBe('none');
  await page.locator('[data-hero-copy]').getByRole('link', { name: 'How it works' }).click();
  const story = page.locator('[data-story-stage]');
  const next = story.getByRole('button', { name: 'Next scene' });
  await expect(next).toBeInViewport();
  for (let scene = 1; scene <= 4; scene++) {
    if (scene > 1) await next.click();
    await expect(story).toHaveAttribute('data-scene', String(scene));
    expect(await appearance()).toEqual(hero);
  }
  await header.getByRole('button', { name: 'Open menu' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeHidden();
  await expect.poll(appearance).toEqual(hero);

  const cover = page.locator('[data-cinematic-experience]');
  if (await cover.getAttribute('data-motion') === 'cinematic') {
    await page.locator('[data-reviews]').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(cover).toHaveAttribute('data-stack-complete', 'true');
    await expect.poll(appearance).toEqual(hero);
    await page.locator('#store').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect.poll(async () => (await appearance()).paper).not.toBe(hero.paper);
    await page.locator('[data-story-start]').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect.poll(appearance).toEqual(hero);
  }
});

test('home header stays visible and usable over later sections', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS('position', 'fixed');
  const alpha = await header.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(alpha).toMatch(/rgba\(/);
  await page.locator('#store').scrollIntoViewIfNeeded();
  await expect(header).toBeInViewport();
  const top = await header.evaluate(el => el.getBoundingClientRect().top);
  expect(Math.abs(top)).toBeLessThan(1);
  await header.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(header.getByRole('button', { name: 'Open menu' })).toBeFocused();
});
