import { expect, test, type Page } from '@playwright/test';
import type { AccountRecords, OrderSummary } from '../app/lib/backend';

const backend = 'https://wbmymigalgpaictdhxhq.supabase.co';
const userId = '1654dc72-ec90-45f8-98e1-b7296d46ad22';
const createdAt = '2026-11-01T10:00:00.000Z';
const savedReview = 'A lovely way to keep our favourite memories together.';
const sections = [
  ['My orders', 'orders'], ['Custom requests', 'custom-requests'], ['Payments', 'payments'],
  ['Reviews', 'reviews'], ['Account settings', 'account-settings'],
] as const;

function order(overrides: Partial<OrderSummary>): OrderSummary {
  return {
    id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a101', reference: 'FL-ORDER-101101',
    product_id: '790ad66f-c9b9-470b-b10d-4556f3a3c101', product_title: 'Hold Me Close',
    kind: 'paid', status: 'draft', fulfilment_status: 'draft', amount_minor: 6900,
    currency: 'INR', created_at: createdAt, paid_at: null, ready_at: null,
    delivered_at: null, expires_at: null, released_at: null, hosting_active: false, hosting_months: 6,
    artifact_available: false, role: 'purchaser_owner', can_manage: true,
    source: 'standard', payment_mode: 'live', template_key: 'hold-me-close', template_version: 2,
    ...overrides,
  };
}

function dashboardRecords(): AccountRecords {
  return {
    orders: [
      order({}),
      order({ id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a202', reference: 'FL-ORDER-202202',
        product_id: '790ad66f-c9b9-470b-b10d-4556f3a3c202', product_title: 'Melody Secret', template_key: 'melody-secret', status: 'submitted',
        fulfilment_status: 'submitted', personalization_locked_at: createdAt, payment_mode: 'test' }),
      order({ id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a303', reference: 'FL-ORDER-303303',
        product_id: '790ad66f-c9b9-470b-b10d-4556f3a3c303', product_title: 'Promises I Made', template_key: 'promises-i-made', status: 'released',
        fulfilment_status: 'released', personalization_locked_at: createdAt, paid_at: createdAt,
        ready_at: createdAt, released_at: createdAt, delivered_at: createdAt, hosting_active: true, artifact_available: true,
        expires_at: '2099-11-01T10:00:00.000Z', retention_until: '2099-12-01T10:00:00.000Z' }),
      order({ id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a404', reference: 'FL-ORDER-404404',
        product_id: '790ad66f-c9b9-470b-b10d-4556f3a3c404', product_title: 'Valentine Edition', template_key: 'valentine-edition', status: 'expired',
        fulfilment_status: 'expired', paid_at: '2025-01-01T10:00:00.000Z',
        released_at: '2025-01-01T10:00:00.000Z', expires_at: '2026-01-01T10:00:00.000Z',
        content_deleted_at: '2026-02-01T10:00:00.000Z' }),
    ],
    payments: [
      { id: 'eb7b39e3-2ab9-4cc1-b106-02a1cba3c202', order_id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a202',
        amount_minor: 6900, currency: 'INR', status: 'captured', purpose: 'purchase', provider_mode: 'test',
        created_at: createdAt, setup_state: 'ready' },
      { id: 'eb7b39e3-2ab9-4cc1-b106-02a1cba3c303', order_id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a303',
        amount_minor: 6900, currency: 'INR', status: 'captured', purpose: 'purchase', provider_mode: 'live', created_at: createdAt },
    ],
    tickets: [{ id: '92876b1c-8225-448f-8999-080aa06a5505', reference: 'FL-C-505505',
      status: 'REQUESTED', created_at: createdAt, scope: null, revision_terms: null,
      amount_minor: null, currency: null, order_id: null, design_started_at: null,
      approval_recorded_at: null, released_at: null, cancellation_requested_at: null,
      refund_entitlement: null, brief: 'A starry anniversary gift with our travel memories.' }],
  };
}

/** Run the real Auth SDK and UI; replace only external Supabase boundaries. */
async function setupDashboard(page: Page, options: {
  signedIn?: boolean; providerName?: string; displayName?: string | null;
  records?: AccountRecords; delayOrders?: boolean; eligibleReview?: boolean;
} = {}) {
  const signedIn = options.signedIn ?? true;
  const user = {
    id: userId, aud: 'authenticated', role: 'authenticated', email: 'aarav@example.com',
    email_confirmed_at: createdAt, confirmed_at: createdAt, phone: '', created_at: createdAt,
    updated_at: createdAt, app_metadata: { provider: 'google', providers: ['google'] },
    user_metadata: { full_name: options.providerName ?? 'Aarav Sharma' }, identities: [], is_anonymous: false,
  };
  let releaseOrders!: () => void;
  const ordersGate = new Promise<void>(resolve => { releaseOrders = resolve; });
  const state = {
    pictureError: false,
    profile: { id: userId, username: 'aarav', avatar_id: 6,
      display_name: options.displayName === undefined ? 'Aarav' : options.displayName,
      whatsapp_number: null as string | null, whatsapp_verified_at: null, created_at: createdAt, updated_at: createdAt },
    records: options.records ?? dashboardRecords(), ordersError: null as string | null, personalizationError: null as string | null,
    delayOrders: options.delayOrders ?? false, commands: [] as string[],
    patches: [] as Record<string, unknown>[], unexpected: [] as string[],
    reviews: [{ id: 'f940c90a-73fa-4442-93e5-4cc5f3a3c303', order_id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a303',
      product_title: 'Promises I Made', rating: 5, body: savedReview, is_featured: false }],
    releaseOrders: () => { state.delayOrders = false; releaseOrders(); },
  };
  if (signedIn) await page.addInitScript(({ user, backend }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
      sub: user.id, aud: 'authenticated', role: 'authenticated', exp, iat: exp - 3600, iss: `${backend}/auth/v1`,
    })}.external-provider-fixture`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token', JSON.stringify({
      access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'dashboard-fixture-refresh', user,
    }));
  }, { user, backend });
  await page.route(`${backend}/**`, async route => {
    const request = route.request(), url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS' };
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers,
      contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/user') return signedIn ? json(user) : json({ error: 'Not authenticated' }, 401);
    if (url.pathname === '/rest/v1/profiles') {
      if (request.method() === 'PATCH') {
        expect(url.searchParams.get('id')).toBe(`eq.${userId}`);
        const values = request.postDataJSON();
        state.patches.push(values);
        if (state.pictureError && 'avatar_id' in values) return json({ message: 'Unavailable' }, 503);
        Object.assign(state.profile, values);
      }
      return json(request.headers().accept?.includes('object+json') ? state.profile : [state.profile]);
    }
    if (url.pathname === '/functions/v1/foreverlink-api') {
      const { action, payload } = request.postDataJSON(); state.commands.push(action);
      if (action === 'admin.status') return json({ data: { is_admin: false } });
      if (action === 'orders.list') {
        if (state.delayOrders) await ordersGate;
        return state.ordersError ? json({ error: { code: 'TEMPORARILY_UNAVAILABLE', message: state.ordersError } }, 503)
          : json({ data: state.records });
      }
      if (action === 'catalog.list') return json({ data: {
        products: dashboardRecords().orders.map(saved => ({ id: saved.product_id, title: saved.product_title,
          slug: saved.template_key, template_key: saved.template_key, template_version: 2, kind: 'paid',
          price_minor: 6900, currency: 'INR', published: true, image_url: `/assets/store/gift-${({ 'hold-me-close': '3', 'melody-secret': '2-ivory-v2', 'promises-i-made': '5', 'valentine-edition': '1' } as Record<string, string>)[saved.template_key || 'hold-me-close']}.webp` })),
        capabilities: { payments_enabled: true, payments_mode: 'test', guest_checkout_enabled: false,
          free_claims_enabled: false, artifacts_enabled: true },
      } });
      if (action === 'reviews.eligibility') return json({ data: { orders: options.eligibleReview && !state.reviews.some(review => review.order_id === state.records.orders[2].id) ? [state.records.orders[2]] : [], reviews: state.records.orders.length ? state.reviews.map(review => ({ ...review, avatar_id: state.profile.avatar_id })) : [] } });
      if (action === 'reviews.delete') { state.reviews = state.reviews.filter(review => review.id !== payload.review_id); return json({ data: { deleted: true } }); }
      if (action === 'reviews.create') { state.reviews.push({ id: 'new-review', order_id: payload.order_id, product_title: 'Promises I Made', rating: payload.rating, body: payload.body, is_featured: false }); return json({ data: { saved: true } }); }
      if (action === 'orders.cancel') { state.records.orders = state.records.orders.map(saved => saved.id === payload.order_id ? { ...saved, status: 'cancelled', fulfilment_status: 'cancelled' } : saved); return json({ data: { cancelled: true } }); }
      if (action === 'checkout.resume') {
        const saved = state.records.orders.find(order => order.id === payload.order_id)!;
        return json({ data: { order: saved, personalization: { data: { recipient: 'Saved recipient' }, schema_version: 2, locked_at: saved.personalization_locked_at || null, submitted_at: null }, uploads: [], payment: null } });
      }
      if (action === 'personalizations.pin') {
        expect(payload).toEqual({ order_id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a303', pin: '0123' });
        return json({ data: { saved: true } });
      }
      if (action === 'personalizations.get') {
        if (state.personalizationError) return json({ error: { message: state.personalizationError } }, 503);
        const saved = state.records.orders.find(order => order.id === payload.order_id)!;
        return json({ data: { template_key: saved.template_key, template_version: saved.template_version,
          personalization: { data: { recipient: 'Saved recipient', sender: 'Jamie',
            promises: saved.template_key === 'promises-i-made' ? ['I promise to keep our Sunday walks.', 'To save you the window seat.', 'To listen first.', 'To celebrate the small things.', 'To keep writing you letters.'] : undefined,
          }, schema_version: 2, locked_at: saved.personalization_locked_at }, uploads: [] } });
      }
      if (action === 'gifts.prepare') {
        state.records.orders = state.records.orders.map(saved => saved.id === payload.order_id ? { ...saved, released_at: createdAt, hosting_active: true, artifact_available: true } : saved);
        return json({ data: { prepared: true, released: true } });
      }
      if (action === 'transfers.create') return json({ data: { code: 'TRANSFER-DEMO-123', transfer: { expires_at: '2099-11-01T10:00:00Z' } } });
      if (action === 'transfers.revoke') return json({ data: { revoked: true } });
      state.unexpected.push(action);
      return json({ error: { code: 'UNEXPECTED_COMMAND', message: `Unexpected dashboard action: ${action}` } }, 400);
    }
    state.unexpected.push(`${request.method()} ${url.pathname}`);
    return json({ message: 'Unexpected dashboard boundary.' }, 500);
  });
  return state;
}

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Account sections' });
const orderCard = (page: Page, reference: string) => page.getByRole('article').filter({ hasText: reference });
async function expectSection(page: Page, name: string, hash: string) {
  await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
  await expect(navigation(page).getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(new RegExp(`/account#${hash}$`));
}

test('all five account sections support navigation, direct links, and browser history', async ({ page }, testInfo) => {
  const state = await setupDashboard(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/account');
  await expect(page).toHaveTitle('Your account — Forever Link');
  await expect(page.getByRole('heading', { name: 'My orders', level: 1, exact: true })).toBeVisible();
  await expect(page.locator('p:visible').filter({ hasText: /(?:hi|hello|welcome).*Aarav/i }).first()).toBeVisible();
  await expect(navigation(page).getByRole('link', { name: 'My orders', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(orderCard(page, 'FL-ORDER-101101')).toBeVisible();
  await page.screenshot({ path: `/tmp/foreverlink-dashboard-orders-${testInfo.project.name}.png`, fullPage: true });
  for (const [name, hash] of sections) {
    await navigation(page).getByRole('link', { name, exact: true }).click();
    await expectSection(page, name, hash);
    if (hash === 'custom-requests') await expect(page.getByText('FL-C-505505', { exact: true })).toBeVisible();
    if (hash === 'payments') await expect(page.getByText(/No real money was charged/).first()).toBeVisible();
    if (hash === 'reviews') await expect(page.getByText(savedReview, { exact: true })).toBeVisible();
    if (hash === 'account-settings') await expect(page.getByLabel('Your username', { exact: true })).toHaveValue('aarav');
    await page.screenshot({ path: `/tmp/foreverlink-dashboard-${hash}-${testInfo.project.name}.png`, fullPage: true });
  }
  await page.goBack();
  await expectSection(page, 'Reviews', 'reviews');
  await page.goForward();
  await expectSection(page, 'Account settings', 'account-settings');
  await page.goto('/account#payments');
  await expectSection(page, 'Payments', 'payments');
  await page.goto('/account#orders');
  await expectSection(page, 'My orders', 'orders');
  expect(state.unexpected).toEqual([]);
  expect(errors).toEqual([]);
});

test('order tabs distinguish delivered gifts from unpaid drafts without exposing gift links', async ({ page }, testInfo) => {
  const state = await setupDashboard(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/account#orders');
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page).toHaveTitle('Your account — Forever Link');
  await expect(page.getByRole('button', { name: 'All Orders', exact: true })).toBeVisible();
  for (const name of ['In progress', 'Ready to share', 'Archived']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Draft', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-101101')).toBeVisible();
  const draftButton = orderCard(page, 'FL-ORDER-101101').getByRole('button', { name: /View draft/ });
  await draftButton.click();
  const dialog = page.getByRole('dialog', { name: 'Hold Me Close' });
  await expect(dialog.locator('img')).toBeVisible();
  await expect(dialog).toContainText('₹69');
  await expect(dialog.getByRole('link', { name: 'Continue personalising' })).toHaveAttribute('href', /personalise\/hold-me-close\?order=.*#personalisation$/);
  await expect(dialog.getByRole('button', { name: 'Delete draft', exact: true })).toBeVisible();
  await page.screenshot({ path: `/tmp/foreverlink-view-draft-${testInfo.project.name}.png` });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(draftButton).toBeFocused();
  await expect(orderCard(page, 'FL-ORDER-202202')).toHaveCount(0);
  await page.getByRole('button', { name: 'Delivered', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-303303')).toBeVisible();
  await expect(orderCard(page, 'FL-ORDER-101101')).toHaveCount(0);
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^View order/ }).click();
  await expect(page.getByRole('button', { name: /^(Preview private gift|Open gift|Copy share link)$/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^(Open gift|Open private preview|Open my gift)$/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Order details', exact: true, level: 1 })).toBeVisible();
  await expect(page.getByLabel('New gift PIN', { exact: true })).not.toBeVisible();
  await page.getByRole('button', { name: 'Manage PIN', exact: true }).click();
  await expect(page.getByLabel('New gift PIN', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Gift delivery', exact: true })).toBeVisible();
  await page.screenshot({ path: `/tmp/foreverlink-order-delivery-access-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  await page.getByRole('button', { name: 'All Orders', exact: true }).click();
  await orderCard(page, 'FL-ORDER-202202').getByRole('button', { name: /^View order/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Test payment confirmed.' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Review and payment' })).not.toContainText('Amount:');
  await expect(page.getByRole('button', { name: /^(Preview private gift|Open gift|Copy share link)$/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Prepare gift', exact: true })).toHaveCount(0);
  expect(state.commands).not.toContain('gifts.preview');
  expect(state.commands).not.toContain('gifts.link');
  await navigation(page).getByRole('link', { name: 'My orders', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My orders', level: 1 })).toBeVisible();
  expect(state.unexpected).toEqual([]);
  expect(errors).toEqual([]);
});

test('repeat gifts can be found by order number and delivery problem, with filters kept on return', async ({ page }) => {
  const records = dashboardRecords();
  const gift = records.orders[2];
  records.orders = [gift, { ...gift, id: records.orders[1].id, reference: '100093', delivered_at: null,
    delivery_status: [{ channel: 'email', status: 'failed' }] }];
  await setupDashboard(page, { records });
  await page.goto('/account#orders');
  const search = page.getByRole('searchbox', { name: 'Find a gift or order number' });
  await search.fill('#100093');
  await expect(orderCard(page, gift.reference)).toHaveCount(0);
  await search.fill('unmatched');
  await page.getByRole('button', { name: 'Show all orders' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('button', { name: /^View order/ })).toHaveCount(2);
  const delayed = page.getByRole('button', { name: 'Delayed' });
  await delayed.click();
  await expect(page.getByRole('button', { name: /^View order/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'View order 100093' }).click();
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText('100093');
  await page.goBack();
  await expect(delayed).toHaveAttribute('aria-pressed', 'true');
  await expect(orderCard(page, gift.reference)).toHaveCount(0);
});

test('payment filters and the open receipt survive a trip to the linked order', async ({ page }) => {
  const records = dashboardRecords();
  records.payments[0].status = 'failed';
  await setupDashboard(page, { records });
  await page.goto('/account#payments');
  const filter = page.getByRole('combobox', { name: 'Filter by payment status' });
  await filter.selectOption('captured');
  const history = page.getByRole('region', { name: 'Your payments' });
  await expect(history.locator('summary')).toHaveCount(1);
  await history.locator('summary').press('Enter');
  const view = history.getByRole('button', { name: 'View order' });
  await view.click();
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText(records.orders[2].reference);
  await page.getByRole('button', { name: 'Back to payments' }).click();
  await expect(filter).toHaveValue('captured');
  await expect(view).toBeVisible();
});

test('opening a custom request and its notification settings does not change it', async ({ page }) => {
  const state = await setupDashboard(page);
  await page.goto('/account#custom-requests');
  await page.getByRole('button', { name: /^View request/ }).click();
  await expect(page.getByRole('heading', { name: 'Request details' })).toBeFocused();
  await page.getByText('Release notification preference', { exact: true }).click();
  await page.getByRole('button', { name: 'Back to my custom requests' }).click();
  await expect(page.getByRole('button', { name: /^View request/ })).toBeVisible();
  expect(state.commands.some(action => action.startsWith('custom.'))).toBe(false);
});

test('an unpaid checkout keeps its review and a captured live payment keeps its delivery guidance', async ({ page }) => {
  const records = dashboardRecords();
  const [unpaid, paid] = records.orders;
  Object.assign(unpaid, { role: 'purchaser', status: 'submitted', fulfilment_status: 'submitted', personalization_locked_at: createdAt });
  Object.assign(paid, { payment_mode: 'live', paid_at: createdAt });
  records.payments[0].provider_mode = 'live';
  const state = await setupDashboard(page, { records });
  await page.goto('/account#orders');
  const checkout = page.getByRole('region', { name: 'Review and payment' });
  await orderCard(page, unpaid.reference).getByRole('button', { name: /^View order/ }).click();
  await expect(checkout).toContainText('Hosting starts when your gift is released.');
  await expect(checkout).toContainText('₹69');
  await expect(checkout).toContainText('Test mode');
  await page.getByRole('button', { name: 'Back to my orders' }).click();
  await orderCard(page, paid.reference).getByRole('button', { name: /^View order/ }).click();
  await expect(checkout).toContainText('Payment confirmed.');
  await expect(checkout).toContainText('Gift release and email delivery have separate statuses');
  await expect(checkout).not.toContainText('Test payment');
  await expect(checkout.getByRole('button')).toHaveCount(0);
  expect(state.commands.some(action => action.startsWith('payments.'))).toBe(false);
});

test('order details reconcile saved receipts and show the order actions', async ({ page }, testInfo) => {
  const state = await setupDashboard(page);
  await page.goto('/account#orders');
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^View order/ }).click();
  await expect(page.getByRole('heading', { name: 'Order details', exact: true, level: 1 })).toBeVisible();
  const summary = page.getByRole('region', { name: 'Order summary', exact: true });
  await expect(summary.getByRole('heading', { name: 'Promises I Made', exact: true })).toBeVisible();
  await expect(summary.locator('img')).toBeVisible();
  await expect(summary).toContainText('₹69');
  await expect(summary).toContainText('FL-ORDER-303303');
  const delivery = page.getByRole('region', { name: 'Gift delivery', exact: true });
  await expect(delivery).toContainText('Delivered');
  await expect(delivery.getByRole('heading', { name: 'Delivery status', exact: true })).toBeVisible();
  const viewStatus = delivery.getByRole('button', { name: 'View status', exact: true });
  await viewStatus.click();
  const deliveryDetails = page.getByRole('dialog', { name: 'Delivery status', exact: true });
  await expect(deliveryDetails).toBeVisible();
  await expect(deliveryDetails).not.toContainText('Delivery is being queued');
  await expect(deliveryDetails).not.toContainText('use the link in your delivered email or WhatsApp message');
  await expect(deliveryDetails.locator('details')).toHaveCount(0);
  await expect(deliveryDetails.getByLabel('Delivery email')).not.toBeVisible();
  await deliveryDetails.getByRole('button', { name: 'Resend options' }).click();
  await expect(deliveryDetails.getByLabel('Delivery email')).toBeVisible();
  expect(state.commands).not.toContain('delivery.update');
  await page.keyboard.press('Escape');
  await expect(viewStatus).toBeFocused();
  const viewHosting = page.getByRole('region', { name: 'Hosting', exact: true }).getByRole('button', { name: 'View hosting', exact: true });
  await viewHosting.click();
  const hostingDetails = page.getByRole('dialog', { name: 'Hosting', exact: true });
  await expect(hostingDetails.getByText('Active', { exact: true })).toBeVisible();
  await expect(hostingDetails.getByText('6 months', { exact: true })).toBeVisible();
  await expect(hostingDetails.getByText('1 Nov 2099', { exact: true })).toBeVisible();
  await expect(hostingDetails.getByRole('button', { name: 'Extend hosting', exact: true })).toBeDisabled();
  await page.screenshot({ path: `/tmp/foreverlink-hosting-${testInfo.project.name}.png`, fullPage: false });
  await page.keyboard.press('Escape');
  await expect(viewHosting).toBeFocused();
  await expect(page.getByLabel('New gift PIN', { exact: true })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Create private transfer code', exact: true })).not.toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore gifts', exact: true })).toHaveCount(0);
  for (const width of testInfo.project.name.startsWith('mobile') ? [390, 320] : [1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.screenshot({ path: `/tmp/foreverlink-order-details-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Manage PIN', exact: true }).click();
  const pinInput = page.getByLabel('New gift PIN', { exact: true });
  const savePin = page.getByRole('button', { name: 'Save gift PIN', exact: true });
  await pinInput.fill('012');
  await expect(savePin).toBeDisabled();
  await pinInput.fill('0123');
  await savePin.click();
  await expect(page.getByRole('status')).toContainText('Gift PIN saved');
  expect(state.commands).toContain('personalizations.pin');
  await page.getByRole('dialog', { name: 'Manage gift PIN', exact: true }).getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My orders', exact: true, level: 1 })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Explore gifts', exact: true, includeHidden: true })).toBeAttached();
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^View order/ }).click();
  await navigation(page).getByRole('link', { name: 'Payments', exact: true }).click();
  await expectSection(page, 'Payments', 'payments');
  await navigation(page).getByRole('link', { name: 'My orders', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My orders', exact: true, level: 1 })).toBeAttached();
  await expect(page.getByRole('region', { name: 'Selected order', exact: true })).toHaveCount(0);
  expect(state.unexpected).toEqual([]);
});

test('settings action rows open focused dialogs and preserve transfer codes when reopened', async ({ page }, testInfo) => {
  const state = await setupDashboard(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/account#orders');
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^View order/ }).click();
  const settings = page.getByRole('region', { name: 'Order settings', exact: true });
  await expect(settings.locator('details')).toHaveCount(0);
  for (const name of ['View details', 'Manage PIN', 'Transfer']) await expect(settings.getByRole('button', { name, exact: true })).toBeVisible();
  expect(state.commands).not.toContain('personalizations.get');
  expect(state.commands).not.toContain('transfers.create');
  await settings.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `/tmp/foreverlink-settings-action-rows-${testInfo.project.name}.png`, fullPage: true });
  if (testInfo.project.name.startsWith('mobile')) await page.setViewportSize({ width: 320, height: 844 });
  const pinButton = settings.getByRole('button', { name: 'Manage PIN', exact: true });
  await pinButton.click();
  const pin = page.getByRole('dialog', { name: 'Manage gift PIN', exact: true });
  await expect(pin).toBeVisible();
  await expect(pin.getByLabel('New gift PIN', { exact: true })).toBeVisible();
  expect(await pin.evaluate(element => element.matches(':modal'))).toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (testInfo.project.name.startsWith('mobile')) {
    const bounds = (await pin.boundingBox())!;
    expect(Math.round(bounds.width)).toBe(320);
    expect(Math.round(bounds.y + bounds.height)).toBe(844);
  }
  await page.keyboard.press('Shift+Tab');
  expect(await pin.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.screenshot({ path: `/tmp/foreverlink-settings-pin-${testInfo.project.name}.png` });
  await page.keyboard.press('Escape');
  await expect(pin).not.toBeVisible();
  await expect(pinButton).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  state.personalizationError = 'Your saved details could not be loaded.';
  await settings.getByRole('button', { name: 'View details', exact: true }).click();
  const personalisation = page.getByRole('dialog', { name: 'Your personalisation', exact: true });
  await expect(personalisation.getByRole('alert')).toContainText('could not be loaded');
  state.personalizationError = null;
  await personalisation.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(personalisation.getByRole('region', { name: 'Saved personalisation' })).toContainText('Saved recipient');
  await expect(personalisation).toContainText('To keep writing you letters.');
  await expect(personalisation.locator('textarea,input')).toHaveCount(0);
  await personalisation.getByRole('button', { name: 'Close dialog', exact: true }).click();
  const transferButton = settings.getByRole('button', { name: 'Transfer', exact: true });
  await transferButton.click();
  const ownership = page.getByRole('dialog', { name: 'Transfer gift ownership', exact: true });
  await expect(ownership).toContainText('becomes the owner');
  expect(state.commands).not.toContain('transfers.create');
  await ownership.getByRole('button', { name: 'Create private transfer code', exact: true }).click();
  await expect(ownership.getByLabel('One-time transfer code', { exact: true })).toHaveValue('TRANSFER-DEMO-123');
  await page.keyboard.press('Escape');
  await transferButton.click();
  await expect(ownership.getByLabel('One-time transfer code', { exact: true })).toHaveValue('TRANSFER-DEMO-123');
  expect(state.commands.filter(action => action === 'transfers.create')).toHaveLength(1);
  await ownership.getByRole('button', { name: 'Revoke active transfer code', exact: true }).click();
  await expect(ownership.getByRole('status')).toContainText('transfer code is revoked');
  await page.keyboard.press('Escape');
  expect(state.unexpected).toEqual([]);
  expect(errors).toEqual([]);
});

test('preparation keeps its confirmation visible after the available settings change', async ({ page }) => {
  const records = dashboardRecords();
  records.orders = [order({ kind: 'free', personalization_locked_at: createdAt, fulfilment_status: 'submitted' })];
  records.payments = [];
  const state = await setupDashboard(page, { records });
  await page.goto('/account#orders');
  await page.getByRole('button', { name: /^View order/ }).click();
  await page.getByRole('button', { name: 'Review options', exact: true }).click();
  const preparation = page.getByRole('dialog', { name: 'Gift preparation', exact: true });
  await preparation.getByRole('button', { name: 'Prepare gift', exact: true }).click();
  await expect(preparation.getByRole('status')).toContainText('Gift prepared and released');
  await expect(preparation.getByRole('button', { name: 'Prepare gift', exact: true })).toBeDisabled();
  await preparation.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Order settings', exact: true })).toBeFocused();
  expect(state.commands.filter(action => action === 'gifts.prepare')).toHaveLength(1);
  expect(state.unexpected).toEqual([]);
});

test('legacy order details do not expose their gift URL', async ({ page }) => {
  const records = dashboardRecords();
  records.orders = [{ ...records.orders[2], template_version: 1, artifact_url: 'https://gifts.example.com/private-gift' }];
  const state = await setupDashboard(page, { records });
  await page.goto('/account#orders');
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^View order/ }).click();
  await expect(page.getByRole('heading', { name: 'Promises I Made', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^(Open my gift|Open gift|Open private preview)$/ })).toHaveCount(0);
  await expect(page.locator('a[href="https://gifts.example.com/private-gift"]')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Gift delivery', exact: true })).toBeVisible();
  expect(state.unexpected).toEqual([]);
});

test('settings save account details and update the greeting across navigation and reload', async ({ page }) => {
  const state = await setupDashboard(page, { displayName: null, providerName: 'Jordan Lee' });
  await page.goto('/account#account-settings');
  await expectSection(page, 'Account settings', 'account-settings');
  await expect(page.locator('p:visible').filter({ hasText: /(?:hi|hello|welcome).*Jordan Lee/i }).first()).toBeVisible();
  const username = page.getByLabel('Your username', { exact: true });
  await username.fill('test_change');
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(username).toHaveValue(state.profile.username);
  expect(state.patches).toHaveLength(0);
  await username.fill('alex_gifts');
  await page.getByLabel('Your name', { exact: false }).fill('Alex');
  await page.getByLabel('WhatsApp number', { exact: false }).fill('+91 98765 43210');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Your details have been saved.');
  expect(state.patches).toEqual([{ username: 'alex_gifts', display_name: 'Alex', whatsapp_number: '+919876543210' }]);
  await expect(page.locator('p:visible').filter({ hasText: /(?:hi|hello|welcome).*Alex/i }).first()).toBeVisible();
  await navigation(page).getByRole('link', { name: 'My orders', exact: true }).click();
  await expectSection(page, 'My orders', 'orders');
  await page.reload();
  await expect(page.locator('p:visible').filter({ hasText: /(?:hi|hello|welcome).*Alex/i }).first()).toBeVisible();
  await navigation(page).getByRole('link', { name: 'Account settings', exact: true }).click();
  await expect(page.getByLabel('Your username', { exact: true })).toHaveValue('alex_gifts');
  await expect(page.getByLabel('Your name', { exact: false })).toHaveValue('Alex');
  await expect(page.getByLabel('WhatsApp number', { exact: false })).toHaveValue('9876543210');
  expect(state.unexpected).toEqual([]);
});

test('profile pictures save independently, survive reload and follow existing reviews', async ({ page }, info) => {
  const state = await setupDashboard(page);
  state.profile.username = '';
  await page.goto('/account#account-settings');
  const edit = page.getByRole('button', { name: 'Change profile picture' });
  const picker = page.getByRole('dialog', { name: 'Choose a picture' });
  const save = picker.getByRole('button', { name: 'Save picture' });
  await expect(edit.locator('[data-avatar="6"]')).toBeVisible();
  await page.getByLabel('Your name', { exact: false }).fill('Unsaved name');
  await edit.click();
  const options = picker.getByRole('radio');
  await expect(options).toHaveCount(30);
  await expect(options.nth(5)).toBeFocused();
  await expect(save).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(options.nth(6)).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  expect(state.patches).toEqual([]);
  await edit.click();
  await expect(options.nth(5)).toBeChecked();
  await expect(picker.locator('[data-avatar="11"]')).toHaveCSS('background-image', /11-20.webp/);
  await picker.screenshot({ path: info.outputPath('pictures.png') });
  await options.last().check();
  await expect(picker.locator('[data-avatar="30"]')).toHaveCSS('background-position', '100% 100%');
  state.pictureError = true;
  await save.click();
  await expect(picker.getByRole('alert')).toContainText('couldn’t be saved');
  expect(state.profile.avatar_id).toBe(6);
  state.pictureError = false;
  await save.click();
  await expect(picker).toBeHidden();
  expect(state.patches).toEqual([{ avatar_id: 30 }, { avatar_id: 30 }]);
  await expect(page.getByLabel('Your name', { exact: false })).toHaveValue('Unsaved name');
  await expect(edit.locator('[data-avatar="30"]')).toBeVisible();
  await page.reload();
  await expect(edit.locator('[data-avatar="30"]')).toBeVisible();
  await page.getByRole('region', { name: 'Personal details' }).screenshot({ path: info.outputPath('profile.png') });
  await navigation(page).getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page.getByRole('article').filter({ hasText: savedReview }).locator('[data-avatar="30"]')).toBeVisible();
  expect(state.unexpected).toEqual([]);
});

test('review forms open on request and deletion requires explicit confirmation', async ({ page }) => {
  const state = await setupDashboard(page, { eligibleReview: true });
  await page.goto('/account#reviews');
  await expect(page.getByText(savedReview, { exact: true })).toBeVisible();
  await expect(page.getByLabel('Your review', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Delete my review', exact: true }).click();
  expect(state.commands).not.toContain('reviews.delete');
  await page.getByRole('button', { name: 'Keep review', exact: true }).click();
  await expect(page.getByText(savedReview, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete my review', exact: true }).click();
  await page.getByRole('button', { name: 'Delete review', exact: true }).click();
  await expect(page.getByText(savedReview, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Write a review', exact: true }).click();
  await page.getByRole('combobox', { name: 'Gift to review', exact: true }).selectOption(state.records.orders[2].id);
  await page.getByLabel('Your review', { exact: true }).fill('A thoughtful little gift, beautifully brought to life.');
  await expect(page.getByRole('button', { name: 'Publish my review', exact: true })).toBeDisabled();
  await page.getByRole('radio', { name: '4 stars' }).check();
  await page.getByRole('button', { name: 'Publish my review', exact: true }).click();
  await expect(page.getByRole('img', { name: '4 out of 5 stars' })).toBeVisible();
  await expect(page.getByText('A thoughtful little gift, beautifully brought to life.', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Your review is published.');
  expect(state.commands.filter(action => action === 'reviews.delete')).toHaveLength(1);
  expect(state.unexpected).toEqual([]);
});

test('draft deletion requires confirmation and removes the draft from the list', async ({ page }) => {
  const state = await setupDashboard(page);
  await page.goto('/account#orders');
  const draft = orderCard(page, 'FL-ORDER-101101');
  await draft.getByRole('button', { name: /View draft/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Hold Me Close' });
  await dialog.getByRole('button', { name: 'Delete draft', exact: true }).click();
  expect(state.commands).not.toContain('orders.cancel');
  await dialog.getByRole('button', { name: 'Keep draft', exact: true }).click();
  await dialog.getByRole('button', { name: 'Delete draft', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm delete', exact: true }).click();
  await expect(draft).toHaveCount(0);
  expect(state.commands.filter(action => action === 'orders.cancel')).toHaveLength(1);
  expect(state.unexpected).toEqual([]);
});

test('device drafts appear once, resume saved personalisation, and can be deleted', async ({ page }) => {
  await setupDashboard(page);
  await page.goto('/account#orders');
  await page.evaluate(async userId => {
    const modulePath = '/app/components/personalisation/draft-store.ts';
    const store = await import(modulePath);
    const product = { id: '790ad66f-c9b9-470b-b10d-4556f3a3c202', slug: 'melody-secret', template_key: 'melody-secret', kind: 'paid' };
    const session = store.newJourneySession(product);
    session.draft.recipient = 'A saved surprise';
    session.draft.message = 'These words should survive leaving the journey.';
    session.ownerUserId = userId;
    session.step = 'drafts';
    await store.saveJourneySession('melody-secret', session);
  }, userId);
  await page.reload();
  await page.getByRole('button', { name: 'Draft', exact: true }).click();
  const local = page.getByRole('article').filter({ hasText: 'Saved on this device' });
  await expect(local).toHaveCount(1);
  await local.getByRole('button', { name: /View draft/ }).click();
  await page.getByRole('dialog', { name: 'Melody Secret' }).getByRole('link', { name: 'Continue personalising' }).click();
  await expect(page.getByRole('heading', { name: 'Make it personal.', exact: true })).toBeVisible();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('A saved surprise');
  await page.goto('/account#orders');
  await local.getByRole('button', { name: /View draft/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Melody Secret' });
  await dialog.getByRole('button', { name: 'Delete draft', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm delete', exact: true }).click();
  await expect(local).toHaveCount(0);
  await page.reload();
  await expect(local).toHaveCount(0);
});

test('continue personalising resumes the selected account order with its saved content', async ({ page }) => {
  const state = await setupDashboard(page);
  await page.goto('/account#orders');
  await orderCard(page, 'FL-ORDER-101101').getByRole('button', { name: /View draft/ }).click();
  await page.getByRole('dialog', { name: 'Hold Me Close' }).getByRole('link', { name: 'Continue personalising' }).click();
  await expect(page).toHaveURL(/personalise\/hold-me-close\?order=ac69f0aa-fd5c-4b19-917f-48a0cba8a101#personalisation$/);
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Saved recipient');
  expect(state.commands).toContain('checkout.resume');
  expect(state.commands).not.toContain('orders.draft');
});

test('resuming an account order preserves another device draft for the same product', async ({ page }) => {
  await setupDashboard(page);
  await page.goto('/account#orders');
  await page.evaluate(async userId => {
    const modulePath = '/app/components/personalisation/draft-store.ts';
    const store = await import(modulePath);
    const session = store.newJourneySession({ template_key: 'hold-me-close', kind: 'paid' });
    session.ownerUserId = userId;
    session.draft.recipient = 'Keep my other draft';
    session.draft.message = 'Do not replace these saved words.';
    session.draft.photos = ['local-memory'];
    session.files['local-memory'] = new File(['saved bytes'], 'memory.png', { type: 'image/png' });
    await store.saveJourneySession('hold-me-close', session);
  }, userId);
  await page.reload();
  await orderCard(page, 'FL-ORDER-101101').getByRole('button', { name: /View draft/ }).click();
  await page.getByRole('dialog', { name: 'Hold Me Close' }).getByRole('link', { name: 'Continue personalising' }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Saved recipient');
  await page.goto('/account#orders');
  const otherDraft = page.getByRole('article').filter({ hasText: 'Saved on this device' });
  await expect(otherDraft).toHaveCount(1);
  await otherDraft.getByRole('button', { name: /View draft/ }).click();
  await page.getByRole('dialog', { name: 'Hold Me Close' }).getByRole('link', { name: 'Continue personalising' }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Keep my other draft');
  const preserved = await page.evaluate(async userId => {
    const modulePath = '/app/components/personalisation/draft-store.ts';
    const drafts = await (await import(modulePath)).listJourneyDrafts(userId);
    const saved = drafts.find((draft: { session: { draft: { recipient: string } } }) => draft.session.draft.recipient === 'Keep my other draft');
    return saved?.session.files['local-memory'].text();
  }, userId);
  expect(preserved).toBe('saved bytes');
  await page.getByRole('button', { name: 'Save & exit', exact: true }).click();
  await expect(page).toHaveURL(/\?draft=.*#drafts$/);
  await page.reload();
  await page.getByRole('button', { name: 'Continue my gift', exact: true }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Keep my other draft');
});

test('delivery status follows release and receipts without timed transitions', async ({ page }) => {
  const confirmedAt = new Date('2026-11-15T08:00:00Z');
  await page.clock.install({ time: confirmedAt });
  const records: AccountRecords = { orders: [order({ paid_at: confirmedAt.toISOString(), fulfilment_status: 'submitted' })], tickets: [], payments: [] };
  const state = await setupDashboard(page, { records });
  await page.goto('/account#orders');
  await expect(page.getByText('Preparing', { exact: true })).toBeVisible();
  Object.assign(state.records.orders[0], { released_at: confirmedAt.toISOString(), hosting_active: true, fulfilment_status: 'released' });
  await page.clock.fastForward(15000);
  await expect(page.getByText('Delivering', { exact: true })).toBeVisible();
  state.records.orders[0].delivery_status = [{ channel: 'whatsapp', status: 'awaiting_manual_delivery' }];
  await page.clock.fastForward(360000);
  await expect(page.getByText('WhatsApp pending', { exact: true })).toBeVisible();
  await expect(page.getByText('Delivery delayed', { exact: true })).toHaveCount(0);
  state.records.orders[0].delivery_status = [{ channel: 'email', status: 'delivered' }];
  await page.reload();
  await expect(page.getByText('Delivered', { exact: true }).filter({ visible: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Delivered', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-101101')).toBeVisible();
});

test('mobile account capsules remain usable at 390px and 320px with a long provider name', async ({ page, isMobile }, testInfo) => {
  test.skip(!isMobile, 'The desktop project is covered by the section-navigation scenario.');
  const name = 'Alexandra Catherine Montgomery-Wellington with a very long display name';
  await setupDashboard(page, { displayName: null, providerName: name });
  await page.goto('/account#orders');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('p:visible').filter({ hasText: new RegExp(`(?:hi|hello|welcome).*${name}`, 'i') }).first()).toBeVisible();
    await navigation(page).getByRole('link', { name: 'Account settings', exact: true }).click();
    await expectSection(page, 'Account settings', 'account-settings');
    await expect(page.getByLabel('Your username', { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await navigation(page).getByRole('link', { name: 'My orders', exact: true }).click();
    await expectSection(page, 'My orders', 'orders');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `/tmp/foreverlink-dashboard-${width}-${testInfo.project.name}.png`, fullPage: true });
  }
});

test('loading, empty sections, and a failed order request give meaningful recovery', async ({ page }) => {
  const state = await setupDashboard(page, { records: { orders: [], tickets: [], payments: [] }, delayOrders: true });
  await page.goto('/account#orders');
  await expect(page.getByRole('status').filter({ hasText: /Loading your account records/i })).toBeVisible();
  state.releaseOrders();
  await expect(page.getByText(/your next little gesture|your saved drafts/i).first()).toBeVisible();
  await navigation(page).getByRole('link', { name: 'Custom requests', exact: true }).click();
  await expect(page.getByText(/no custom requests|start a custom request|haven.t.*request/i).first()).toBeVisible();
  await navigation(page).getByRole('link', { name: 'Payments', exact: true }).click();
  await expect(page.getByText(/no payments|payments.*appear|payments.*yet/i).first()).toBeVisible();
  await navigation(page).getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page.getByText(/not posted a review|no reviews|no review.*yet/i).first()).toBeVisible();
  state.records = dashboardRecords();
  state.ordersError = 'We could not load your orders. Please retry.';
  await page.goto('/account#orders');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText(state.ordersError);
  state.ordersError = null;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-101101')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(state.unexpected).toEqual([]);
});

test('signed-out account links retain the authentication form', async ({ page }) => {
  await setupDashboard(page, { signedIn: false });
  await page.goto('/account#orders');
  await expect(page).toHaveTitle('Your account — Forever Link');
  await expect(page.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with email', exact: true })).toBeVisible();
  await expect(navigation(page)).toHaveCount(0);
  await expect(page.getByLabel('Your username', { exact: true })).toHaveCount(0);
});
