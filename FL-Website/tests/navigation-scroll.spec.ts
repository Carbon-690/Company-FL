import { expect, test, type Page } from '@playwright/test';

async function expectAtTop(page: Page, url: string | RegExp) {
  await expect(page).toHaveURL(url);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await page.evaluate(() => scrollY)).toBe(0);
}

test('page links open their destination at the top', async ({ page, isMobile }) => {
  await page.goto('/about');
  const footer = page.getByRole('contentinfo');

  await footer.getByRole('link', { name: 'Custom Gifts', exact: true }).click();
  await expectAtTop(page, /\/custom$/);

  await footer.getByRole('link', { name: 'All Gifts', exact: true }).click();
  await expectAtTop(page, /\/gifts$/);

  await page.getByRole('link', { name: 'View Melody Secret', exact: true }).click();
  await expectAtTop(page, /\/gifts\/melody-secret$/);

  await footer.getByRole('link', { name: 'How It Works', exact: true }).click();
  await expectAtTop(page, /\/how-it-works$/);

  await footer.getByRole('link', { name: 'Help & Support', exact: true }).click();
  await expectAtTop(page, /\/help$/);

  await footer.getByRole('link', { name: 'ForeverLink.', exact: true }).click();
  await expectAtTop(page, /\/$/);

  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'About Us', exact: true }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'About Us', exact: true }).click();
  }
  await expectAtTop(page, /\/about$/);
});

test('links to a specific section still reach that section', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('contentinfo').getByRole('link', { name: 'FAQs', exact: true }).click();
  await expect(page).toHaveURL(/\/help#faqs$/);
  await expect(page.locator('#faqs')).toBeInViewport();
});
