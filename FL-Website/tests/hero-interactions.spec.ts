import { expect, test } from '@playwright/test';

test('hero retains its original artwork movement and dissolve while scrolling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  const styles = () => page.locator('[data-hero-art]').evaluate(el => [el, el.querySelector('picture')!, el.querySelector('img')!, el.closest('[data-hero-layer]')!].map(node => ({ transform: getComputedStyle(node).transform, opacity: getComputedStyle(node).opacity })));
  const before = await styles();
  await page.evaluate(() => { document.documentElement.style.scrollSnapType = 'none'; window.scrollTo(0, innerHeight * .5); });
  await page.waitForTimeout(100);
  const during = await styles();
  expect(during[0].transform).not.toBe(before[0].transform);
  expect(Number(during[3].opacity)).toBeLessThan(Number(before[3].opacity));
});

test('hero motion is enhanced without hiding content when scripting or motion is disabled', async ({ browser, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-hero-features] li')).toHaveCount(4);
  expect(await page.locator('[data-hero-features] li').evaluateAll(items => items.every(item => getComputedStyle(item).opacity === '1'))).toBe(true);
  expect(await page.locator('[data-hero-art]').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const noScript = await context.newPage();
  await noScript.goto('/');
  await expect(noScript.getByRole('heading', { name: /make a moment last forever/i })).toBeVisible();
  expect(await noScript.locator('[data-hero-features] li').evaluateAll(items => items.every(item => getComputedStyle(item).opacity === '1'))).toBe(true);
  await context.close();
});

test('primary CTA responds to a hover without changing its destination', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'Hover feedback applies to hover-capable devices');
  await page.goto('/');
  const primary = page.getByRole('link', { name: 'CREATE A GIFT' });
  await page.waitForTimeout(1200);
  await primary.hover();
  await expect.poll(() => primary.evaluate(el => getComputedStyle(el).transform)).not.toBe('none');
  await expect(primary).toHaveAttribute('href', '/gifts');
});
