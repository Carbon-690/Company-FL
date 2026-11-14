import { expect, test } from '@playwright/test';

const primary = ['Home', 'Gift Store', 'Custom Orders', 'About Us'];
const drawerPrimary = ['Home', 'Gift Store', 'Custom Order', 'About Us'];
const groups = (menu: import('@playwright/test').Locator) => menu.getByRole('navigation', { name: 'Menu navigation' }).evaluate(nav =>
  Array.from(nav.children, group => Array.from(group.children, item => item.textContent!.replace('Coming soon', '').trim())));

test('homepage navigation is shared across the website', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let baseline: { logoFont: string; logoSize: string; navFont: string; height: number } | undefined;
  for (const path of ['/', '/gifts', '/gifts/melody-secret', '/custom', '/how-it-works', '/about', '/help']) {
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
  expect(await groups(menu)).toEqual([['Sign in', 'FL Ecosystem', 'Help & Support']]);
  await page.setViewportSize({ width: 390, height: 844 });
  const menuNav = menu.getByRole('navigation', { name: 'Menu navigation' });
  for (const label of drawerPrimary) await expect(menuNav.getByRole('link', { name: label, exact: true })).toBeVisible();
  await expect(menuNav.getByRole('link', { name: 'How it works', exact: true })).toBeVisible();
  await expect(menuNav.getByRole('link', { name: 'Custom Order' })).toHaveAttribute('href', '/custom');
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
  expect(await groups(menu)).toEqual([['Home', 'Gift Store', 'Custom Order'], ['Sign in'], ['FL Ecosystem', 'How it works', 'About Us', 'Help & Support']]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation', { name: 'Menu navigation' }).getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about');
  const home = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home', exact: true });
  await expect(home).not.toHaveAttribute('aria-current', 'page');
  await home.click();
  await expect(page).toHaveURL('/');
});

test('sign in opens Google and email authentication from the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const modules = await page.evaluate(() => {
    const urls = performance.getEntriesByType('resource').map(item => item.name);
    return {
      react: urls.find(url => /\/react\.js\?/.test(url))!,
      dom: urls.find(url => /\/react\.js\?/.test(url))?.replace('/react.js?', '/react-dom_client.js?')!,
      router: urls.find(url => /\/react-router\.js\?/.test(url))!,
      header: urls.find(url => /\/Header\.tsx/.test(url))!,
    };
  });
  expect(Object.values(modules).every(Boolean)).toBe(true);
  const fixture = await page.evaluateHandle(async paths => {
    const [react, dom, router, { Header }] = await Promise.all([import(paths.react), import(paths.dom), import(paths.router), import(paths.header)]);
    const container = document.createElement('div');
    document.body.append(container);
    const root = (dom.createRoot ?? dom.default.createRoot)(container);
    const createElement = react.createElement ?? react.default.createElement;
    root.render(createElement(router.MemoryRouter, null, createElement(Header, { signedIn: true })));
    return { root, container };
  }, modules);
  const container = page.locator('body > div').last();
  await container.getByRole('button', { name: 'Open menu' }).click();
  const menu = container.getByRole('dialog', { name: 'Site menu' });
  await expect(menu.getByText('My Dashboard')).toBeVisible();
  await expect(menu.getByText('Manage Account')).toHaveCount(0);
  expect(await groups(menu)).toEqual([['My Dashboard', 'FL Ecosystem', 'Help & Support']]);
  await expect(menu.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu.getByText('Manage Account')).toBeVisible();
  expect(await groups(menu)).toEqual([['Home', 'Gift Store', 'Custom Order'], ['My Dashboard', 'Manage Account'], ['FL Ecosystem', 'How it works', 'About Us', 'Help & Support']]);
  await fixture.evaluate(({ root, container }) => { root.unmount(); container.remove(); });
  await fixture.dispose();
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
