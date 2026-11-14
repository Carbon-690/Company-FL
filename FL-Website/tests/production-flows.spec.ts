import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

test('gift gallery works without saving while guest message preview requires sign-in before checkout', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page);
  await page.goto('/gifts/melody-secret');
  await expect.poll(() => commands.some(call => call.action === 'catalog.list')).toBe(true);
  await expect(page.getByRole('region', { name: 'Melody Secret photos', exact: true })).toBeVisible();
  await expect(page.getByRole('tablist', { name: 'Gift preview views' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save Melody Secret', exact: true })).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Personalize this gift', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Their name').fill('Alex');
  await dialog.getByLabel('Your message', { exact: true }).fill('A memory to keep.');
  await dialog.getByRole('button', { name: 'Preview my words' }).click();
  await expect(dialog.getByRole('article', { name: 'Your message preview' })).toContainText('Dear Alex');
  await expect(dialog.getByText('Sign in to save your checkout. Guest ordering will open later.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  expect(commands.filter(call => call.action === 'checkout.create')).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(dialog.getByLabel('Their name')).toHaveValue('Alex');
  await dialog.getByRole('button', { name: 'Close personalization' }).click();
  await expect(trigger).toBeFocused();
});

test('support search and review preserve the draft until explicit authenticated submission', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { signedIn: true });
  await page.goto('/help');
  await expect(page.getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
  await page.locator('#help-search').fill('refund');
  await page.locator('#help-search').press('Enter');
  await expect(page.getByRole('status')).toContainText('found');
  await page.getByRole('button', { name: 'Show all FAQs' }).click();
  await expect(page.locator('#help-search')).toHaveValue('');
  await page.getByRole('button', { name: 'Submit an Issue' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Your email', { exact: true }).fill('buyer@example.com');
  await dialog.getByLabel('Subject', { exact: true }).fill('Gift support question');
  await dialog.getByLabel('Describe the issue', { exact: true }).fill('The gift page has a connection error.');
  await dialog.getByRole('button', { name: 'Review request' }).click();
  await expect(dialog).toContainText('Gift support question');
  expect(commands.filter(call => call.action === 'support.create')).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('FL-S-SAVED123');
  const saved = commands.filter(call => call.action === 'support.create');
  expect(saved).toHaveLength(1);
  expect(saved[0].payload).toMatchObject({ subject: 'Gift support question', message: 'The gift page has a connection error.', email: 'buyer@example.com' });
  await dialog.getByRole('button', { name: 'Close support dialog' }).click();
  await expect(dialog).toBeHidden();
});

test('reviews retain working keyboard and side controls', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const reviews = page.locator('[data-reviews]');
  const viewport = reviews.getByRole('group', { name: 'Review cards; use left and right arrow keys' });
  await expect.poll(() => viewport.locator('ol').evaluate(element => parseFloat((element as HTMLElement).style.getPropertyValue('--review-offset')))).toBeLessThan(0);
  await viewport.focus();
  await expect(viewport).toBeFocused();
  const leading = () => reviews.locator('[data-review-card][aria-hidden="false"]').first().getAttribute('aria-label');
  const first = await leading();
  await page.keyboard.press('ArrowRight');
  await expect.poll(leading).not.toBe(first);
  if (isMobile) await page.keyboard.press('ArrowLeft');
  else await reviews.getByRole('button', { name: 'Previous review, side control', exact: true }).click();
  await expect.poll(leading).toBe(first);
});
