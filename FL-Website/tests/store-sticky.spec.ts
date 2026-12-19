import { expect, test } from '@playwright/test';
import { mockStoreCatalogue } from './helpers/store-catalogue';

test.beforeEach(async ({ page }) => {
  await mockStoreCatalogue(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/gifts');
  await expect(page.getByRole('searchbox', { name: 'Search gifts', exact: true })).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
});

test('the storefront header stays pinned when scrolling in either direction', async ({ page }) => {
  const header = page.locator('[data-forever-header]');
  const search = page.getByRole('search');
  const initialSearchTop = (await search.boundingBox())!.y;
  const headerHeight = (await header.boundingBox())!.height;
  const dockAt = initialSearchTop - headerHeight;

  for (const top of [dockAt + 50, dockAt + 120, dockAt + 70]) {
    await page.evaluate(async y => {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, top);
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(top, 0);
    expect((await header.boundingBox())!.y).toBeCloseTo(0, 0);
    expect((await search.boundingBox())!.y).toBeCloseTo(headerHeight + 10, 0);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  expect((await search.boundingBox())!.y).toBeCloseTo(initialSearchTop, 0);
});

test('search and filters dock together below the header and release after the collection', async ({ page }) => {
  const header = page.getByRole('banner');
  const controls = page.getByRole('search').locator('..');
  const collection = page.locator('#store');
  const controlsTop = (await controls.boundingBox())!.y;
  const headerHeight = (await header.boundingBox())!.height;

  await page.evaluate(top => window.scrollTo(0, top), controlsTop - headerHeight - 35);
  expect((await controls.boundingBox())!.y).toBeGreaterThan(headerHeight + 20);
  for (const distance of [80, 200]) {
    await page.evaluate(top => window.scrollTo(0, top), controlsTop - headerHeight + distance);
    await expect.poll(() => page.evaluate(() => {
      const header = document.querySelector('header')!.getBoundingClientRect();
      const controls = document.querySelector('[role="search"]')!.parentElement!.getBoundingClientRect();
      return controls.top - header.bottom;
    })).toBeCloseTo(0, 0);
    await expect(controls.getByRole('searchbox', { name: 'Search gifts' })).toBeVisible();
    await expect(controls.getByRole('button', { name: 'All', exact: true })).toBeVisible();
  }

  await controls.getByRole('searchbox').fill('free');
  await expect(collection.getByRole('article').first()).toContainText('Free');
  const collectionBottom = await collection.evaluate(element => element.getBoundingClientRect().bottom + window.scrollY);
  await page.evaluate(top => window.scrollTo(0, top), collectionBottom - headerHeight);
  await expect.poll(async () => (await controls.boundingBox())!.y).toBeLessThan(headerHeight - 10);
  expect((await header.boundingBox())!.y).toBeCloseTo(0, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  expect((await controls.boundingBox())!.y).toBeCloseTo(controlsTop, 0);
});

test('docked controls follow resized headers and stay behind the menu and custom order dialog', async ({ page }) => {
  const controls = page.getByRole('search').locator('..');
  for (const width of [1440, 390, 320, 768]) {
    await page.setViewportSize({ width, height: 900 });
    // Let the responsive layout, ResizeObserver and browser scroll anchoring settle.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.evaluate(() => window.scrollTo(0, 0));
    const headerHeight = (await page.getByRole('banner').boundingBox())!.height;
    const top = (await controls.boundingBox())!.y;
    await page.evaluate(value => window.scrollTo(0, value), top - headerHeight + 100);
    await expect.poll(() => page.evaluate(() => {
      const header = document.querySelector('header')!.getBoundingClientRect();
      const controls = document.querySelector('[role="search"]')!.parentElement!.getBoundingClientRect();
      return controls.top - header.bottom;
    }), `docking gap at ${width}px`).toBeCloseTo(0, 0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `page width after resizing to ${width}px`).toBe(width);
  }
  const originalScroll = await page.evaluate(() => window.scrollY);
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await expect(menu).toBeVisible();
  const menuPoint = await page.getByRole('button', { name: 'Close menu' }).boundingBox();
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'), { x: menuPoint!.x + 10, y: menuPoint!.y + 10 })).toBe('Close menu');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(originalScroll, 0);
  await page.getByRole('link', { name: 'Custom order', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create something personal?', exact: true });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: 'Custom order', exact: true })).toBeFocused();
});
