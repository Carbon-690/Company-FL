import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

test('the footer takes a buyer to their orders and back to contact support', async ({ page, isMobile }) => {
  await setupBackendBoundary(page, { signedIn: true });
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  const orders = footer.getByRole('link', { name: 'My Orders' });
  const contact = footer.getByRole('link', { name: 'Contact Us' });
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  if (isMobile) await orders.tap();
  else await orders.click();
  await expect(page).toHaveURL('/account#orders');
  const selected = page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'My orders' });
  await expect(selected).toHaveAttribute('aria-current', 'page');
  await expect(selected).toBeInViewport();
  await page.goBack();
  await expect(orders).toBeInViewport();
  if (isMobile) await contact.tap();
  else await contact.click();
  await expect(page).toHaveURL('/help#contact-support');
  await expect(page.locator('#contact-support').getByRole('button', { name: 'Write to us' })).toBeInViewport();
});

test('Back to top returns keyboard navigation to the start of the homepage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  const back = footer.getByRole('link', { name: 'Back to top' });
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await footer.getByRole('link', { name: 'Refund Policy' }).focus();
  await page.keyboard.press('Tab');
  await expect(back).toBeFocused();
  await expect(back).toHaveCSS('outline-style', 'solid');
  await expect(back).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Forever Link home' })).toBeFocused();
});

test('footer links stay readable and reachable with narrow screens and larger text', async ({ page, isMobile }) => {
  await page.goto('/#footer');
  const footer = page.getByRole('contentinfo');
  await expect(page.locator('[data-cinematic-ready]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  await expect(footer.getByRole('link', { name: 'My Orders' })).toBeInViewport();
  for (const [width, scale] of [[320, 100], [390, 200], [640, 100], [768, 100], [1024, 200], [1440, 100]]) {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
    const issues = await footer.evaluate((root, minHeight) => {
      const links = Array.from(root.querySelectorAll('a'));
      return links.filter(link => {
        const box = link.getBoundingClientRect();
        return box.left < 0 || box.right > innerWidth || box.height < minHeight || link.scrollWidth > link.clientWidth + 1;
      }).map(link => link.textContent);
    }, isMobile ? 44 : 24);
    expect(issues, `${width}px with ${scale}% text`).toEqual([]);
    for (const item of [footer.locator('[data-gift-ribbon]'), footer.getByRole('link', { name: 'Forever Link.' })]) {
      const box = (await item.boundingBox())!;
      expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
    }
  }
});
