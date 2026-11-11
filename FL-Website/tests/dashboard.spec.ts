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
    delivered_at: null, expires_at: null, released_at: null, hosting_active: false,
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
        ready_at: createdAt, released_at: createdAt, hosting_active: true, artifact_available: true,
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
    profile: { id: userId, username: 'aarav',
      display_name: options.displayName === undefined ? 'Aarav' : options.displayName,
      whatsapp_number: null as string | null, whatsapp_verified_at: null, created_at: createdAt, updated_at: createdAt },
    records: options.records ?? dashboardRecords(), ordersError: null as string | null,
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
          price_minor: 6900, currency: 'INR', published: true, image_url: `/assets/store/gift-${({ 'hold-me-close': 3, 'melody-secret': 2, 'promises-i-made': 5, 'valentine-edition': 1 } as Record<string, number>)[saved.template_key || 'hold-me-close']}.webp` })),
        capabilities: { payments_enabled: true, payments_mode: 'test', guest_checkout_enabled: false,
          free_claims_enabled: false, artifacts_enabled: true },
      } });
      if (action === 'reviews.eligibility') return json({ data: { orders: options.eligibleReview ? [state.records.orders[2]] : [], reviews: state.records.orders.length ? state.reviews : [] } });
      if (action === 'reviews.delete') { state.reviews = state.reviews.filter(review => review.id !== payload.review_id); return json({ data: { deleted: true } }); }
      if (action === 'reviews.create') { state.reviews.push({ id: 'new-review', order_id: payload.order_id, product_title: 'Promises I Made', rating: payload.rating, body: payload.body, is_featured: false }); return json({ data: { saved: true } }); }
      if (action === 'orders.cancel') { state.records.orders = state.records.orders.map(saved => saved.id === payload.order_id ? { ...saved, status: 'cancelled', fulfilment_status: 'cancelled' } : saved); return json({ data: { cancelled: true } }); }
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

test('order filters and selected details preserve gift controls and test-payment restrictions', async ({ page }) => {
  const state = await setupDashboard(page);
  state.records.orders.push(order({ id: 'ac69f0aa-fd5c-4b19-917f-48a0cba8a505', reference: 'FL-ORDER-505505', role: 'purchaser',
    status: 'released', fulfilment_status: 'released', paid_at: createdAt, released_at: createdAt, hosting_active: true, artifact_available: undefined }));
  await page.goto('/account#orders');
  for (const saved of state.records.orders) await expect(orderCard(page, saved.reference)).toBeVisible();
  await page.getByRole('button', { name: 'In progress', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-101101')).toBeVisible();
  await expect(orderCard(page, 'FL-ORDER-202202')).toBeVisible();
  await expect(orderCard(page, 'FL-ORDER-303303')).toHaveCount(0);
  await expect(orderCard(page, 'FL-ORDER-404404')).toHaveCount(0);
  await expect(orderCard(page, 'FL-ORDER-505505')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ready to share', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-303303')).toBeVisible();
  // A captured Razorpay test payment alone must never make an unreleased gift shareable.
  await expect(orderCard(page, 'FL-ORDER-202202')).toHaveCount(0);
  await orderCard(page, 'FL-ORDER-303303').getByRole('button', { name: /^(Continue|View order)( |$)/ }).click();
  await expect(page.getByRole('button', { name: 'Copy share link', exact: true })).toBeVisible();
  await expect(page.getByLabel('New gift PIN', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  await page.getByRole('button', { name: 'All orders', exact: true }).click();
  await orderCard(page, 'FL-ORDER-101101').getByRole('button', { name: /^(Continue|View order)( |$)/ }).click();
  await expect(page.getByText('Edit personalization', { exact: true })).toBeVisible();
  await page.getByText('Manage this order', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel draft', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Melody Secret', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  await orderCard(page, 'FL-ORDER-202202').getByRole('button', { name: /^(Continue|View order)( |$)/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Test payment confirmed.' })).toBeVisible();
  await expect(page.getByText(/Your gift has not been released and hosting has not started/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to my orders', exact: true }).click();
  await page.getByRole('button', { name: 'Archived', exact: true }).click();
  await expect(orderCard(page, 'FL-ORDER-404404')).toBeVisible();
  await expect(orderCard(page, 'FL-ORDER-505505')).toContainText('Purchase history');
  await expect(orderCard(page, 'FL-ORDER-303303')).toHaveCount(0);
  expect(state.unexpected).toEqual([]);
});

test('settings save account details and update the greeting across navigation and reload', async ({ page }) => {
  const state = await setupDashboard(page, { displayName: null, providerName: 'Jordan Lee' });
  await page.goto('/account#account-settings');
  await expectSection(page, 'Account settings', 'account-settings');
  await expect(page.locator('p:visible').filter({ hasText: /(?:hi|hello|welcome).*Jordan Lee/i }).first()).toBeVisible();
  await page.getByLabel('Your username', { exact: true }).fill('alex_gifts');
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
  await expect(page.getByLabel('WhatsApp number', { exact: false })).toHaveValue('+919876543210');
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
  await page.getByRole('button', { name: 'Publish my review', exact: true }).click();
  await expect(page.getByText('A thoughtful little gift, beautifully brought to life.', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Your review is published.');
  expect(state.commands.filter(action => action === 'reviews.delete')).toHaveLength(1);
  expect(state.unexpected).toEqual([]);
});

test('draft cancellation stays secondary and requires confirmation before saving', async ({ page }) => {
  const state = await setupDashboard(page);
  await page.goto('/account#orders');
  await orderCard(page, 'FL-ORDER-101101').getByRole('button', { name: /^Continue / }).click();
  await page.getByText('Manage this order', { exact: true }).click();
  await page.getByRole('button', { name: 'Cancel draft', exact: true }).click();
  expect(state.commands).not.toContain('orders.cancel');
  await page.getByRole('button', { name: 'Keep draft', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel draft', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation', exact: true }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prepare gift', exact: true })).toHaveCount(0);
  expect(state.commands.filter(action => action === 'orders.cancel')).toHaveLength(1);
  expect(state.unexpected).toEqual([]);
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
