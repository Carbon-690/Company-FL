import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

test.beforeEach(async ({ context }) => {
  await context.route('https://**', route => route.abort('blockedbyclient'));
});

test('Google sign-in returns a guest to the contact form without submitting a request', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { allowGoogleSignIn: true });
  await page.goto('/help#contact-support');
  await page.locator('#contact-support').getByRole('button', { name: 'Write to us' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(dialog.getByLabel('Your email', { exact: true })).toHaveValue('buyer@example.com');
  await expect(page).toHaveURL(/\/help#contact$/);
  await expect(dialog.getByLabel('Your message', { exact: true })).toBeEditable();
  await dialog.getByRole('button', { name: 'Close support dialog' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/#contact$/);
  expect(commands.some(call => call.action === 'support.create')).toBe(false);
});

test('an edited issue can be retried with the same request key after a failed save', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { signedIn: true });
  const attempts: Record<string, unknown>[] = [];
  await page.route('**/functions/v1/foreverlink-api', route => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();
    const command = request.postDataJSON();
    if (command.action !== 'support.create') return route.fallback();
    attempts.push(command.payload);
    if (attempts.length === 1) return route.fulfill({
      status: 503,
      headers: { 'access-control-allow-origin': '*' },
      json: { error: { code: 'SAVE_FAILED', message: 'Your request could not be saved. Please try again.' } },
    });
    return route.fallback();
  });

  await page.goto('/help');
  await page.getByRole('button', { name: 'Submit an Issue', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const message = dialog.getByLabel('Describe the issue', { exact: true });
  const review = dialog.getByRole('button', { name: 'Review request' });
  await dialog.getByLabel('Subject', { exact: true }).fill('Missing gift');
  await message.fill('My gift never arrived.');
  await review.click();
  await dialog.getByRole('button', { name: 'Edit request' }).click();
  await expect(message).toHaveValue('My gift never arrived.');
  await message.fill('I received a receipt but no gift link.');
  await review.click();
  await expect(dialog).toContainText('I received a receipt but no gift link.');
  expect(attempts).toHaveLength(0);

  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(dialog.getByRole('alert')).toContainText('could not be saved');
  await expect(dialog).not.toContainText('FL-S-SAVED123');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(dialog.getByRole('status')).toContainText('FL-S-SAVED123');
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toMatchObject({ request_key: expect.any(String), message: 'I received a receipt but no gift link.' });
  expect(attempts[1]).toEqual(attempts[0]);
  expect(commands.filter(call => call.action === 'support.create')).toHaveLength(1);
});
