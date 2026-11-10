import { test, expect } from '@playwright/test';

test('custom page explains the human process and answers pricing questions', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/custom');
  await expect(page).toHaveTitle('Custom Artefact — Forever Link');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('their own little world');
  await page.getByRole('link', { name: 'See how it works' }).click();
  await expect(page).toHaveURL(/#custom-process$/);
  await expect(page.getByRole('heading', { name: 'Agree the details' })).toBeVisible();
  const question = page.getByText('How much does a custom gift cost?', { exact: true });
  await question.click();
  await expect(page.getByText(/Every idea is quoted individually/)).toBeVisible();
  await question.click();
  await expect(page.getByText(/Every idea is quoted individually/)).toBeHidden();
  expect(errors).toEqual([]);
});

test('custom page fits small screens and its artwork loads', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/custom');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px width`).toBe(width);
    const phrase = await page.locator('h1 em').boundingBox();
    expect(phrase!.x, `headline left at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(phrase!.x + phrase!.width, `headline right at ${width}px`).toBeLessThanOrEqual(width);
    await expect(page.getByRole('heading', { name: 'Agree the details' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'From a little idea to their favourite feeling.' })).toContainText('scope, price, timing and revisions');
    const hero = page.getByRole('img', { name: /A personal digital story/ });
    await expect(hero).toBeVisible();
    expect(await hero.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});
