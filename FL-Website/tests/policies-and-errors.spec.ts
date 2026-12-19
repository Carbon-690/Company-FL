import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

async function expectSection(page: Page, number: number) {
  const section = page.locator(`#section-${number}`);
  await expect(page).toHaveURL(new RegExp(`#section-${number}$`));
  await expect.poll(() => section.evaluate(node => {
    const top = node.querySelector('h2')!.getBoundingClientRect().top;
    const header = document.querySelector('[data-forever-header]')!.getBoundingClientRect();
    const menu = document.querySelector('.legal-index summary')!.getBoundingClientRect();
    return top >= Math.max(header.bottom, menu.bottom) && top < innerHeight;
  })).toBe(true);
  const bar = page.locator('.legal-index summary');
  if (await bar.isVisible()) await expect(bar).toContainText(`${number} /`);
  else await expect(page.locator('.legal-index [aria-current]:visible')).toHaveAttribute('href', new RegExp(`#section-${number}$`));
}

test('readers can follow a refund clause, return and reach support from the footer', async ({ page, isMobile }) => {
  await setupBackendBoundary(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/help');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Refund Policy' }).click();
  const index = page.getByRole('navigation', { name: 'Refund Policy sections' });
  const summary = index.locator('summary');
  await expect(index.locator('[aria-current]').first()).toBeAttached();
  if (isMobile) {
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(index.getByRole('link').first()).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(index.getByRole('link').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(summary).toBeFocused();
    await expect(index.getByRole('link')).toHaveCount(0);
  }
  for (const [label, number] of [['Missing or faulty gifts', 4], ['Requesting a refund', 6]] as const) {
    const link = index.getByRole('link', { name: label });
    if (isMobile) {
      await summary.tap();
      await link.tap();
      await expect(summary).toContainText('Refund Policy');
      await expect(index.locator('details')).not.toHaveAttribute('open');
    } else {
      await link.focus();
      await page.keyboard.press('Enter');
    }
    await expectSection(page, number);
    await expect(page.locator(`#section-${number}`)).toBeFocused();
  }
  await page.goBack();
  await expectSection(page, 4);
  await page.goForward();
  await expectSection(page, 6);
  await page.locator('#section-6').getByRole('link', { name: 'Help & Support' }).click();
  await expect(page).toHaveURL('/help');
});

test('each policy has a complete index, contact links, date, and a single shared footer', async ({ page, isMobile }) => {
  await setupBackendBoundary(page);
  await page.goto('/privacy-policy.html');
  const picker = page.getByRole('navigation', { name: 'Choose a policy' });
  for (const [name, count] of [['Privacy Policy', 10], ['Terms & Conditions', 11], ['Refund Policy', 8]] as const) {
    const choice = picker.getByRole('link', { name });
    if (name !== 'Privacy Policy') await choice.click();
    await expect(choice).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('h1')).toHaveAccessibleName(name + '.');
    await expect(page.locator('time')).toHaveText('16 November 2026');
    const index = page.getByRole('navigation', { name: name + ' sections' });
    await expect(index.locator('[aria-current]').first()).toBeAttached();
    if (isMobile) await index.locator('summary').tap();
    const links = index.getByRole('link');
    await expect(links).toHaveCount(count);
    const hrefs = await links.evaluateAll(items => items.map(item => (item as HTMLAnchorElement).hash));
    expect(hrefs).toEqual(await page.locator('article section').evaluateAll(items => items.map(item => '#' + item.id)));
    await links.last().click();
    await expectSection(page, count);
    await expect(page.getByRole('link', { name: 'foreverlink.support@gmail.com' })).toHaveAttribute('href', 'mailto:foreverlink.support@gmail.com');
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
    await page.getByRole('link', { name: 'Back to top' }).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  }
});

test('deep links and large text clear the reader controls on both sides of the breakpoint', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/privacy-policy.html#section-4');
  await expectSection(page, 4);
  for (const [width, height, size] of [[929, 720, 100], [928, 720, 100], [844, 390, 100], [320, 720, 100], [390, 844, 200]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(scale => { document.documentElement.style.fontSize = scale + '%'; }, size);
    await page.locator('#section-4').evaluate(element => element.scrollIntoView());
    await expectSection(page, 4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('a missing page has its own 404 and a working route to help', async ({ page }) => {
  await setupBackendBoundary(page);
  const response = await page.goto('/page-that-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found.');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByRole('link', { name: 'Explore digital gifts' })).toHaveAttribute('href', '/gifts');
  await expect(page.getByRole('link', { name: 'Return home' })).toHaveAttribute('href', '/');
  await page.getByRole('link', { name: 'Help & Support' }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('a malformed gift link is a missing product, not a server failure', async ({ page }) => {
  await setupBackendBoundary(page);
  const response = await page.goto('/gifts/missing%');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Gift not found.');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('an unavailable catalogue can be retried on the same personalisation URL', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.route('**/functions/v1/foreverlink-api', route =>
    route.fulfill({ status: 503, json: { error: { message: 'Fixture service detail' } } }), { times: 1 });
  await page.goto('/personalise/retired-gift');
  await expect(page.locator('main')).toContainText('The catalogue is temporarily unavailable.');
  await expect(page.locator('main')).not.toContainText('Fixture service detail');
  await expect(page.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/help#contact-support');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveURL('/personalise/retired-gift');
  await expect(page.locator('h1')).toHaveText('This gift is unavailable.');
  await expect(page.getByRole('link', { name: 'Back to gifts' })).toHaveAttribute('href', '/gifts');
});

test('a page failure still offers help and retries without repeating the fault', async ({ page }) => {
  await setupBackendBoundary(page);
  // Simulate an unexpected component failure before the app header is ready.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('simulate-failure')) return;
    sessionStorage.setItem('simulate-failure', 'done');
    window.ResizeObserver = class extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        throw new Error('Fixture render exception');
      }
    };
  });
  await page.goto('/help');
  await expect(page.locator('h1')).toHaveText('Something went wrong.');
  await expect(page).toHaveTitle('Something went wrong | Forever Link');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Fixture render exception');
  await expect(page.getByRole('link', { name: 'contact us' })).toHaveAttribute('href', '/help#contact-support');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
});
