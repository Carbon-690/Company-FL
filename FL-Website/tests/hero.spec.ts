import { expect, test } from '@playwright/test';

test('homepage has editable hero content and working routes', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /make a moment.*last forever/i })).toBeVisible();
  await expect(page.locator('[data-hero-copy]').getByRole('link', { name: /create a gift/i })).toBeVisible();
  await page.locator('[data-hero-copy]').getByRole('link', { name: /create a gift/i }).first().click();
  await expect(page).toHaveURL(/\/gifts$/);
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.', level: 1 })).toBeVisible();
});

test('account access replaces header search and opens the selected sign-in destination', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Search pages' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog', { name: 'Site menu' }).getByRole('button', { name: 'Sign in', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await expect(dialog.getByRole('heading', { name: 'A little closer. Welcome back.' })).toBeVisible();
  await expect(dialog.getByText('Sign in to access your dashboard.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Continue with email' }).click();
  const email = dialog.getByRole('textbox', { name: 'Your email address' });
  await expect(email).toBeFocused();
  await email.fill('invalid-address');
  await dialog.getByRole('button', { name: 'Send sign-in code' }).click();
  await expect(email).toBeFocused();
  await expect(email).not.toHaveJSProperty('validationMessage', '');
  await dialog.getByRole('button', { name: 'Your account', exact: true }).click();
  await expect(dialog.getByRole('button', { name: /My orders/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /My dashboard/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Account settings/ })).toBeVisible();
  await dialog.getByRole('button', { name: /My dashboard/ }).click();
  await expect(dialog.getByText('Sign in to access your dashboard.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Your account', exact: true }).click();
  await dialog.getByRole('button', { name: /Account settings/ }).click();
  await expect(dialog.getByText('Sign in to access your account and personal details.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

for (const { triggerName, dialogName, firstName, firstRole, lastName, lastRole } of [
  { triggerName: 'Open menu', dialogName: 'Site menu', firstName: 'Forever Link home', firstRole: 'link' as const, lastName: 'Help & Support', lastRole: 'link' as const },
]) {
  test(`${dialogName} keeps keyboard focus inside and restores it after Escape`, async ({ page }) => {
    if (dialogName === 'Site menu') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const trigger = page.getByRole('button', { name: triggerName });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: dialogName });
    const first = dialog.getByRole(firstRole, { name: firstName });
    const last = dialog.getByRole(lastRole, { name: lastName });
    await first.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(last).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
}

test('reduced motion stops ongoing hero animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hero = page.locator('section[aria-labelledby="hero-title"]');
  await expect(hero).toBeVisible();
  await expect.poll(() => hero.evaluate(element =>
    element.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length,
  )).toBe(0);
});

test('mobile layout has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Site menu' }).getByRole('link', { name: 'Custom Order' }).click();
  await expect(page).toHaveURL(/\/custom$/);
});
