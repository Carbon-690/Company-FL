import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { mockStoreCatalogue } from './helpers/store-catalogue';

test('About Us tells the story and lets the reader revisit the birthday wish', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await setupBackendBoundary(page);
  await page.goto('/custom');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  const navigation = page.getByRole('navigation', { name: isMobile ? 'Menu navigation' : 'Main navigation' });
  await navigation.getByRole('link', { name: 'About Us' }).click();
  await expect(page).toHaveTitle('About Forever Link | Thoughtful Digital Gifts');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveAccessibleName('A little closer, even from afar.');
  await expect(main.getByText(/We make digital gifts/)).toBeInViewport();
  await main.getByRole('link', { name: 'Our story' }).click();
  await expect(page).toHaveURL(/\/about#our-story$/);
  await expect(main.getByRole('heading', { name: /You remembered/ })).toBeInViewport();

  const read = main.getByRole('button', { name: 'Read her birthday wish' });
  const back = main.getByRole('button', { name: 'Back to the rooftop' });
  await read.scrollIntoViewIfNeeded();
  if (isMobile) await read.tap();
  else {
    await read.focus();
    await page.keyboard.press('Enter');
    await expect(back).toBeFocused();
  }
  await expect(main.getByText(/I still owe you a pink kite/)).toBeInViewport();
  await expect(back).toBeInViewport();
  await expect(main.getByRole('img', { name: /older sister/ })).toBeVisible();
  if (isMobile) await back.tap();
  else await page.keyboard.press('Space');
  await expect(read).toBeInViewport();
  await expect(main.getByRole('img', { name: /Two little sisters/ })).toBeVisible();
  await expect(main.getByText(/I still owe you a pink kite/)).toBeHidden();
  expect(errors).toEqual([]);
});

test('About Us explains access and links to support, gift privacy and both gift paths', async ({ page }) => {
  await setupBackendBoundary(page);
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  const main = page.getByRole('main');
  await expect(main).toContainText('Veer Pratap');
  await expect(main).toContainText('The gift link comes to you first');
  await expect(main).toContainText('If you set a PIN');
  for (const [label, path, target] of [
    ['Get in touch', '/help#contact-support', '#contact-title'],
    ['Gift privacy', '/privacy-policy.html#section-4', '#section-4 h2'],
    ['Plan a custom gift', '/custom', 'main h1'],
    ['Explore the Gift Store', '/gifts', 'main h1'],
  ]) {
    const link = main.getByRole('link', { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(page.locator(target)).toBeInViewport();
    if (label === 'Gift privacy') {
      await expect.poll(() => page.locator(target).evaluate(el =>
        el.getBoundingClientRect().top >= document.querySelector('header')!.getBoundingClientRect().bottom,
      )).toBe(true);
    }
    await page.goBack();
    await expect(page).toHaveURL('/about');
    await expect(link).toBeInViewport();
  }
});

test('About artwork changes with the viewport without interrupting the story', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  await page.evaluate(() => document.fonts.ready);
  const panorama = page.locator('main picture img');
  await page.getByRole('button', { name: 'Read her birthday wish' }).click();
  for (const [width, height, portrait] of [[320, 720, true], [700, 920, true], [701, 920, false], [844, 390, false], [1440, 900, false]] as const) {
    await page.setViewportSize({ width, height });
    const asset = portrait ? 'jaipur-rooftops-mobile.webp' : 'jaipur-rooftops.webp';
    await expect.poll(() => panorama.evaluate((img, name) =>
      img instanceof HTMLImageElement && img.currentSrc.endsWith(name) && img.complete && img.naturalWidth > 0, asset,
    )).toBe(true);
    await expect(page.getByRole('button', { name: 'Back to the rooftop' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBe(width);
  }
});

test('the wish stays readable without artwork and the control stays put with large text', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.route('**/assets/about/*', route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about');
  await expect(page.locator('main picture img')).toBeHidden();
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.evaluate(() => document.fonts.ready);
  const button = page.getByRole('button', { name: 'Read her birthday wish' });
  await button.scrollIntoViewIfNeeded();
  await expect(page.locator('main figure img').first()).toBeHidden();
  const y = await button.evaluate(el => el.getBoundingClientRect().top);
  await button.click();
  const back = page.getByRole('button', { name: 'Back to the rooftop' });
  await expect(page.getByText(/I still owe you a pink kite/)).toBeInViewport();
  expect(await back.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(y, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await back.click();
  await expect(button).toBeInViewport();
});
