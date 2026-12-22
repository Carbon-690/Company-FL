import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import type { CouponCheckoutStatus, CouponQuote, OrderSummary } from '../app/lib/backend';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const now = '2026-11-10T12:00:00.000Z';
type Flow = 'captured' | 'authorized' | 'dismissed' | 'failed' | 'overlay';
type Payment = { id: string; order_id: string; amount_minor: number; currency: string; status: string; purpose: string; provider_order_id: string | null; provider_mode: string; setup_state: string };
const readyPayment = (mode = 'test'): Payment => ({ id: '9a2463c7-2134-4bfa-b479-d9fc3487bb49', order_id: orderId, amount_minor: 6900, currency: 'INR', status: 'created', purpose: 'purchase', provider_order_id: 'order_fixture', provider_mode: mode, setup_state: 'ready' });
const checkoutScript = `window.checkoutOpens=0; window.Razorpay=class {
  constructor(options){this.options=options;this.failed=()=>{};window.checkoutOptions=options;}
  on(event,handler){if(event==='payment.failed')this.failed=handler;}
  open(){
    window.checkoutOpens++;
    if(window.checkoutFlow==='dismissed'){this.options.modal.ondismiss();return;}
    if(window.checkoutFlow==='failed'){this.failed({error:{description:'Provider attempt failed'}});this.options.modal.ondismiss();return;}
    const complete=()=>this.options.handler({razorpay_order_id:'order_fixture',razorpay_payment_id:'pay_fixture',razorpay_signature:'fixture-signature'});
    if(window.checkoutFlow==='overlay'){
      const overlay=document.createElement('div');overlay.id='razorpay-fixture-overlay';
      overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:white;display:flex;align-items:center;justify-content:center;gap:16px;';
      const pay=document.createElement('button');pay.textContent='Complete test payment';pay.onclick=()=>{overlay.remove();complete();};
      const dismiss=document.createElement('button');dismiss.textContent='Close test checkout';dismiss.onclick=()=>{overlay.remove();this.options.modal.ondismiss();};
      overlay.append(pay,dismiss);document.body.append(overlay);return;
    }
    complete();
  }
};`;

async function selectOrder(page: Page, reference = 'FL-O-CHECKOUT') {
  const card = page.getByRole('article').filter({ hasText: reference }).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /^(Continue|View order)( |$)/ }).click();
  await expect(page.getByRole('button', { name: 'Back to my orders', exact: true })).toBeVisible();
  return card;
}

async function setup(page: Page, options: { flow?: Flow; locked?: boolean; initialPayment?: Payment; setupState?: string; scriptFailsOnce?: boolean; verifyFails?: boolean; enabled?: boolean; mode?: string; orderMode?: 'test' | 'live'; orders?: Record<string, unknown>[]; beginMode?: string; beginPaymentMode?: string; keyId?: string; statusMode?: string; verifyMode?: string; verifyPaymentMode?: string; markPaid?: boolean; couponStatus?: CouponCheckoutStatus; couponQuote?: CouponQuote } = {}) {
  await setupBackendBoundary(page, { signedIn: true });
  await page.addInitScript(flow => { (window as unknown as { checkoutFlow: Flow }).checkoutFlow = flow; }, options.flow || 'captured');
  const order: OrderSummary = { id: orderId, reference: 'FL-O-CHECKOUT', product_id: 'xxx2', product_title: 'Melody Secret', source: 'standard', template_key: 'melody-secret', template_version: 2, kind: 'paid', status: 'PAYMENT_PENDING', fulfilment_status: options.locked === false ? 'draft' : 'submitted', role: 'purchaser_owner', payment_mode: options.orderMode || 'test', amount_minor: 6900, currency: 'INR', hosting_value: 12, hosting_unit: 'months', delivery: { email: 'buyer@example.com' }, created_at: now, personalization_locked_at: options.locked === false ? null : now, paid_at: null, released_at: null, ready_at: null, delivered_at: null, expires_at: null };
  let couponStatus: CouponCheckoutStatus;
  const setCouponStatus = (next: CouponCheckoutStatus) => {
    couponStatus = next;
    order.coupon = next.coupon;
    order.coupon_state = next.state === 'none' ? null : next.state;
    order.coupon_expires_at = next.expires_at;
  };
  setCouponStatus(options.couponStatus ?? { state: 'none' });
  const responseMode = options.mode || 'test';
  let locked = options.locked !== false, payment: Payment | null = options.initialPayment || null, scriptRequests = 0;
  const commands: { action: string; payload: Record<string, unknown> }[] = [], errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://checkout.razorpay.com/v1/checkout.js', route => { scriptRequests++; return route.fulfill({ status: 200, contentType: 'application/javascript', body: options.scriptFailsOnce && scriptRequests === 1 ? '/* Loaded without checkout: exercise retry */' : checkoutScript }); });
  await page.route(api, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const command = route.request().postDataJSON(); commands.push(command);
    const json = (data: unknown) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify({ data }) });
    if (command.action === 'catalog.list') return json({ products: options.locked === false ? [] : [{ id: 'xxx2', slug: 'melody-secret', title: 'Melody Secret', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'melody-secret', template_version: 2 }], capabilities: { payments_enabled: options.enabled ?? true, payments_mode: options.mode ?? 'test', guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: true, coupons_enabled: Boolean(options.couponQuote) } });
    if (command.action === 'orders.list') return json({ orders: options.orders || [order], payments: payment ? [payment] : [], tickets: [] });
    if (command.action === 'coupons.status') return json(couponStatus);
    if (command.action === 'coupons.quote' && options.couponQuote) return json({ coupon: options.couponQuote });
    if (command.action === 'coupons.start' && options.couponQuote?.amount_minor === 0) {
      order.coupon_confirmed_at = now;
      setCouponStatus({ state: 'confirmed', coupon: options.couponQuote });
      return json(couponStatus);
    }
    if (command.action === 'orders.draft') return json({ order });
    if (command.action === 'personalizations.get') return json({ template_key: 'melody-secret', template_version: 2, personalization: { data: { recipient: 'Alex', message: 'This is our song.' }, schema_version: 2, locked_at: locked ? now : null, submitted_at: locked ? now : null }, uploads: [] });
    if (command.action === 'personalizations.update') return json({ saved: true });
    if (command.action === 'personalizations.lock') { locked = true; order.personalization_locked_at = now; order.fulfilment_status = 'submitted'; return json({ locked: true }); }
    if (command.action === 'payments.begin') { payment ??= readyPayment(options.beginPaymentMode || responseMode); if (options.setupState) { payment.setup_state = options.setupState; payment.provider_order_id = null; } return json({ payment, mode: options.beginMode || responseMode, key_id: options.keyId || `rzp_${responseMode}_fixture`, checkout_name: 'Forever Link', pending: Boolean(options.setupState) }); }
    if (command.action === 'payments.verify') {
      if (options.verifyFails) return route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Payment confirmation is temporarily unavailable. Refresh its status.' } }) });
      payment = { ...readyPayment(options.verifyPaymentMode || responseMode), status: options.flow === 'authorized' ? 'authorized' : 'captured' }; if (options.markPaid && payment.status === 'captured') order.paid_at = now; return json({ payment, mode: options.verifyMode || responseMode });
    }
    if (command.action === 'payments.status') return json({ payment, mode: options.statusMode || responseMode });
    if (command.action === 'reviews.eligibility') return json({ reviews: [], orders: [] });
    return route.fallback();
  });
  const account = async () => { await page.goto('/account#orders'); return selectOrder(page); };
  return { account, commands, errors, setPayment: (next: Payment) => { payment = next; }, setCouponStatus, scriptRequests: () => scriptRequests };
}

test('account recovers an existing discounted checkout even while new coupons are disabled', async ({ page }) => {
  const coupon = { code: 'GIFT50', discount_bps: 5000, original_amount_minor: 6900, discount_minor: 3450, amount_minor: 3450, currency: 'INR' as const };
  const state = await setup(page, { mode: 'live', orderMode: 'live', couponStatus: { state: 'open', coupon, expires_at: '2099-01-01T00:00:00Z' } });
  const card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(checkout.getByRole('button', { name: 'Resume discounted payment' })).toBeVisible();
  await expect(checkout.getByLabel('Coupon price breakdown')).toContainText('₹34.50');
  await expect(checkout.getByRole('button', { name: 'Pay securely', exact: true })).toHaveCount(0);
  state.setPayment({ ...readyPayment('live'), amount_minor: 3450, status: 'captured' });
  state.setCouponStatus({ state: 'confirmed', coupon });
  await checkout.getByRole('button', { name: 'Check coupon checkout status' }).click();
  await expect(checkout.getByText('Payment confirmed.', { exact: true })).toBeVisible();
  expect(state.commands.some(({ action }) => action === 'payments.begin')).toBe(false);
});

test('account allows a coupon on failed payments and blocks unresolved payments', async ({ page }) => {
  const coupon = { code: 'GIFT100', discount_bps: 10000, original_amount_minor: 6900, discount_minor: 6900, amount_minor: 0, currency: 'INR' as const };
  const state = await setup(page, { mode: 'live', orderMode: 'live', couponQuote: coupon, initialPayment: { ...readyPayment('live'), status: 'authorized' } });
  const card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(checkout).toBeVisible();
  await expect(checkout.getByLabel('Coupon code')).toHaveCount(0);
  state.setPayment({ ...readyPayment('live'), status: 'failed' });
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await checkout.getByLabel('Coupon code').fill(coupon.code);
  await checkout.getByRole('button', { name: 'Apply coupon' }).click();
  await checkout.getByRole('button', { name: 'Confirm gift for ₹0' }).click();
  await expect(checkout.getByText('Gift confirmed for ₹0.', { exact: true })).toBeVisible();
  expect(state.commands.some(({ action }) => action === 'payments.begin')).toBe(false);
});

test('account review applies a coupon to a signed-in purchaser’s locked order', async ({ page }) => {
  const coupon = { code: 'GIFT100', discount_bps: 10000, original_amount_minor: 6900, discount_minor: 6900, amount_minor: 0, currency: 'INR' as const };
  const state = await setup(page, { mode: 'live', orderMode: 'live', couponQuote: coupon });
  const card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByLabel('Coupon code').fill(coupon.code);
  await checkout.getByRole('button', { name: 'Apply coupon' }).click();
  await checkout.getByRole('button', { name: 'Confirm gift for ₹0' }).click();
  await expect(checkout.getByText('Gift confirmed for ₹0.', { exact: true })).toBeVisible();
  expect(state.commands.find(({ action }) => action === 'coupons.quote')?.payload).toEqual({ code: coupon.code, order_id: orderId });
  expect(state.commands.some(({ action }) => action === 'payments.begin')).toBe(false);
});

test('account locking opens the final summary and server-confirmed test checkout', async ({ page }) => {
  const { commands, errors } = await setup(page, { locked: false });
  // Unlisted gifts still use the account editor. Current catalogue drafts
  // resume in /personalise, covered in dashboard and personalisation-journey.
  await page.goto('/account#orders');
  const card = page.getByRole('article').filter({ hasText: 'FL-O-CHECKOUT' });
  await card.getByRole('button', { name: /^View draft/ }).click();
  await page.getByRole('button', { name: 'Continue personalising' }).click();
  await expect(card.getByRole('button', { name: 'Pay in test mode' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Edit details' }).click();
  await card.getByRole('checkbox', { name: /I have checked/ }).check();
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card.getByRole('region', { name: 'Saved personalisation' })).toBeVisible();
  await card.getByRole('button', { name: 'Close dialog' }).click();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(checkout).toContainText('FL-O-CHECKOUT');
  await expect(checkout).toContainText('₹69');
  await expect(checkout).toContainText('12 months');
  await expect(checkout).toContainText('buyer@example.com');
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  await expect(checkout).toContainText('No real money was charged');
  await expect(checkout).toContainText('Your gift has not been released');
  expect(commands.filter(command => command.action === 'payments.begin').map(command => command.payload)).toEqual([{ order_id: orderId }]);
  expect(commands.some(command => command.action === 'gifts.prepare')).toBe(false);
  expect(errors).toEqual([]);
  await checkout.screenshot({ path: `/tmp/checkout-confirmed-${test.info().project.name}.png` });
});

test('account checkout overlay accepts pointer dismissal and a subsequent confirmed payment', async ({ page }) => {
  const state = await setup(page, { flow: 'overlay' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  const overlay = page.locator('#razorpay-fixture-overlay');
  await expect(overlay).toBeVisible();
  await overlay.getByRole('button', { name: 'Close test checkout', exact: true }).click();
  await expect(checkout).toContainText('Checkout closed');
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(overlay).toBeVisible();
  await overlay.getByRole('button', { name: 'Complete test payment', exact: true }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
  expect(state.errors).toEqual([]);
});

test('account checkout preserves recovery when confirmation fails after the provider overlay', async ({ page }) => {
  const state = await setup(page, { flow: 'overlay', verifyFails: true }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await page.locator('#razorpay-fixture-overlay').getByRole('button', { name: 'Complete test payment', exact: true }).click();
  await expect(checkout).toContainText('Payment confirmation is temporarily unavailable');
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  await expect(checkout.getByRole('button', { name: 'Refresh payment status' })).toBeEnabled();
  expect(state.errors).toEqual([]);
});

test('a late account checkout callback remains recoverable after leaving the order', async ({ page }) => {
  const state = await setup(page, { flow: 'overlay' }), card = await state.account();
  await card.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(page.locator('#razorpay-fixture-overlay')).toBeVisible();
  // Route changes may arrive while the external provider surface is active.
  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'Account settings', exact: true }).evaluate(element => (element as HTMLAnchorElement).click());
  await expect(page).toHaveURL(/\/account#account-settings$/);
  await page.locator('#razorpay-fixture-overlay').getByRole('button', { name: 'Complete test payment', exact: true }).click();
  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'My orders', exact: true }).click();
  await selectOrder(page);
  await expect(page.getByRole('region', { name: 'Review and payment' })).toContainText('Test payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
  expect(state.errors).toEqual([]);
});

test('account checkout leaves authorized payments pending and refreshes capture without marking the order paid', async ({ page }) => {
  const state = await setup(page, { flow: 'authorized' });
  const card = await state.account(), checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Payment awaiting confirmation');
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  await expect(checkout).not.toContainText('Test payment confirmed');
  state.setPayment({ ...readyPayment(), status: 'captured' });
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  await page.reload();
  await expect(card.getByRole('region', { name: 'Review and payment' })).toContainText('Test payment confirmed');
  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'Payments', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your payments' })).toContainText('Test mode');
  expect(state.commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
  expect(state.errors).toEqual([]);
});

test('dismissed checkout requires status recovery and a lost callback prevents another begin', async ({ page }) => {
  const state = await setup(page, { flow: 'dismissed' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Checkout closed');
  await expect(checkout).not.toContainText('Payment failed');
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  state.setPayment({ ...readyPayment(), status: 'captured' });
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
  expect(state.commands.filter(command => command.action === 'payments.status')).toHaveLength(2);
});

test('a failed provider attempt remains recoverable after checking the existing order', async ({ page }) => {
  const state = await setup(page, { flow: 'failed' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('A payment attempt did not complete');
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeEnabled();
  await page.evaluate(() => { (window as unknown as { checkoutFlow: Flow }).checkoutFlow = 'captured'; });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.status')).toHaveLength(3);
});

test('checkout can reload its script after an onload that did not install Razorpay', async ({ page }) => {
  const state = await setup(page, { scriptFailsOnce: true }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Checkout could not load');
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  expect(state.scriptRequests()).toBe(2);
  expect(state.errors).toEqual([]);
});

for (const setupState of ['creating', 'unknown']) test(`${setupState} payment setup stays pending without reopening checkout`, async ({ page }) => {
  const state = await setup(page, { setupState }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Checking payment setup');
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeDisabled();
  expect(state.scriptRequests()).toBe(0);
  expect(state.commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
});

test('free, historical, custom, non-purchaser, untagged and closed orders never offer test checkout', async ({ page }) => {
  const variants = [{ kind: 'free', template_key: 'hold-me-close' }, { template_version: 1 }, { source: 'custom' }, { role: 'owner' }, { source: undefined }, { payment_mode: undefined }, { released_at: now }, { content_deleted_at: now }, { status: 'CANCELLED' }];
  const orders = variants.map((variant, index) => ({ id: `${index}ec568f1-1971-4eba-8ae1-e1ea4b2501f8`, reference: `FL-O-CHECKOUT-${index}`, product_id: 'xxx2', product_title: 'Melody Secret', source: 'standard', template_key: 'melody-secret', template_version: 2, kind: 'paid', status: 'PAYMENT_PENDING', fulfilment_status: 'submitted', role: 'purchaser_owner', payment_mode: 'test', amount_minor: 6900, currency: 'INR', created_at: now, paid_at: null, personalization_locked_at: now, ...variant }));
  const state = await setup(page, { orders });
  await page.goto('/account#orders');
  for (const saved of orders) {
    if (saved.status === 'CANCELLED') {
      await expect(page.getByText(saved.reference, { exact: false })).toHaveCount(0);
      continue;
    }
    await selectOrder(page, saved.reference);
    await expect(page.getByRole('button', { name: 'Pay in test mode' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  }
  expect(state.commands.some(command => command.action.startsWith('payments.'))).toBe(false);
});

test('fresh drafts with the default live tag can begin Test Mode without an existing payment', async ({ page }) => {
  const state = await setup(page, { orderMode: 'live' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(checkout.getByRole('button', { name: 'Pay in test mode' })).toBeVisible();
  await checkout.getByRole('button', { name: 'Pay in test mode' }).click();
  await expect(checkout).toContainText('Test payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.begin').map(command => command.payload)).toEqual([{ order_id: orderId }]);
});

test('an existing bound live payment cannot be opened through Test Mode checkout', async ({ page }) => {
  const state = await setup(page, { orderMode: 'live', initialPayment: { ...readyPayment(), provider_mode: 'live' } }), card = await state.account();
  await expect(card.getByRole('region', { name: 'Review and payment' })).toContainText('Checkout is currently unavailable');
  await expect(card.getByRole('button', { name: 'Pay in test mode' })).toHaveCount(0);
  expect(state.commands.some(command => command.action.startsWith('payments.'))).toBe(false);
});

for (const options of [{ enabled: false }, { mode: 'invalid' }]) test(`checkout stays unavailable when capability is ${JSON.stringify(options)}`, async ({ page }) => {
  const state = await setup(page, options), card = await state.account();
  await expect(card.getByRole('region', { name: 'Review and payment' })).toContainText('Test checkout is currently unavailable');
  await expect(card.getByRole('button', { name: 'Pay in test mode' })).toHaveCount(0);
  expect(state.commands.some(command => command.action.startsWith('payments.'))).toBe(false);
});


test('live checkout confirms capture separately from gift preparation and email delivery', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  const state = await setup(page, { mode: 'live', orderMode: 'live', markPaid: true }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page).toHaveTitle('Your account — Forever Link');
  await expect(page.locator('vite-error-overlay')).toHaveCount(0);
  await expect(checkout).toContainText('Live payment');
  await expect(checkout).not.toContainText('No real money');
  await checkout.getByRole('button', { name: 'Pay securely', exact: true }).click();
  await expect(checkout).toContainText('Payment confirmed');
  await expect(checkout).toContainText('Your gift is being prepared');
  await expect(checkout).toContainText('Gift release and email delivery have separate statuses');
  await expect(checkout.getByRole('button', { name: 'Pay securely', exact: true })).toHaveCount(0);
  const branding = await page.evaluate(() => {
    const { key, image, theme } = (window as unknown as { checkoutOptions: { key: string; image: string; theme: { color: string } } }).checkoutOptions;
    return { key, image, theme };
  });
  expect(branding).toEqual({ key: 'rzp_live_fixture', image: new URL('/android-chrome-192x192.png', page.url()).href, theme: { color: '#8c3050' } });
  expect(state.commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
  expect(state.commands.some(command => command.action === 'gifts.prepare')).toBe(false);
  expect(state.errors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  await checkout.screenshot({ path: `/tmp/checkout-live-confirmed-${test.info().project.name}.png` });
});

test('live authorization stays pending until the server confirms capture', async ({ page }) => {
  const state = await setup(page, { mode: 'live', orderMode: 'live', flow: 'authorized' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay securely', exact: true }).click();
  await expect(checkout).toContainText('Payment awaiting confirmation');
  await expect(checkout).not.toContainText('Payment confirmed');
  await expect(checkout.getByRole('button', { name: 'Pay securely', exact: true })).toBeDisabled();
  state.setPayment({ ...readyPayment('live'), status: 'captured' });
  await checkout.getByRole('button', { name: 'Refresh payment status' }).click();
  await expect(checkout).toContainText('Payment confirmed');
  expect(state.commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
});

test('historical Test Mode orders remain isolated when live checkout is enabled', async ({ page }) => {
  const state = await setup(page, { mode: 'live', orderMode: 'test' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await expect(checkout).toContainText('Test mode');
  await expect(checkout).toContainText('Start a new gift order for live checkout');
  await expect(checkout.getByRole('button', { name: 'Pay securely', exact: true })).toHaveCount(0);
  expect(state.commands.some(command => command.action.startsWith('payments.'))).toBe(false);
  state.setPayment({ ...readyPayment(), status: 'captured' });
  await page.reload();
  await expect(checkout).toContainText('Test payment confirmed');
  await expect(checkout).toContainText('Your gift has not been released');
});

for (const mismatch of [
  { mode: 'test', keyId: 'rzp_live_fixture' },
  { mode: 'live', keyId: 'rzp_test_fixture' },
  { mode: 'live', keyId: 'rzp_live_' },
  { mode: 'live', beginMode: 'test', beginPaymentMode: 'test' },
  { mode: 'live', beginMode: 'invalid' },
  { mode: 'live', beginPaymentMode: 'test' },
  { mode: 'live', statusMode: 'test' },
]) test(`checkout rejects mismatched server mode or key before loading Razorpay: ${JSON.stringify(mismatch)}`, async ({ page }) => {
  const state = await setup(page, { ...mismatch, orderMode: 'live' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  const pay = checkout.getByRole('button', { name: mismatch.mode === 'test' ? 'Pay in test mode' : 'Pay securely', exact: true });
  await pay.click();
  await expect(checkout).toContainText('Checkout could not be verified');
  await expect(checkout.locator('button:not([disabled])').filter({ hasText: /^(Pay securely|Pay in test mode)$/ })).toHaveCount(0);
  expect(state.scriptRequests()).toBe(0);
  expect(state.commands.some(command => command.action === 'payments.verify')).toBe(false);
});

for (const mismatch of [{ verifyMode: 'test', verifyPaymentMode: 'test' }, { verifyPaymentMode: 'test' }]) test(`live callback cannot confirm a payment from another mode: ${JSON.stringify(mismatch)}`, async ({ page }) => {
  const state = await setup(page, { ...mismatch, mode: 'live', orderMode: 'live' }), card = await state.account();
  const checkout = card.getByRole('region', { name: 'Review and payment' });
  await checkout.getByRole('button', { name: 'Pay securely', exact: true }).click();
  await expect(checkout).toContainText('Checkout could not be verified');
  await expect(checkout).not.toContainText('Payment confirmed');
  await expect(checkout.getByRole('button', { name: 'Pay securely', exact: true })).toBeDisabled();
  expect(state.commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
});
