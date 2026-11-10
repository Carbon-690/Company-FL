import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test.describe(`touch storefront ${viewport.width}px`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('slow and fast scrolling move the clear storefront with the document', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('[data-spatial-sequence]')).not.toHaveAttribute('data-spatial-motion', 'pending');
      const store = page.locator('#store');
      const top = await store.evaluate(el => el.getBoundingClientRect().top + scrollY);
      await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), top - 200);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(top - 200, 0);
      await expect.poll(() => store.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(viewport.width, 0);
      await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('opacity', '1');
      await expect(page.locator('#store-heading')).toBeInViewport();

      // Both small drags and larger movements must move content one-for-one,
      // including reversing out of the store toward reviews.
      for (const offset of [-160, -120, 120, 400, 100, -200]) {
        const beforeY = await page.evaluate(() => scrollY);
        const beforeTop = await store.evaluate(el => el.getBoundingClientRect().top);
        await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), top + offset);
        await expect.poll(() => store.evaluate(el => el.getBoundingClientRect().top))
          .toBeCloseTo(beforeTop - (top + offset - beforeY), 0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    });

    test('store links and filtering remain usable after touch scrolling', async ({ page }) => {
      await page.goto('/#store');
      const search = page.getByRole('searchbox', { name: 'Search gifts' });
      await expect(search).toBeInViewport();
      await search.fill('melody');
      await expect(page.locator('#store article')).toHaveCount(1);
      await page.getByRole('link', { name: 'View Melody Secret', exact: true }).click();
      await expect(page).toHaveURL(/\/gifts\/melody-secret$/);
      await page.goBack();
      await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('opacity', '1');
    });

    test('mobile browser chrome changing height does not move the storefront', async ({ page }) => {
      await page.goto('/#store');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
      const store = page.locator('#store');
      const top = await store.evaluate(el => el.getBoundingClientRect().top + scrollY);
      // Mobile toolbar expansion changes innerHeight while CSS small-viewport
      // units stay constant. Emulate that separately from device rotation.
      await page.evaluate(() => {
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: innerHeight + 70 });
        dispatchEvent(new Event('resize'));
      });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await store.evaluate(el => el.getBoundingClientRect().top + scrollY)).toBeCloseTo(top, 0);
    });
  });
}
