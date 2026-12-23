import { expect, test } from '@playwright/test';
import { gifts } from '../app/data/gifts';
import { mockStoreCatalogue } from './helpers/store-catalogue';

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
  // The router commits the new history key before its scroll effect runs.
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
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
  await expect(page).toHaveTitle('Personalized Digital Gift Store | Forever Link');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('custom order link asks before leaving the store', async ({ page }, testInfo) => {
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
  await mockStoreCatalogue(page);
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  await expect(page).toHaveTitle('Personalized Digital Gift Store | Forever Link');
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

test('Free filters by price and search handles punctuation in gift names', async ({ page }, info) => {
  const sorry = { ...gifts[0], id: 'sorry', slug: 'im-sorry-for-her', title: 'I’m Sorry — For Her' };
  await mockStoreCatalogue(page, { items: [...gifts, sorry] });
  await page.goto('/gifts');
  const store = page.locator('#store');
  const cards = store.getByRole('article');
  const search = store.getByRole('searchbox');
  await expect(cards).toHaveCount(gifts.length + 1);
  await store.getByRole('button', { name: 'Free', exact: true }).click();
  await expect(cards).toHaveCount(3);
  await expect(cards.filter({ hasText: 'Free' })).toHaveCount(3);
  await expect(store.getByRole('button', { name: 'Sorry', exact: true })).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({ path: info.outputPath('filtered.png'), animations: 'disabled' });
  await search.fill('hold-me-close');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Hold Me Close');
  await store.getByRole('button', { name: 'All', exact: true }).click();
  for (const term of ["I'm sorry", 'im-sorry-for-her', 'I’m Sorry']) {
    await search.fill(term);
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText(sorry.title);
  }
});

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

test('the gift store keeps one cover, gift navigation and responsive sticky controls', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  const store = page.locator('#store');
  await expect(store.getByRole('article')).toHaveCount(gifts.length);
  const card = store.locator('[data-gift="xxx2"]');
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
  await expect(page.getByRole('region', { name: 'Warm of Kiss', exact: true }).getByText('Free', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Warm of Kiss', exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('enlarged text keeps the search and every occasion usable on narrow phones', async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/gifts');
  const store = page.locator('#store');
  const search = store.getByRole('searchbox');
  const cards = store.getByRole('article');
  await expect(cards).toHaveCount(gifts.length);
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '150%';
    await document.fonts.ready;
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await search.evaluate(input => input.clientWidth)).toBeGreaterThan(100);
  const portraits = store.locator('[data-portrait]');
  await expect(portraits).toHaveCount(2);
  for (const portrait of await portraits.all()) {
    await expect(portrait).toBeInViewport({ ratio: 1 });
  }
  const sorry = store.getByRole('button', { name: 'Sorry' });
  await sorry.click();
  await expect(sorry).toHaveAttribute('aria-pressed', 'true');
  // The native scroll position rounds to the nearest CSS pixel.
  await expect(sorry).toBeInViewport({ ratio: .98 });
  await search.fill('promises');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Promises I made');
  await store.getByRole('button', { name: 'Clear search' }).click();
  await expect(search).toBeFocused();
  await store.getByRole('button', { name: 'All', exact: true }).click();
  await expect(cards).toHaveCount(gifts.length);
});

test('a shopper can compare free anniversary gifts and come back to the same selection', async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  await page.locator('[data-hero-copy]').getByRole('link', { name: 'Create a gift' }).click();
  await expect(page).toHaveURL('/gifts');
  const store = page.locator('#store');
  await expect(store.getByRole('article')).toHaveCount(gifts.length);
  const anniversary = store.getByRole('button', { name: 'Anniversary' });
  const search = store.getByRole('searchbox');
  await anniversary.click();
  await expect(anniversary).toHaveAttribute('aria-pressed', 'true');
  await search.fill('free photos');
  await expect(store.getByRole('article')).toHaveCount(2);
  const gift = store.getByRole('link', { name: 'View Warm of Kiss', exact: true });
  await expect(gift).toHaveAccessibleDescription('Free');
  await expect(gift.getByText('Free', { exact: true })).toBeInViewport();
  await gift.getByRole('heading', { name: 'Warm of Kiss' }).click();
  await expect(page).toHaveURL('/gifts/warm-of-kiss');
  await expect(page.getByRole('heading', { name: 'Warm of Kiss', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/gifts');
  await expect(anniversary).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('free photos');
  await expect(store.getByRole('article')).toHaveCount(2);
  await search.fill('no such gift');
  await store.getByRole('button', { name: 'Show all gifts' }).click();
  await expect(store.getByRole('button', { name: 'All', exact: true })).toBeFocused();
  await expect(store.getByRole('article')).toHaveCount(gifts.length);
  await expect(store.getByRole('link', { name: 'Request custom order' })).toHaveAttribute('href', '/custom');
});

test('ticket cards preview in place and open the product page before personalization', async ({ page, context }) => {
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  await expect(page.locator('#store article')).toHaveCount(gifts.length);
  const card = page.locator('[data-gift="xxx2"]');
  const preview = card.getByRole('button', { name: /Preview Melody Secret/ });
  const personalize = card.getByRole('link', { name: 'View gift details for Melody Secret' });
  await expect(card.locator('img')).toHaveAttribute('src', '/assets/store/tickets/melody-secret.webp');
  await expect(card).toContainText('Send a song only they’ll understand.');
  await expect(personalize).toHaveAccessibleDescription('₹69');
  await expect(preview).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(page.locator('iframe[title="Melody Secret"]')).toHaveCount(0);
  await preview.click();
  const dialog = page.getByRole('dialog', { name: 'Melody Secret preview' });
  await expect(dialog).toBeVisible();
  await expect(dialog.frameLocator('iframe').getByText('Tap to Open')).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Close preview' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
  await expect(page).toHaveURL('/gifts');
  await personalize.click();
  await expect(page).toHaveURL('/gifts/melody-secret');
  await page.getByRole('link', { name: 'Personalise this gift' }).click();
  await expect(page).toHaveURL('/personalise/melody-secret');
  await expect(page.locator('#recipient')).toBeEditable();
});

test('narrow tickets keep both actions accessible without overlapping', async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.goto('/gifts');
  const card = page.locator('[data-gift="xxx1"]');
  const preview = card.getByRole('button', { name: /Preview Valentine Edition/ });
  const personalize = card.getByRole('link', { name: 'View gift details for Valentine Edition' });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const icons = card.locator('[role="img"]');
    await expect(icons).toHaveCount(4);
    await expect(icons.first()).toHaveAttribute('aria-label', 'Love');
    await expect(icons.first()).toBeVisible({ visible: width < 768 });
    await expect(preview.locator('svg')).toBeVisible();
    await expect(preview.getByText('Preview', { exact: true })).toBeVisible({ visible: width >= 768 });
    await expect(personalize).toBeVisible();
    const [left, right] = await Promise.all([preview.boundingBox(), personalize.boundingBox()]);
    expect(left!.x + left!.width).toBeLessThan(right!.x);
    if (width <= 390) expect(Math.min(left!.height, right!.height)).toBeGreaterThanOrEqual(44);
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test('a missing demo and unavailable ticket art still leave a usable gift', async ({ page }) => {
  await mockStoreCatalogue(page, { demos: false });
  await page.route('**/assets/store/tickets/melody-secret.webp', route => route.abort());
  await page.goto('/gifts');
  const card = page.locator('[data-gift="xxx2"]');
  await expect(card.locator('img')).toHaveAttribute('src', '/assets/store/gift-2-ivory-v2.webp');
  await expect(card.getByRole('button', { name: /Preview/ })).toHaveCount(0);
  await expect(card.getByRole('link', { name: 'View Melody Secret', exact: true })).toHaveAttribute('href', '/gifts/melody-secret');
  await expect(card.getByRole('link', { name: 'View gift details for Melody Secret' })).toHaveAttribute('href', '/gifts/melody-secret');
});

test('preview keeps playback, search and scroll position across resizing and dismissal', async ({ page, isMobile }) => {
  await mockStoreCatalogue(page);
  await page.goto('/gifts');
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await expect(page.locator('#store article')).toHaveCount(gifts.length);
  await search.fill('hold me close');
  await expect(page.locator('#store article')).toHaveCount(1);
  const preview = page.getByRole('button', { name: 'Preview Hold Me Close' });
  await preview.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  await preview.click();
  const dialog = page.getByRole('dialog', { name: 'Hold Me Close preview' });
  const frame = dialog.frameLocator('iframe');
  const music = frame.locator('#bg-music');
  await expect(dialog.getByRole('status')).toHaveCount(0);
  await dialog.evaluate(async el => { await Promise.all(el.getAnimations().map(animation => animation.finished)); });
  const start = frame.locator('#start-btn');
  await start.evaluate(async el => { await el.ownerDocument.fonts.ready; });
  const frameWidth = await dialog.locator('iframe').evaluate(el => el.clientWidth);
  expect(await start.evaluate(() => innerWidth)).toBe(frameWidth);
  if (isMobile) await start.tap();
  else await start.click();
  await expect(start).toBeHidden();
  await expect.poll(() => music.evaluate(audio => (audio as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
  const desktop = dialog.getByRole('button', { name: 'Desktop' });
  const phone = dialog.getByRole('button', { name: 'Phone' });
  if (!isMobile) {
    await expect(desktop).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => dialog.evaluate(el => el.clientWidth)).toBeGreaterThan(700);
    await phone.click();
    await expect(phone).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => dialog.evaluate(el => el.clientWidth)).toBe(440);
    await desktop.click();
    await expect.poll(() => dialog.evaluate(el => el.clientWidth)).toBeGreaterThan(700);
    await expect(music).toHaveJSProperty('paused', false);
    await frame.locator('#music-toggle').focus();
  } else {
    await expect(phone).toBeHidden();
    await expect(dialog).toBeInViewport({ ratio: 0.99 });
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
  await expect(search).toHaveValue('hold me close');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll);
  await preview.click();
  await expect(frame.locator('#start-btn')).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
});

test('a failed sample can be retried inside the same frame', async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.route('**/gift-previews/hold-me-close/gift-loader.js*', route => route.fulfill({
    contentType: 'text/javascript',
    body: "export function loadRecipientGift() { parent.postMessage('store-demo:error', '*'); }",
  }), { times: 1 });
  await page.goto('/gifts');
  await page.getByRole('button', { name: 'Preview Hold Me Close' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hold Me Close preview' });
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(dialog.frameLocator('iframe').locator('#start-btn')).toBeVisible();
  await page.mouse.click(3, 3);
  await expect(dialog).toHaveCount(0);
});
