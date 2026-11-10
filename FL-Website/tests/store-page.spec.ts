import { expect, test } from '@playwright/test';

test('Gift Store navigation opens at the top instead of animating from the old scroll position', async ({ page, isMobile }) => {
  await page.goto('/gifts');
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(500);
  await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }));
  const entryKey = await page.evaluate(() => history.state.key);
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'Storefront', exact: true }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
  }
  await expect(page).toHaveURL('/gifts');
  await expect.poll(() => page.evaluate(() => history.state.key)).not.toBe(entryKey);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.' })).toBeInViewport();

  await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }));
  await page.locator('#store').getByRole('link', { name: 'Custom order', exact: true }).click();
  await expect(page).toHaveURL('/custom');
  await page.goBack();
  await expect(page).toHaveURL('/gifts');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(450);

  await page.goto('/');
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'Storefront', exact: true }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
  }
  await expect(page).toHaveURL('/gifts');
  await expect(page).toHaveTitle('Digital Gift Storefront — Forever Link');
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('the storefront page uses the approved catalogue and filters', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  await expect(page).toHaveTitle('Digital Gift Storefront — Forever Link');
  const store = page.getByRole('region', { name: 'Gifts for every feeling.' });
  await store.getByRole('search').screenshot({ path: testInfo.outputPath('search-bar.png') });
  const cards = store.getByRole('article');
  const search = store.getByRole('searchbox', { name: 'Search gifts', exact: true });
  await expect(cards).toHaveCount(5);
  await search.fill('promises');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Promises I made');
  await store.getByRole('button', { name: 'Search gifts', exact: true }).click();
  await expect(search).toBeFocused();
  await expect(cards).toHaveCount(1);
  await store.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(cards).toHaveCount(5);
  await store.getByRole('button', { name: 'Anniversary', exact: true }).click();
  await search.fill('unfindable gift');
  await expect(store.getByRole('heading', { name: 'Couldn’t find the right gift?' })).toBeVisible();
  await expect(store.getByRole('link', { name: 'Create a custom gift' })).toHaveAttribute('href', '/custom');
  await store.getByRole('button', { name: 'Show all gifts' }).click();
  await expect(cards).toHaveCount(5);
  await expect(search).toHaveValue('');
  await expect(store.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await store.getByRole('button', { name: 'Anniversary', exact: true }).click();
  await expect(store.getByText('Hold Me Close', { exact: true })).toHaveCount(0);
  await expect(store.getByRole('link', { name: 'View Valentine Edition', exact: true }))
    .toHaveAttribute('href', '/gifts/valentine-edition');
  await expect(store.getByRole('link', { name: 'Custom order', exact: true })).toHaveAttribute('href', '/custom');
  await search.fill('unfindable gift');
  const prompt = store.getByRole('heading', { name: 'Couldn’t find the right gift?' }).locator('..');
  await prompt.evaluate(element => window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 240, behavior: 'instant' }));
  await prompt.screenshot({ path: testInfo.outputPath('store-empty.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await store.getByRole('link', { name: 'Create a custom gift' }).click();
  await expect(page).toHaveURL(/\/custom$/);
  expect(errors).toEqual([]);
});

test('the replacement keeps artwork controls, gift navigation and responsive sticky controls', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  const store = page.locator('#store');
  const card = store.getByRole('article').first();
  const image = card.getByRole('link', { name: 'View Melody Secret', exact: true }).locator('img');
  const original = await image.getAttribute('src');
  await card.getByRole('button', { name: 'Show Melody Secret artwork 2', exact: true }).click();
  await expect(image).not.toHaveAttribute('src', original!);
  const save = card.getByRole('button', { name: 'Save Melody Secret', exact: true });
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  const columns = await card.evaluate(element => getComputedStyle(element.parentElement!).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(isMobile ? 2 : 4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await page.screenshot({ path: `/tmp/foreverlink-storefront-${isMobile ? 'mobile' : 'desktop'}.png` });
  await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }));
  await expect.poll(async () => {
    const search = await store.getByRole('search').boundingBox();
    const header = await page.getByRole('banner').boundingBox();
    return search!.y - header!.y - header!.height;
  }).toBeCloseTo(10, 0);
  await card.getByRole('link', { name: 'View Melody Secret', exact: true }).click();
  await expect(page).toHaveURL(/\/gifts\/melody-secret$/);
  await expect(page.getByRole('heading', { name: 'Melody Secret', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
