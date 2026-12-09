import { expect, test, type Page } from '@playwright/test';

async function expectAtTop(page: Page, url: string | RegExp) {
  await expect(page).toHaveURL(url);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
}

async function expectFirstChapter(page: Page) {
  await expect(page).toHaveURL(/\/#discover$/);
  await expect(page.getByRole('region', { name: 'The Red Thread Journey' })).toBeInViewport();
  await expect(page.locator('[data-story-scene][data-active="true"]')).toHaveAttribute('data-index', '0');
  await expect.poll(() => page.locator('[data-story-start]').evaluate(element => Math.abs(element.getBoundingClientRect().top))).toBeLessThan(4);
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
  await expectFirstChapter(page);

  // Following the same link from the homepage footer should return to chapter one.
  await footer.getByRole('link', { name: 'How It Works', exact: true }).click();
  await expectFirstChapter(page);

  await footer.getByRole('link', { name: 'Help & Support', exact: true }).click();
  await expectAtTop(page, /\/help$/);

  await footer.getByRole('link', { name: 'Forever Link', exact: true }).click();
  await expectAtTop(page, /\/$/);

  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'About Us', exact: true }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'About Us', exact: true }).click();
  }
  await expectAtTop(page, /\/about$/);
});

test('old how-it-works links open the homepage journey', async ({ page }) => {
  await page.goto('/how-it-works');
  await expectFirstChapter(page);
});

test('the menu opens the homepage journey', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'How it works', exact: true }).click();
  await expectFirstChapter(page);
});

test('links to a specific section still reach that section', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('contentinfo').getByRole('link', { name: 'FAQs', exact: true }).click();
  await expect(page).toHaveURL(/\/help#faqs$/);
  await expect(page.locator('#faqs')).toBeInViewport();
});
