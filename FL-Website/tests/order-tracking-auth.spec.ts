import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import type { OrderSummary, PaymentSummary } from '../app/lib/backend';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const timestamp = '2026-11-14T10:00:00Z';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const deniedId = '39533758-a47e-447e-b15d-4e44abb44c50';
const trackingPath = (id: string) => `/personalise/melody-secret?order=${id}#tracking`;

test('direct tracking restores the authorized order after Google sign-in and denies other orders', async ({ page }) => {
  await page.context().route('https://**', route => route.abort('blockedbyclient'));
  await setupBackendBoundary(page, { allowGoogleSignIn: true });
  const orderLookups: string[] = [];
  const product = {
    id: 'xxx2', slug: 'melody-secret', title: 'Melody Secret', kind: 'paid',
    price_minor: 6900, currency: 'INR', published: true, template_key: 'melody-secret', template_version: 2,
  };
  const order: OrderSummary = {
    id: orderId, reference: 'FL-O-AUTH-TRACKING', product_id: product.id, product_title: product.title,
    kind: product.kind, status: 'DELIVERED', fulfilment_status: 'delivered', role: 'purchaser',
    amount_minor: 6900, currency: 'INR', created_at: timestamp, paid_at: timestamp, ready_at: timestamp,
    released_at: timestamp, delivered_at: timestamp, expires_at: '2027-11-14T10:00:00Z', hosting_active: true,
  };
  const payment: PaymentSummary = {
    id: '9a2463c7-2134-4bfa-b479-d9fc3487bb49', order_id: orderId, amount_minor: 6900,
    currency: 'INR', purpose: 'purchase', status: 'captured', provider_mode: 'live',
  };
  await page.route(api, async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fallback();
    const { action, payload } = request.postDataJSON();
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers: {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
    } });
    if (action === 'catalog.list') return json({ data: { products: [product], capabilities: {
      payments_enabled: true, guest_checkout_enabled: true, free_claims_enabled: true, artifacts_enabled: true,
    } } });
    if (action !== 'orders.get') return route.fallback();
    orderLookups.push(payload.order_id);
    expect(request.headers().authorization).toMatch(/^Bearer .+\.external-provider-fixture$/);
    expect(request.headers()['x-fl-guest-token']).toBeUndefined();
    if (payload.order_id !== order.id) return json({ error: { message: 'Order not found or access denied.' } }, 404);
    return json({ data: { order, payments: [payment] } });
  });

  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  await page.goto(trackingPath(orderId));
  await expect(page.getByRole('heading', { name: 'Sign in to view your order' })).toBeVisible();
  await expect(page.getByText(order.reference)).toHaveCount(0);
  expect(orderLookups).toEqual([]);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { name: 'Your gift is confirmed.' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Gift progress' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`\\?order=${orderId}#tracking$`));
  await expect(page.getByText(order.reference, { exact: true })).toBeVisible();
  expect(orderLookups).toEqual([orderId]);

  const details = page.getByRole('button', { name: 'Order details' });
  await details.click();
  await expect(page.getByText(order.reference)).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Gift progress' })).toBeVisible();
  await details.press('Space');
  await expect(page.getByText(order.reference)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?order=${orderId}#tracking$`));
  await page.reload();
  await expect(page.locator('main header').getByText('Payment confirmed', { exact: true })).toBeVisible();
  await expect(page.getByText(order.reference)).toBeVisible();
  expect(downloads).toEqual([]);
  await expect(page.getByRole('button', { name: 'Download receipt' })).toBeVisible();

  await page.goto(trackingPath(deniedId));
  await expect(page.getByRole('alert')).toContainText('Order not found or access denied.');
  await expect(page.getByText(order.reference)).toHaveCount(0);
  await expect(page.getByText('buyer@example.com')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download receipt' })).toHaveCount(0);
  expect(orderLookups).toEqual([orderId, orderId, deniedId]);
});
