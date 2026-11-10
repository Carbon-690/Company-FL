import { expect, test } from '@playwright/test';

test('invitation CTA and custom section stack below the header and release together at the footer', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  await page.evaluate(() => document.fonts.ready);
  const action = page.locator('#final-invitation').getByRole('link', { name: 'Explore Gifts' });
  const custom = page.locator('#custom-invitation');
  const headerBottom = () => page.getByRole('banner').evaluate(el => el.getBoundingClientRect().bottom);
  const top = () => action.evaluate(el => el.getBoundingClientRect().top);
  const move = (y: number) => page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), y);
  const customHeight = () => custom.evaluate(el => el.getBoundingClientRect().height);
  const mobile = page.viewportSize()!.width <= 600;
  const expandedHeight = await customHeight();
  expect(expandedHeight).toBeGreaterThan(220);
  const pin = await action.evaluate(el => el.getBoundingClientRect().top + scrollY) - await headerBottom() - 24;
  await move(pin + 100);
  await expect.poll(customHeight).toBeLessThan(expandedHeight * .95);
  expect(await customHeight()).toBeGreaterThan(expandedHeight * .55);
  await move(pin + 260);
  await expect.poll(top).toBeCloseTo(await headerBottom() + 24, 0);
  await expect(custom).toHaveRole('region');
  await expect.poll(() => custom.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeCloseTo(.96, 2);
  expect(await customHeight()).toBeLessThan(expandedHeight * .6);
  if (mobile) {
    await expect.poll(() => custom.locator('h3').evaluate(el => getComputedStyle(el.parentElement!).opacity)).toBe('0');
    expect(await customHeight()).toBeLessThan(60);
    await expect(custom.getByRole('link', { name: 'Explore Custom Gifts' })).toBeVisible();
  }
  const heading = await page.locator('#invitation-heading').boundingBox();
  expect(heading!.y + heading!.height).toBeLessThanOrEqual(await headerBottom());
  const before = await custom.boundingBox();
  expect(before!.y).toBeGreaterThan(await top());
  const footerTop = await page.locator('footer').evaluate(el => el.getBoundingClientRect().top + scrollY);
  const stackBottom = await page.locator('[data-invitation-stack]').evaluate(el => el.getBoundingClientRect().bottom);
  await move(footerTop - stackBottom - 20);
  await expect.poll(top).toBeCloseTo(await headerBottom() + 24, 0);
  const held = await custom.boundingBox();
  await move(footerTop - stackBottom + 100);
  const releasedTop = await headerBottom() + 24 - 100;
  await expect.poll(async () => Math.abs(await top() - releasedTop)).toBeLessThan(2);
  expect(Math.abs((await custom.boundingBox())!.y - (held!.y - 100))).toBeLessThan(2);
  const footer = await page.locator('footer').boundingBox();
  expect((await custom.boundingBox())!.y + (await custom.boundingBox())!.height).toBeLessThanOrEqual(footer!.y + 1);
  await move(pin - 220);
  await expect.poll(customHeight).toBeCloseTo(expandedHeight, 0);
  if (mobile) await expect.poll(() => custom.locator('h3').evaluate(el => getComputedStyle(el.parentElement!).opacity)).toBe('1');
  await move(pin + 260);
  await expect.poll(top).toBeCloseTo(await headerBottom() + 24, 0);
  await action.click();
  await expect(page).toHaveURL(/#store$/);
  await move(pin + 260);
  await custom.getByRole('link', { name: 'Explore Custom Gifts' }).click();
  await expect(page).toHaveURL(/\/custom$/);
});

test('reduced motion and short screens keep the invitation in normal flow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const stack = page.locator('[data-invitation-stack]');
  const custom = page.locator('#custom-invitation');
  await expect(stack).toHaveCSS('position', 'static');
  await expect(custom).toHaveCSS('transform', 'none');
  expect(await custom.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(220);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 900, height: 320 });
  await expect(stack).toHaveCSS('position', 'static');
  await expect(custom).toHaveCSS('transform', 'none');
});
