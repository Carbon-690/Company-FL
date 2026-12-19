import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

const primary = ['Home', 'Gift Store', 'Custom Orders', 'About Us'];
const drawerPrimary = ['Home', 'Gift Store', 'Custom Order', 'About Us'];
const groups = (menu: import('@playwright/test').Locator) => menu.getByRole('navigation', { name: 'Menu navigation' }).evaluate(nav =>
  Array.from(nav.children, group => Array.from(group.children, item => item.textContent!.trim())));

test('homepage navigation is shared across the website', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let baseline: { logoFont: string; logoSize: string; navFont: string; height: number } | undefined;
  for (const path of ['/', '/gifts', '/gifts/melody-secret', '/custom', '/about', '/help']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('[data-forever-header] > header');
    const nav = header.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav, path).toBeVisible();
    for (const label of primary) await expect(nav.getByRole('link', { name: label, exact: true }), path).toBeVisible();
    await expect(nav.getByText('Waitlists', { exact: true }), path).toBeVisible();
    await expect(header.getByRole('button', { name: 'Your account — sign in' }), path).toBeVisible();
    await expect(header.getByRole('button', { name: 'Open menu' }), path).toBeVisible();
    await expect(header.getByRole('link', { name: 'Search gifts' }), path).toHaveCount(0);
    const appearance = await header.evaluate(element => {
      const logo = element.querySelector('a[aria-label="Forever Link home"]')!;
      const navElement = element.querySelector('nav')!;
      return { logoFont: getComputedStyle(logo).fontFamily, logoSize: getComputedStyle(logo).fontSize, navFont: getComputedStyle(navElement).fontFamily, height: element.getBoundingClientRect().height };
    });
    baseline ??= appearance;
    expect(appearance, path).toEqual(baseline);
  }
  const details = page.getByRole('navigation', { name: 'Main navigation' }).locator('details');
  const waitlists = details.getByText('Waitlists', { exact: true });
  await waitlists.click();
  const originalUrl = page.url();
  for (const label of ['Creator Waitlist', 'Developer Waitlist']) {
    const item = details.getByText(label, { exact: false });
    await expect(item).toBeVisible();
    await expect(item).not.toHaveAttribute('href');
    await item.click();
    await expect(page).toHaveURL(originalUrl);
  }
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(details).not.toHaveAttribute('open');
  await page.getByRole('button', { name: 'Close menu' }).click();
  await waitlists.click();
  await page.locator('main').click({ position: { x: 10, y: 100 } });
  await expect(details).not.toHaveAttribute('open');
});

test('the menu coordinates with the space available in the header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const header = page.getByRole('banner');
  const main = header.getByRole('navigation', { name: 'Main navigation' });
  for (const label of primary) await expect(main.getByRole('link', { name: label, exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(main.getByRole('link', { name: 'How it works', exact: true })).toHaveCount(0);
  await header.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  for (const label of drawerPrimary) await expect(menu.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: label, exact: true })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(menu.getByText('FL Ecosystem')).toBeVisible();
  await expect(menu.getByText('Help & Support')).toBeVisible();
  await expect(menu.locator('#site-menu').getByText('Coming soon', { exact: true })).toBeVisible();
  await expect(menu.getByRole('link', { name: /FL Ecosystem/ })).toHaveCount(0);
  await expect(menu.locator('header').getByRole('button', { name: /sign in/i })).toHaveCount(0);
  expect(await groups(menu)).toEqual([['Sign in', 'Help & Support']]);
  await page.setViewportSize({ width: 390, height: 844 });
  const menuNav = menu.getByRole('navigation', { name: 'Menu navigation' });
  for (const label of drawerPrimary) await expect(menuNav.getByRole('link', { name: label, exact: true })).toBeVisible();
  await expect(menuNav.getByRole('link', { name: 'How it works', exact: true })).toBeVisible();
  await expect(menuNav.getByRole('link', { name: 'Custom Order' })).toHaveAttribute('href', '/custom');
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
  await expect(menu.locator('header').getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(menuNav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  expect(await groups(menu)).toEqual([['Home', 'Gift Store', 'Custom Order'], ['How it works', 'About Us', 'Help & Support']]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(menuNav.getByRole('link', { name: 'About Us' })).toHaveAttribute('aria-current', 'page');
  await menuNav.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about');
  const home = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home', exact: true });
  await expect(home).not.toHaveAttribute('aria-current', 'page');
  await home.click();
  await expect(page).toHaveURL('/');
});

test('sign in opens Google and email authentication from the menu', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  await page.getByRole('dialog', { name: 'Site menu' }).getByRole('button', { name: 'Sign in', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await expect(dialog.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Continue with email', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('signed-in menu presents the requested account entries at each width', async ({ page }) => {
  await setupBackendBoundary(page, { signedIn: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('banner').getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await expect(menu.getByText('My Dashboard')).toBeVisible();
  await expect(menu.getByText('Manage Account')).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'My Dashboard' })).toHaveAttribute('href', '/account');
  expect(await groups(menu)).toEqual([['My Dashboard', 'Help & Support']]);
  await expect(menu.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu.getByText('Manage Account')).toBeVisible();
  expect(await groups(menu)).toEqual([['Home', 'Gift Store', 'Custom Order'], ['My Dashboard', 'Manage Account', 'How it works', 'About Us', 'Help & Support']]);
  await menu.getByRole('link', { name: 'Manage Account' }).click();
  await expect(page).toHaveURL('/account#account-settings');
  await expect(page.getByRole('region', { name: 'Personal details' })).toBeVisible();
});

test('collapsed navigation creates no horizontal overflow on inner pages', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/custom');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
});

test('the header account control opens the original account panel and restores focus', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const header = page.getByRole('banner');
    const account = header.getByRole('button', { name: 'Your account — sign in' });
    await expect(account).toBeVisible();
    await expect(header.getByRole('button', { name: 'Open menu' })).toBeVisible();
    await account.click();
    const dialog = page.getByRole('dialog', { name: 'Your account' });
    await expect(dialog.getByRole('heading', { name: 'Your moments, all together.' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /My dashboard/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Account settings/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /My orders/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(account).toBeFocused();
  }
});

test('desktop postcard dismisses on the backdrop and opens support from the card', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 840 });
  await page.goto('/about');
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: 'instant' }));
  const before = await page.evaluate(() => window.scrollY);
  const trigger = page.getByRole('button', { name: 'Open menu' });
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await trigger.click();
  const paper = menu.locator('#site-menu');
  await expect(paper).toBeInViewport();
  await expect.poll(() => paper.evaluate(card => card.getBoundingClientRect().left)).toBeGreaterThan(800);
  await page.mouse.click(40, 210);
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await trigger.click();
  await menu.getByRole('link', { name: 'Help & Support' }).click();
  await expect(page).toHaveURL('/help');
  await expect(menu).toBeHidden();
});

test('phone postcard keeps every destination reachable after rotation with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('navigation', { name: 'Menu navigation' });
  await expect(menu.getByRole('link')).toHaveCount(6);
  const [left, right] = await menu.evaluate(nav => Array.from(nav.children, group => group.getBoundingClientRect().left));
  expect(right).toBeGreaterThan(left);
  await expect(menu.getByRole('link', { name: 'Help & Support' })).toBeInViewport();
  await page.setViewportSize({ width: 320, height: 470 });
  await expect.poll(() => menu.evaluate(nav => nav.firstElementChild!.getBoundingClientRect().left === nav.lastElementChild!.getBoundingClientRect().left)).toBe(true);
  expect(await menu.evaluate(nav => Array.from(nav.querySelectorAll('a')).every(link => {
    const rect = link.getBoundingClientRect();
    return rect.height >= 44 && rect.left >= 0 && rect.right <= innerWidth;
  }))).toBe(true);
  await expect(page.locator('#site-menu')).toHaveCSS('transform', 'none');
  await page.getByRole('link', { name: 'Forever Link home' }).focus();
  await page.keyboard.press('Shift+Tab');
  const help = menu.getByRole('link', { name: 'Help & Support' });
  await expect(help).toBeFocused();
  await expect(help).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/help');
});

test('Waitlists and the postcard share the header without trapping Escape or overlapping', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 768 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  const waitlists = page.getByRole('banner').getByText('Waitlists', { exact: true });
  await trigger.click();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(waitlists).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await waitlists.press('Enter');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('banner').getByText('Creator Waitlist')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(waitlists).toBeFocused();
  await expect(page.getByRole('banner').getByText('Creator Waitlist')).toBeHidden();
});

test('the postcard covers the docked gift search and restores the browsing position', async ({ page, isMobile }) => {
  await setupBackendBoundary(page);
  await page.goto('/gifts');
  await expect(page.getByRole('link', { name: 'View Melody Secret', exact: true })).toBeVisible();
  const search = page.getByRole('search');
  await page.evaluate(() => window.scrollTo({ top: 420, behavior: 'instant' }));
  await expect(search).toBeInViewport();
  const offset = await page.evaluate(() => scrollY);
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await expect(menu).toBeVisible();
  if (isMobile) await expect(menu.getByRole('link', { name: 'Gift Store' })).toHaveAttribute('aria-current', 'page');
  expect(await search.evaluate(form => {
    const rect = form.getBoundingClientRect();
    return !!document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)?.closest('[role="dialog"]');
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(offset);
});
