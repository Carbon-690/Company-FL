import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { featured, openReviews } from './helpers/featured-reviews';

test('guest personalization stays editable and requires sign-in when guest checkout is disabled', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page);
  await page.route('**/functions/v1/foreverlink-api', route => {
    const request = route.request();
    if (request.method() !== 'POST' || request.postDataJSON().action !== 'catalog.list') return route.fallback();
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { data: {
      products: [{ id: 'xxx2', slug: 'melody-secret', title: 'Melody Secret', kind: 'paid', price_minor: 6900,
        currency: 'INR', published: true, template_key: 'melody-secret', template_version: 2, hosting_months: 6 }],
      capabilities: { payments_enabled: true, payments_mode: 'live', guest_checkout_enabled: false, delivery_channels: { email: true, whatsapp: true } },
    } } });
  });
  await page.goto('/gifts/melody-secret');
  await expect(page.getByRole('region', { name: 'Melody Secret preview', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Melody Secret', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Personalise this gift', exact: true }).click();
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A memory to keep.');
  await page.getByRole('button', { name: 'Continue to delivery' }).click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  expect(commands.filter(call => /^(orders.draft|checkout.create|payments[.])/.test(call.action))).toHaveLength(0);
  await page.goBack();
  await expect(page.getByLabel('Your delivery email', { exact: true })).toHaveValue('buyer@example.com');
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.getByLabel('Proposal message', { exact: true })).toHaveValue('A memory to keep.');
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

test('portrait reviews retain keyboard and arrow controls with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reviews = await openReviews(page);
  const postcard = reviews.locator('[data-postcard]');
  const quote = postcard.getByRole('blockquote');
  await postcard.focus();
  await expect(postcard).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(quote).toContainText(featured[1].body);
  await expect(postcard).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(quote).toContainText(featured[0].body);
  await reviews.getByRole('button', { name: 'Next review' }).click();
  await expect(quote).toContainText(featured[1].body);
  expect(await postcard.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
});
