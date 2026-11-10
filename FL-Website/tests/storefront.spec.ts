import { test, expect } from '@playwright/test';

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
  await expect(store.getByRole('link', { name: 'View Valentine Edition' })).toHaveAttribute('href', '/gifts/valentine-edition');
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
  const search = store.getByRole('searchbox', { name: 'Search gifts' });
  await search.focus();
  await expect(search).toBeFocused();
  await page.keyboard.type('soulmate');
  await expect(store.getByText('Valentine Edition')).toBeVisible();
  await expect(store.getByText('Melody Secret')).toHaveCount(0);
  await store.getByRole('link', { name: 'View Valentine Edition' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/gifts\/valentine-edition$/);
  await expect(page.getByRole('heading', { name: 'Valentine Edition' })).toBeVisible();
  await expect(page.getByText(/product page is coming soon/i)).toBeVisible();
});

test('approved cards keep their artwork controls and stick just below the home header', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#store');
  const store = page.locator('#store');
  const card = store.locator('article').first();
  const art = card.getByRole('link', { name: 'View Melody Secret', exact: true }).locator('img');
  const originalImage = await art.getAttribute('src');
  await card.getByRole('button', { name: 'Show Melody Secret artwork 2', exact: true }).click();
  await expect(art).not.toHaveAttribute('src', originalImage!);
  await card.getByRole('button', { name: 'Show Melody Secret artwork 1', exact: true }).click();
  await expect(art).toHaveAttribute('src', originalImage!);
  const save = card.getByRole('button', { name: 'Save Melody Secret', exact: true });
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await expect(card.getByText('₹69', { exact: true })).toHaveCSS('opacity', isMobile ? '1' : '0');
  await expect(card.getByText('Personalize', { exact: true })).toHaveCSS('opacity', isMobile ? '0' : '1');
  const columns = await store.locator('article').first().evaluate(el => getComputedStyle(el.parentElement!).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(isMobile ? 2 : 4);
  await store.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + 450, behavior: 'instant' }));
  await expect.poll(async () => {
    const search = await page.getByRole('search').boundingBox();
    const header = await page.getByRole('banner').boundingBox();
    return search!.y - (header!.y + header!.height);
  }).toBeCloseTo(10, 0);
});

test('every gift card opens its own placeholder from its image or body', async ({ page }) => {
  const gifts = [
    ['Melody Secret', 'melody-secret'],
    ['Valentine Edition', 'valentine-edition'],
    ['Warm of Kiss', 'warm-of-kiss'],
    ['Hold Me Close', 'hold-me-close'],
    ['Promises I made', 'promises-i-made'],
  ];
  for (const [name, slug] of gifts) {
    await page.goto('/#store');
    await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
    await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('filter', /^(none|blur\(0px\))$/);
    const card = page.getByRole('link', { name: `View ${name}` });
    await expect(card).toHaveAttribute('href', `/gifts/${slug}`);
    if (slug === 'warm-of-kiss') await page.locator('#store h3').getByRole('link', { name, exact: true }).click();
    else await card.locator('img').click();
    await expect(page).toHaveURL(new RegExp(`/gifts/${slug}$`));
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  const response = await page.goto('/gifts/not-a-gift');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Gift not found.' })).toBeVisible();
});
