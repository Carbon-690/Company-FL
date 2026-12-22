import { test, expect } from '@playwright/test';
import { mockStoreCatalogue } from './helpers/store-catalogue';

test.beforeEach(async ({ page }) => { await mockStoreCatalogue(page); });

test('storefront filters the catalogue and exposes honest actions', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const store = page.getByRole('region', { name: 'Gifts for every feeling.' });
  await store.getByRole('search').screenshot({ path: testInfo.outputPath('search-bar.png') });
  await expect(store.locator('article')).toHaveCount(5);
  await expect(store.getByText('Melody Secret')).toBeVisible();
  await store.getByRole('searchbox', { name: 'Search gifts' }).fill('promises');
  await expect(store.locator('article')).toHaveCount(1);
  await expect(store.getByText('Promises I made')).toBeVisible();
  await store.getByRole('button', { name: 'Anniversary', exact: true }).click();
  await store.getByRole('searchbox', { name: 'Search gifts' }).fill('unfindable gift');
  await expect(store.getByRole('heading', { name: 'Couldn’t find the right gift?' })).toBeVisible();
  await expect(store.getByRole('link', { name: 'Create a custom gift' })).toHaveAttribute('href', '/custom');
  await store.getByRole('button', { name: 'Show all gifts' }).click();
  await expect(store.locator('article')).toHaveCount(5);
  await expect(store.getByRole('searchbox', { name: 'Search gifts' })).toHaveValue('');
  await expect(store.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await store.getByRole('button', { name: 'Anniversary' }).click();
  await expect(store.getByText('Hold Me Close')).toHaveCount(0);
  await expect(store.getByText('Valentine Edition')).toBeVisible();
  await expect(store.getByRole('link', { name: 'View Valentine Edition', exact: true })).toHaveAttribute('href', '/gifts/valentine-edition');
  await expect(page.locator('#custom-invitation').getByRole('link', { name: /Explore Custom Gifts/ })).toHaveAttribute('href', '/custom');
  await expect(store.getByRole('link', { name: /Explore Custom Gifts/ })).toHaveCount(0);
  await store.getByRole('searchbox', { name: 'Search gifts' }).fill('unfindable gift');
  const prompt = store.getByRole('heading', { name: 'Couldn’t find the right gift?' }).locator('..');
  await prompt.evaluate(element => window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 240, behavior: 'instant' }));
  await prompt.screenshot({ path: testInfo.outputPath('home-empty.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await store.getByRole('link', { name: 'Create a custom gift' }).click();
  await expect(page).toHaveURL(/\/custom$/);
  expect(errors).toEqual([]);
});

test('store controls support keyboard focus and navigate to the selected gift', async ({ page }) => {
  await page.goto('/');
  const store = page.getByRole('region', { name: 'Gifts for every feeling.' });
  await expect(store.getByRole('link', { name: 'View Valentine Edition' })).toBeVisible();
  const search = store.getByRole('searchbox', { name: 'Search gifts' });
  await search.focus();
  await expect(search).toBeFocused();
  await page.keyboard.type('soulmate');
  await expect(store.getByText('Valentine Edition')).toBeVisible();
  await expect(store.getByText('Melody Secret')).toHaveCount(0);
  await store.getByRole('link', { name: 'View Valentine Edition', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/gifts\/valentine-edition$/);
  await expect(page.getByRole('heading', { name: 'Valentine Edition' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Valentine Edition preview' }).getByRole('img')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', '/personalise/valentine-edition');
  await page.goBack();
  await expect(search).toHaveValue('soulmate');
  await expect(store.getByRole('article')).toHaveCount(1);
});

test('single covers keep the price visible on focus and controls dock below the home header', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#store');
  // Let the homepage finish positioning the Store before testing a second scroll.
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  const store = page.locator('#store');
  const card = store.locator('article').first();
  const details = card.getByRole('link', { name: 'View Melody Secret', exact: true });
  await expect(details.locator('img')).toHaveCount(1);
  await details.focus();
  await expect(details).toHaveAccessibleDescription('₹69');
  await expect(card.getByText('₹69', { exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(card.getByRole('button', { name: /Preview Melody Secret/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(card.getByRole('link', { name: 'View gift details for Melody Secret' })).toBeFocused();
  await expect(store.getByRole('button', { name: /^(Save|Unsave) / })).toHaveCount(0);
  const columns = await store.locator('article').first().evaluate(el => getComputedStyle(el.parentElement!).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(isMobile ? 2 : 4);
  await store.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + 450, behavior: 'instant' }));
  await expect.poll(async () => {
    const search = await page.getByRole('search').boundingBox();
    const header = await page.getByRole('banner').boundingBox();
    return search!.y - (header!.y + header!.height);
  }).toBeCloseTo(10, 0);
});

test('every gift card opens its product page from its image or body', async ({ page }) => {
  const gifts = [
    ['Melody Secret', 'melody-secret'],
    ['Valentine Edition', 'valentine-edition'],
    ['Warm of Kiss', 'warm-of-kiss'],
    ['Hold Me Close', 'hold-me-close'],
    ['Promises I made', 'promises-i-made'],
  ];
  for (const [name, slug] of gifts) {
    await page.goto('/#store');
    await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
    await expect(page.locator('#store')).toHaveCSS('filter', 'none');
    const card = page.getByRole('link', { name: `View ${name}`, exact: true });
    await expect(card).toHaveAttribute('href', `/gifts/${slug}`);
    if (slug === 'warm-of-kiss') await card.getByRole('heading', { name, exact: true }).click();
    else await card.locator('img').click();
    await expect(page).toHaveURL(new RegExp(`/gifts/${slug}$`));
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  const response = await page.goto('/gifts/not-a-gift');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Gift not found.' })).toBeVisible();
});

test('homepage Store opens a sample in place and returns to the same ticket', async ({ page }) => {
  await page.goto('/#store');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  const preview = page.getByRole('button', { name: 'Preview Promises I made' });
  await preview.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const scroll = await page.evaluate(() => scrollY);
  await preview.click();
  const dialog = page.getByRole('dialog', { name: 'Promises I made preview' });
  await expect(dialog.frameLocator('iframe').locator('#demo-label')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close preview' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
  await expect(page).toHaveURL('/#store');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll);
});
