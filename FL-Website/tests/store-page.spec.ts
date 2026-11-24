import { expect, test, type Page } from '@playwright/test';
import { gifts, giftSlug } from '../app/data/gifts';

test('Gift Store navigation opens at the top instead of animating from the old scroll position', async ({ page, isMobile }) => {
  await page.goto('/gifts');
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(500);
  await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }));
  const entryKey = await page.evaluate(() => history.state.key);
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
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
  await page.getByRole('dialog', { name: 'Create something personal?' }).getByRole('link', { name: 'Continue to custom orders' }).click();
  await expect(page).toHaveURL('/custom');
  await page.goBack();
  await expect(page).toHaveURL('/gifts');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(450);

  await page.goto('/');
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gift Store', exact: true }).click();
  }
  await expect(page).toHaveURL('/gifts');
  await expect(page).toHaveTitle('Digital Gift Storefront — Forever Link');
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('custom order pill asks before leaving the store', async ({ page }, testInfo) => {
  await page.goto('/gifts');
  const pill = page.locator('#store').getByRole('link', { name: 'Custom order', exact: true });
  await pill.click();
  const dialog = page.getByRole('dialog', { name: 'Create something personal?' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL('/gifts');
  await dialog.screenshot({ path: testInfo.outputPath('custom-order-confirmation.png') });
  await dialog.getByRole('button', { name: 'Keep browsing' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(pill).toBeFocused();
  await pill.click();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await pill.click();
  await dialog.getByRole('link', { name: 'Continue to custom orders' }).click();
  await expect(page).toHaveURL('/custom');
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

async function mockStoreCatalogue(page: Page) {
  await page.route('**/functions/v1/foreverlink-api', async route => {
    if (route.request().method() !== 'POST' || route.request().postDataJSON().action !== 'catalog.list') return route.continue();
    await route.fulfill({ json: { data: {
      products: gifts.map(gift => ({
        id: gift.id, title: gift.title, slug: giftSlug(gift), published: true,
        kind: gift.price === 'Free' ? 'free' : 'paid', price_minor: gift.price === 'Free' ? 0 : 6900,
        currency: 'INR', template_key: giftSlug(gift), tagline: gift.description,
        catalog_label: gift.catalogLabel,
        image_url: gift.image, categories: gift.categories,
        cover_image: { id: gift.id + '-cover', url: gift.image, alt: gift.title },
        feature_badges: gift.features.map(label => ({ label, icon: label })),
      })),
      capabilities: { payments_enabled: false, guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: false },
    } } });
  });
}

test('an empty category keeps the filters and empty message in view', async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  const store = page.locator('#store');
  const cards = store.getByRole('article');
  const birthday = store.getByRole('button', { name: 'Birthday', exact: true });
  await expect(cards).toHaveCount(gifts.length);
  await page.evaluate(() => document.fonts.ready);
  await store.evaluate(element => {
    const bottom = element.getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo({ top: bottom - Math.min(window.innerHeight * .65, 460), behavior: 'instant' });
  });
  await birthday.scrollIntoViewIfNeeded();
  expect(await cards.first().evaluate(element => element.getBoundingClientRect().top)).toBeLessThan(0);

  await birthday.click();
  await expect(birthday).toHaveAttribute('aria-pressed', 'true');
  await expect(birthday).toBeInViewport();
  await expect(store.getByRole('heading', { name: 'Couldn’t find the right gift?' })).toBeInViewport();
  await expect(page.getByRole('contentinfo')).not.toBeInViewport();

  await store.getByRole('button', { name: 'All', exact: true }).click();
  await expect(cards).toHaveCount(gifts.length);
});

test('the replacement keeps one cover, gift navigation and responsive sticky controls', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  const store = page.locator('#store');
  const card = store.getByRole('article').first();
  const image = card.getByRole('link', { name: 'View Melody Secret', exact: true }).locator('img');
  const original = await image.getAttribute('src');
  await expect(card.getByRole('button', { name: /artwork/ })).toHaveCount(0);
  await card.getByRole('link', { name: 'View Melody Secret', exact: true }).press('ArrowRight');
  await expect(image).toHaveAttribute('src', original!);
  await expect(store.getByRole('button', { name: /^(Save|Unsave) / })).toHaveCount(0);
  await expect(card.locator('[data-product-label]')).toHaveCount(0);
  await expect(store.locator('[data-product-label="Free"]')).toHaveCount(3);
  const freeCard = store.locator('[data-gift="xxx4"]');
  await expect(freeCard.locator('[data-product-label]')).toHaveText('Free');
  await expect(freeCard.getByRole('button', { name: 'Free', exact: true })).toHaveCount(0);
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
  await expect(page.getByRole('button', { name: 'Save Melody Secret', exact: true })).toHaveCount(0);
  await page.goto('/gifts/warm-of-kiss');
  await expect(page.getByRole('heading', { name: 'Warm of Kiss', exact: true })).toBeVisible();
  await expect(page.locator('[data-product-label]')).toHaveText('Free');
  await expect(page.getByRole('button', { name: 'Save Warm of Kiss', exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
