import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { mockStoreCatalogue } from './helpers/store-catalogue';

async function holdCatalogue(page: Page) {
  await setupBackendBoundary(page);
  await mockStoreCatalogue(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/functions/v1/foreverlink-api', async route => {
    const request = route.request();
    if (request.method() === 'POST' && request.postDataJSON().action === 'catalog.list') await gate;
    await route.fallback();
  });
  return release;
}

test('a slow page change shows the four breathing diamonds and releases the store', async ({ page }) => {
  const release = await holdCatalogue(page);
  await page.goto('/about');
  await expect(page.locator('[data-bloom="idle"]')).toBeAttached();
  await page.getByRole('contentinfo').getByRole('link', { name: 'All Gifts' }).click();
  const loader = page.locator('[data-bloom="navigation"]');
  try {
    await expect(loader).toHaveCSS('opacity', '1');
    await expect(loader).toHaveRole('status');
    await expect(loader.locator('.bloom-progress')).toHaveCSS('opacity', '0');
    const mark = loader.locator('.bloom-mark');
    expect(await mark.evaluate(element => element.getAnimations({ subtree: true }).map(animation => {
      const { duration, delay } = animation.effect!.getTiming();
      return [duration, delay];
    }))).toEqual([[1800, 0], [1800, 150], [1800, 300], [1800, 450]]);
    const centered = await loader.evaluate(element => {
      const mark = element.querySelector('.bloom-mark')!.getBoundingClientRect();
      const name = element.querySelector('.bloom-wordmark')!.getBoundingClientRect();
      return Math.abs(mark.left + mark.right - innerWidth) < 2 && Math.abs(mark.top + name.bottom - innerHeight) < 6;
    });
    expect(centered).toBe(true);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('.site-content') === null)).toBe(true);
    const bounds = await mark.boundingBox();
    await expect(loader.locator('.bloom-progress')).toHaveCSS('opacity', '1');
    expect(await mark.boundingBox()).toEqual(bounds);
  } finally { release(); }
  await expect(page.locator('.bloom-loader')).toBeHidden();
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await search.fill('Melody');
  await expect(page.getByRole('link', { name: 'View Melody Secret' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/about');
  await expect(page.getByRole('link', { name: 'Forever Link home' })).toBeVisible();
});

test('reduced motion keeps a long private wait still and explains what is loading', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const release = await holdCatalogue(page);
  await page.goto('/personalise/melody-secret');
  const loader = page.locator('[data-bloom="page"]');
  try {
    await expect(loader).toBeVisible();
    const mark = loader.locator('.bloom-mark');
    expect(await mark.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
    expect(await loader.locator('.bloom-progress').evaluate(element => getComputedStyle(element).opacity)).toBe('1');
    await expect(loader).toContainText('Finding your gift…');
  } finally { release(); }
  await expect(loader).toHaveCount(0);
  await expect(page.getByLabel('Their name', { exact: true })).toBeVisible();
});

test('a failed script download cannot leave the public page covered', async ({ page }) => {
  await page.route('**/*', route => route.request().resourceType() === 'script' ? route.abort() : route.continue());
  await page.goto('/about', { waitUntil: 'commit' });
  const startup = page.locator('[data-bloom="startup"]');
  await expect(startup).toBeVisible();
  await expect(startup.locator('.bloom-progress')).toHaveCSS('opacity', '0');
  await expect(startup).toBeHidden();
  await page.getByRole('link', { name: 'Forever Link home' }).click({ trial: true });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a public page is immediately usable', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('[data-bloom="startup"]')).toHaveCSS('display', 'none');
    await expect(page.locator('h1')).toBeVisible();
  });
});
