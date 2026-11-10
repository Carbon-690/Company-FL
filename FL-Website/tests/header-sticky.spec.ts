import { expect, test } from '@playwright/test';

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
