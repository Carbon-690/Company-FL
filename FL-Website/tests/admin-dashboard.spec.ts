import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { BackendProduct, CustomTicket, OrderSummary, PaymentSummary } from '../app/lib/backend';

const host = 'https://wbmymigalgpaictdhxhq.supabase.co';
const now = '2026-11-07T10:00:00Z';
const user = { id: '97b21306-6955-419e-93d5-779970e3810a', email: 'admin@example.com', email_confirmed_at: now, is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: now };
const candidate = { user_id: '4daa7549-c2f5-4cef-8892-d348a10899b1', email: 'maya@example.com', username: 'maya_gifts', created_at: now };
const sections = [
  ['Overview', 'overview'], ['Gift Catalogue', 'catalogue'], ['Coupons', 'coupons'], ['Store Orders', 'orders'],
  ['WhatsApp Delivery', 'whatsapp'], ['Custom Orders', 'custom-orders'], ['Reviews', 'reviews'], ['Customers & Support', 'support'],
  ['Operations', 'operations'], ['Admin Access', 'access'],
] as const;
type Command = { action: string; payload: Record<string, unknown> };
type Boundary = { calls: Command[]; pageErrors: string[]; unsupported: string[]; allowCouponLists: () => void };
const boundaries = new WeakMap<Page, Boundary>();

/** Mock only external Auth, PostgREST and Edge API boundaries; keep the real admin UI. */
async function boundary(page: Page, { admin = true, failedSaves = 0, failedCreates = 0, failedRemovals = 0, couponListsUnavailable = false, showCouponAttention = false } = {}) {
  const result: Boundary = { calls: [], pageErrors: [], unsupported: [], allowCouponLists: () => { couponListsUnavailable = false; } };
  boundaries.set(page, result);
  page.on('pageerror', error => result.pageErrors.push(error.message));
  const products: BackendProduct[] = [
    { id: 'gift-valentine', title: 'Valentine Edition', slug: 'valentine-edition', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'valentine-edition', tagline: 'A little world for your favourite person', head_description: 'A personal Valentine surprise.', sub_description: 'Photos, memories and a message to keep.', personalization_description: 'Add your favourite photos and a personal note.', template_version: 2, hosting_months: 6, categories: ['Love', 'Anniversary'], search_keywords: 'valentine love', feature_badges: [{ label: 'Personalised', icon: 'heart' }], detail_steps: [{ title: 'Make it yours', description: 'Add memories and a message.' }] },
    { id: 'gift-melody', title: 'Melody Secret', slug: 'melody-secret', kind: 'paid', price_minor: 9900, currency: 'INR', published: false, template_key: 'melody-secret', template_version: 2, hosting_months: 12, categories: ['Music'] },
  ];
  const coupons: Array<{
    id: string; code: string; product_id: string | null; discount_bps: number; redemption_limit: number;
    active: boolean; completed: number; pending: number; available: number; needs_attention: number;
  }> = showCouponAttention ? [{ id: 'coupon-late', code: 'LATE10', product_id: null, discount_bps: 1000, redemption_limit: 5, active: true, completed: 1, pending: 2, available: 2, needs_attention: 1 }] : [];
  const couponAttention = showCouponAttention ? [{ code: 'LATE10', order_reference: 'FL-O-AWAITING202', provider_payment_id: 'pay_late_example', detected_at: now }] : [];
  const order = (overrides: Partial<OrderSummary>): OrderSummary => ({ id: 'order-released', reference: 'FL-O-RELEASED101', product_id: products[0].id, product_title: products[0].title, kind: 'paid', status: 'RELEASED', fulfilment_status: 'released', amount_minor: 6900, currency: 'INR', created_at: now, paid_at: now, ready_at: now, released_at: now, delivered_at: null, expires_at: '2027-05-07T10:00:00Z', hosting_active: true, content_deleted_at: null, template_key: 'valentine-edition', template_version: 2, hosting_value: 6, hosting_unit: 'months', ...overrides });
  const orders = [
    order({
      delivery: { email: 'arjun.delivery.for.anniversary@example.com', whatsapp: '+919876543210' },
      delivery_status: [
        { channel: 'email', status: 'delivered', destination_masked: 'a***@example.com', delivered_at: now },
        { channel: 'whatsapp', status: 'queued', destination_masked: '***3210' },
      ],
    }),
    order({ id: 'order-awaiting', reference: 'FL-O-AWAITING202', product_id: products[1].id, product_title: products[1].title, status: 'AWAITING_PAYMENT', fulfilment_status: 'draft', amount_minor: 9900, paid_at: null, ready_at: null, released_at: null, expires_at: null, hosting_active: false }),
    order({ id: 'order-expired', reference: 'FL-O-EXPIRED303', status: 'EXPIRED', fulfilment_status: 'expired', delivered_at: now, expires_at: '2026-11-08T10:00:00Z', hosting_active: false, content_deleted_at: '2026-11-09T10:00:00Z' }),
  ];
  const ticket = (overrides: Partial<CustomTicket>): CustomTicket => ({ id: 'custom-anniversary', reference: 'FL-C-ANNIVERSARY101', status: 'REQUESTED', created_at: now, brief: 'A memory book for our tenth anniversary, with family photos and a favourite song.', scope: null, revision_terms: null, amount_minor: null, currency: null, order_id: null, design_started_at: null, approval_recorded_at: null, released_at: null, cancellation_requested_at: null, refund_entitlement: null, hosting_months: 6, ...overrides });
  const tickets = [ticket({}), ticket({ id: 'custom-birthday', reference: 'FL-C-BIRTHDAY202', status: 'QUOTED', brief: 'An interactive birthday surprise for my sister.', scope: 'Six memories and a personal letter.', revision_terms: 'Two rounds of revisions.', amount_minor: 249900, currency: 'INR', order_id: 'custom-order-202' })];
  const support = [
    { id: 'support-delivery', reference: 'FL-S-DELIVERY101', subject: 'Please check the delivery email', message: 'My gift is released, but the recipient has not received the email. Could you check the delivery status?', status: 'open', email: 'arjun@example.com', order_reference: orders[0].reference, created_at: now },
    { id: 'support-hosting', reference: 'FL-S-HOSTING202', subject: 'Hosting extension question', message: 'Can I extend hosting for our anniversary gift?', status: 'in_progress', email: 'riya@example.com', order_reference: orders[2].reference, created_at: now },
  ];
  const payments: PaymentSummary[] = [
    { id: 'payment-captured', order_id: orders[0].id, amount_minor: 6900, currency: 'INR', status: 'CAPTURED', purpose: 'purchase', created_at: now, provider_mode: 'test' },
    { id: 'payment-pending', order_id: orders[1].id, amount_minor: 9900, currency: 'INR', status: 'CREATED', purpose: 'purchase', created_at: now, provider_mode: 'test' },
  ];
  const jobs = [
    { id: 'job-delivery-failed', kind: 'send_gift_email', status: 'failed', attempts: 3, available_at: now, last_error: 'Email provider timed out before accepting the request.' },
    { id: 'job-cleanup-queued', kind: 'delete_expired_content', status: 'queued', attempts: 0, available_at: now, last_error: null },
  ];
  const settings = { busy_period: false };
  const deliveries = [
    { id: 'delivery-email', order_id: orders[0].id, channel: 'email', destination: 'previous@example.com', destination_masked: 'p***@example.com', purpose: 'gift_release', status: 'accepted', accepted_at: now, delivered_at: null, failed_at: null, created_at: now },
    { id: 'delivery-whatsapp', order_id: orders[2].id, channel: 'whatsapp', purpose: 'gift_release', status: 'delivered', accepted_at: now, delivered_at: now, failed_at: null, created_at: now },
  ];
  const members = [{ user_id: user.id, email: user.email, username: 'fl_admin', created_at: now }];
  const reviews = [
    { id: 'review-valentine', product_title: products[0].title, attribution: 'Ananya', rating: 5, body: 'The memories and the personal note made our anniversary special.', created_at: now, is_featured: false },
    { id: 'review-custom', product_title: 'Custom order', attribution: 'Kabir', rating: 4, body: 'A thoughtful birthday surprise, delivered just as we imagined.', created_at: now, is_featured: true },
  ];
  await page.addInitScript(({ user, host }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp, iss: `${host}/auth/v1` })}.external-provider-fixture`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token', JSON.stringify({ access_token, token_type: 'bearer', refresh_token: 'fixture-refresh', expires_in: 3600, expires_at: exp, user }));
  }, { user, host });
  await page.route(`${host}/**`, async route => {
    const request = route.request(), url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    const json = (body: unknown, status = 200) => route.fulfill({ headers, status, contentType: 'application/json', body: JSON.stringify(body) });
    const data = (value: unknown) => json({ data: value });
    const unsupported = (detail: string) => {
      result.unsupported.push(detail);
      return json({ error: { code: 'UNEXPECTED_FIXTURE_CALL', message: 'Unexpected external call in admin dashboard fixture.' } }, 400);
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/user') return json(user);
    // A direct visit can request the prerendered cover before the fixture catalogue replaces it.
    if (request.method() === 'GET' && url.pathname.startsWith('/storage/v1/object/public/foreverlink-catalog/products/')) {
      return route.fulfill({ headers, path: 'public/assets/store/gift-1.webp', contentType: 'image/webp' });
    }
    if (url.pathname === '/rest/v1/profiles') return json({ id: user.id, username: 'fl_admin', display_name: 'Admin', whatsapp_number: null });
    if (url.pathname !== '/functions/v1/foreverlink-api') return unsupported(`${request.method()} ${url.pathname}`);
    const command = request.postDataJSON() as Command;
    result.calls.push(command);
    const { action, payload } = command;
    if (action === 'admin.status') return data({ is_admin: admin });
    if (action === 'catalog.list') return data({ products: products.filter(product => product.published), capabilities: {} });
    if (action === 'reviews.list') return data({ reviews: [] });
    if (!admin) return unsupported(`Unauthorized frontend call: ${action}`);
    if (action === 'admin.overview') return data({ products, orders, tickets, support_requests: support, jobs, payments, settings });
    if (action === 'admin.coupons.list') {
      if (couponListsUnavailable) return json({ error: { code: 'DOMAIN_ERROR', message: 'Coupon records could not be loaded.' } }, 503);
      return data({ coupons, attention: couponAttention });
    }
    if (action === 'admin.coupons.create') {
      const { code, product_id, discount_bps, redemption_limit } = payload;
      if (typeof code !== 'string' || (product_id !== null && typeof product_id !== 'string') || typeof discount_bps !== 'number' || typeof redemption_limit !== 'number') return unsupported(`${action}: invalid coupon`);
      coupons.push({ id: `coupon-${code}`, code, product_id, discount_bps, redemption_limit, active: true, completed: 0, pending: 0, available: redemption_limit, needs_attention: 0 });
      return data({});
    }
    if (action === 'admin.coupons.set_active') {
      const coupon = coupons.find(item => item.id === payload.coupon_id);
      if (!coupon || typeof payload.active !== 'boolean') return unsupported(`${action}: invalid coupon`);
      coupon.active = payload.active;
      return data({});
    }
    if (action === 'admin.catalog.media.pending') return data({ deletions: [] });
    if (action === 'admin.catalog.create') {
      if (failedCreates-- > 0) return json({ error: { code: 'DOMAIN_ERROR', message: 'This URL slug is already in use.' } }, 409);
      const product: BackendProduct = { id: 'gift-new', slug: '', title: '', kind: Number(payload.price_minor) === 0 ? 'free' : 'paid', price_minor: 0, currency: 'INR', template_key: '', ...payload, published: false };
      products.push(product);
      return data({ product });
    }
    if (action === 'admin.catalog.remove') {
      if (failedRemovals-- > 0) return json({ error: { code: 'DOMAIN_ERROR', message: 'The gift could not be removed. Please try again.' } }, 409);
      const index = products.findIndex(product => product.id === payload.product_id);
      if (index < 0) return unsupported(`${action}: unknown product`);
      products.splice(index, 1);
      return data({ removed: true, product_id: payload.product_id });
    }
    if (action === 'admin.catalog.update') {
      if (failedSaves-- > 0) return json({ error: { code: 'DOMAIN_ERROR', message: 'The catalogue change could not be saved. Please try again.' } }, 409);
      const index = products.findIndex(product => product.id === payload.product_id);
      if (index < 0) return unsupported(`${action}: unknown product`);
      const { product_id: _productId, ...patch } = payload;
      products[index] = { ...products[index], ...patch };
      return data({ product: products[index] });
    }
    if (action === 'admin.support.update') {
      const item = support.find(item => item.id === payload.request_id);
      if (!item || typeof payload.status !== 'string') return unsupported(`${action}: invalid request`);
      item.status = payload.status;
      return data({ request: item });
    }
    if (action === 'admin.delivery.whatsapp_queue') return data({ pending: [], sent: [], sent_today: 0, paid_today: 1, pending_count: 0, server_now: now });
    if (action === 'admin.operations') return data({ jobs, delivery_attempts: deliveries, counters: { active_hosting: 12, failed_jobs: jobs.filter(job => job.status === 'failed').length, pending_deliveries: 2 }, settings });
    if (action === 'admin.jobs.retry') {
      const job = jobs.find(job => job.id === payload.job_id);
      if (!job) return unsupported(`${action}: unknown job`);
      job.status = 'queued'; job.last_error = null;
      return data({ job });
    }
    if (action === 'admin.settings.update') { settings.busy_period = payload.busy_period === true; return data({ settings }); }
    if (action === 'admin.members.list') return data({ members });
    if (action === 'admin.members.lookup') return data({ member: payload.email === candidate.email ? candidate : null });
    if (action === 'admin.members.add') {
      if (payload.user_id !== candidate.user_id) return unsupported(`${action}: unexpected candidate`);
      members.push(candidate); return data({ member: candidate });
    }
    if (action === 'admin.reviews.list') return data({ reviews });
    if (action === 'admin.reviews.feature') {
      const review = reviews.find(review => review.id === payload.review_id);
      if (!review || typeof payload.is_featured !== 'boolean') return unsupported(`${action}: invalid review`);
      review.is_featured = payload.is_featured; return data({ review });
    }
    return unsupported(action);
  });
  return result;
}

const nav = (page: Page) => page.getByRole('navigation', { name: 'Administration sections' });
async function section(page: Page, label: typeof sections[number][0]) {
  await nav(page).getByRole('link', { name: label, exact: true }).click();
  await expect(page.getByRole('heading', { name: label, level: 1, exact: true })).toBeVisible();
}
async function sectionRecordsReady(page: Page, hash: typeof sections[number][1]) {
  const content = {
    overview: page.getByText('Catalogue products', { exact: true }),
    catalogue: page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }),
    coupons: page.getByRole('heading', { name: 'No coupons yet', exact: true }),
    orders: page.getByRole('button', { name: 'View order FL-O-RELEASED101', exact: true }),
    'custom-orders': page.getByRole('button', { name: 'View request FL-C-ANNIVERSARY101', exact: true }),
    reviews: page.getByText(/Ananya/),
    support: page.getByRole('button', { name: 'View request FL-S-DELIVERY101', exact: true }),
    whatsapp: page.getByText('No deliveries waiting'),
    operations: page.getByRole('button', { name: 'Save admission setting', exact: true }),
    access: page.getByRole('heading', { name: 'fl_admin', exact: true }),
  };
  await expect(content[hash]).toBeVisible();
}
async function screenshot(page: Page, name: string, info: TestInfo) {
  await page.screenshot({ path: `/tmp/foreverlink-admin-${name}-${info.project.name}.png`, fullPage: true });
}
async function noDocumentOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

test.afterEach(async ({ page }) => {
  const state = boundaries.get(page);
  expect(state?.pageErrors, 'The admin UI should have no uncaught page errors').toEqual([]);
  expect(state?.unsupported, 'All external calls should use the supported API boundary').toEqual([]);
});

test('customer access is denied before any privileged records or actions are requested', async ({ page }) => {
  const state = await boundary(page, { admin: false });
  await page.goto('/admin#coupons');
  await expect(page.getByRole('heading', { name: 'Admin access required' })).toBeVisible();
  await expect(nav(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Save product|Appoint administrator|Retry job/ })).toHaveCount(0);
  expect(state.calls.filter(call => call.action !== 'admin.status')).toEqual([]);
});

test('coupon scope, decimal percentage and count are saved and the coupon can be disabled and re-enabled', async ({ page }) => {
  const state = await boundary(page);
  await page.goto('/admin#coupons');
  await expect(page.getByRole('heading', { name: 'No coupons yet', exact: true })).toBeVisible();

  const scope = page.getByLabel('Applies to');
  await expect(scope.getByRole('option')).toHaveText(['All eligible gifts', 'Valentine Edition']);
  await scope.selectOption({ label: 'Valentine Edition' });
  await page.getByLabel('Coupon code').fill('  love12  ');
  await page.getByLabel('Discount percentage').fill('12.345');
  await page.getByLabel('Redemption limit').fill('4');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('up to two decimal places');
  expect(state.calls.some(call => call.action === 'admin.coupons.create')).toBe(false);

  await page.getByLabel('Discount percentage').fill('12.35');
  await page.getByLabel('Redemption limit').fill('4.5');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('positive whole number');
  expect(state.calls.some(call => call.action === 'admin.coupons.create')).toBe(false);

  await page.getByLabel('Redemption limit').fill('4');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  const coupon = page.getByRole('article', { name: 'LOVE12', exact: true });
  await expect(coupon).toContainText('12.35% off');
  await expect(coupon).toContainText('Valentine Edition');
  expect(state.calls.find(call => call.action === 'admin.coupons.create')?.payload).toEqual({ code: 'LOVE12', product_id: 'gift-valentine', discount_bps: 1235, redemption_limit: 4 });

  await coupon.getByRole('button', { name: 'Disable LOVE12', exact: true }).click();
  await expect(coupon).toContainText('Disabled');
  await coupon.getByRole('button', { name: 'Enable LOVE12', exact: true }).click();
  await expect(coupon).toContainText('Active');
  expect(state.calls.filter(call => call.action === 'admin.coupons.set_active').map(call => call.payload)).toEqual([
    { coupon_id: 'coupon-LOVE12', active: false },
    { coupon_id: 'coupon-LOVE12', active: true },
  ]);

  await expect(scope).toHaveValue('');
  await page.getByLabel('Coupon code').fill('all100');
  await page.getByLabel('Discount percentage').fill('100');
  await page.getByLabel('Redemption limit').fill('1');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('article', { name: 'ALL100', exact: true })).toContainText('All eligible gifts');
  expect(state.calls.filter(call => call.action === 'admin.coupons.create').at(-1)?.payload).toEqual({ code: 'ALL100', product_id: null, discount_bps: 10000, redemption_limit: 1 });
  await noDocumentOverflow(page);
});

test('coupon records recover from a load error and show late captures that need payment review', async ({ page }) => {
  const state = await boundary(page, { couponListsUnavailable: true, showCouponAttention: true });
  await page.goto('/admin#coupons');
  await expect(page.getByRole('alert')).toContainText('Coupon records could not be loaded');
  state.allowCouponLists();
  await page.getByRole('button', { name: 'Refresh coupons', exact: true }).click();

  const coupon = page.getByRole('article', { name: 'LATE10', exact: true });
  await expect(coupon).toContainText('Completed1');
  await expect(coupon).toContainText('Pending2');
  await expect(coupon).toContainText('Available2');
  await expect(coupon).toContainText('Limit5');
  await expect(coupon).toContainText('1 needs attention');
  const attention = page.getByRole('region', { name: 'Payments needing attention' });
  await expect(attention).toContainText('pay_late_example');
  await expect(attention).toContainText('LATE10');
  await expect(attention).toContainText('FL-O-AWAITING202');
  await attention.getByRole('button', { name: 'View order FL-O-AWAITING202', exact: true }).click();
  await expect(page.getByRole('article', { name: 'FL-O-AWAITING202', exact: true })).toBeVisible();
});

test('the overview links directly to failed jobs and open requests, with every section reachable at 320px', async ({ page }) => {
  await boundary(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/admin');
  const attention = page.getByRole('region', { name: 'Needs attention' });
  await attention.getByRole('link', { name: '1 failed job' }).click();
  await sectionRecordsReady(page, 'operations');
  await page.goBack();
  await attention.getByRole('link', { name: '2 open support requests' }).click();
  await sectionRecordsReady(page, 'support');
  const toggle = page.getByRole('button', { name: 'All sections' });
  await toggle.click();
  await expect(nav(page).getByRole('link')).toHaveCount(sections.length);
  await section(page, 'Admin Access');
  await sectionRecordsReady(page, 'access');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav(page).getByRole('link', { name: 'Admin Access' })).toBeInViewport({ ratio: 1 });
  await noDocumentOverflow(page);
});

test('sections have durable URLs, browser history and a contained mobile navigation strip', async ({ page }, info) => {
  if (!info.project.use.isMobile) await page.setViewportSize({ width: 1487, height: 1058 });
  await boundary(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Overview', level: 1, exact: true })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute('aria-current', 'page');
  for (const [label, hash] of sections) {
    const link = nav(page).getByRole('link', { name: label, exact: true });
    await expect(link).toHaveAttribute('href', new RegExp(`#${hash}$`));
    await section(page, label);
    await expect(page).toHaveURL(new RegExp(`#${hash}$`));
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);
    await sectionRecordsReady(page, hash);
    await noDocumentOverflow(page);
    await screenshot(page, hash, info);
  }
  await page.goto('/admin#overview');
  await page.getByRole('button', { name: 'View order FL-O-RELEASED101', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Back to store orders', exact: true })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'View all', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'View order FL-O-RELEASED101', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View order FL-O-AWAITING202', exact: true })).toBeVisible();
  await page.goto('/admin#catalogue');
  await expect(page.getByRole('heading', { name: 'Gift Catalogue', level: 1, exact: true })).toBeVisible();
  await section(page, 'Store Orders');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Gift Catalogue', level: 1, exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Store Orders', level: 1, exact: true })).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await section(page, 'Admin Access');
    await expect(nav(page).getByRole('link', { name: 'Admin Access', exact: true })).toHaveAttribute('aria-current', 'page');
    await noDocumentOverflow(page);
    expect(await nav(page).evaluate(element => {
      const elements = [element, ...element.querySelectorAll('*')];
      return elements.some(item => item.scrollWidth > item.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(item).overflowX));
    })).toBe(true);
    await screenshot(page, `navigation-${width}`, info);
  }
});

test('catalogue selection keeps one editable gift and retries a failed INR save without false success', async ({ page }, info) => {
  const state = await boundary(page, { failedSaves: 1 });
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  const editor = page.getByRole('article', { name: 'Valentine Edition', exact: true });
  await expect(page.getByLabel('Gift title', { exact: true })).toHaveCount(1);
  await expect(editor.getByLabel('Gift title', { exact: true })).toHaveValue('Valentine Edition');
  await editor.getByLabel('Price (INR; 0 means free)', { exact: true }).fill('79.50');
  await editor.getByLabel('Published', { exact: true }).uncheck();
  await editor.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('could not be saved');
  await expect(editor.getByLabel('Price (INR; 0 means free)', { exact: true })).toHaveValue('79.50');
  await expect(editor.getByRole('button', { name: 'Save product', exact: true })).toBeEnabled();
  await expect(editor.getByRole('status').filter({ hasText: /saved/i })).toHaveCount(0);
  await screenshot(page, 'catalogue-failed-save', info);
  await editor.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(editor.getByRole('status')).toContainText(/saved/i);
  const updates = state.calls.filter(call => call.action === 'admin.catalog.update');
  expect(updates).toHaveLength(2);
  expect(updates[0].payload).toEqual(updates[1].payload);
  expect(updates[1].payload).toMatchObject({ product_id: 'gift-valentine', title: 'Valentine Edition', slug: 'valentine-edition', template_key: 'valentine-edition', price_minor: 7950, currency: 'INR', published: false, hosting_months: 6, template_version: 2, categories: ['Love', 'Anniversary'], feature_badges: [{ label: 'Personalised', icon: 'heart' }], detail_steps: [{ title: 'Make it yours', description: 'Add memories and a message.' }] });
  await noDocumentOverflow(page);
  await screenshot(page, 'catalogue-editor', info);
});

test('admin adds a draft gift, edits it, and publishes it to the storefront', async ({ page }, info) => {
  const state = await boundary(page);
  await page.goto('/admin#catalogue');
  await page.getByRole('searchbox', { name: 'Search catalogue' }).fill('Valentine');
  await page.getByRole('button', { name: 'Add gift', exact: true }).click();
  const form = page.getByRole('form', { name: 'Add gift', exact: true });
  await form.getByLabel('Gift title', { exact: true }).fill('Our Anniversary');
  await expect(form.getByLabel('URL slug', { exact: true })).toHaveValue('our-anniversary');
  await form.getByRole('combobox', { name: 'Personalization template', exact: true }).selectOption('valentine-edition');
  await form.getByLabel('Price (INR; 0 means free)', { exact: true }).fill('125.50');
  await form.getByLabel('Paid hosting (calendar months)', { exact: true }).fill('12');
  await noDocumentOverflow(page);
  await screenshot(page, 'add-gift', info);
  await form.getByRole('button', { name: 'Create draft gift', exact: true }).click();
  const editor = page.getByRole('article', { name: 'Our Anniversary', exact: true });
  await expect(editor).toBeVisible();
  await expect(editor.getByLabel('Published', { exact: true })).not.toBeChecked();
  expect(state.calls.find(call => call.action === 'admin.catalog.create')?.payload).toMatchObject({ title: 'Our Anniversary', slug: 'our-anniversary', template_key: 'valentine-edition', template_version: 2, price_minor: 12550, currency: 'INR', hosting_months: 12 });
  await editor.getByLabel('Published', { exact: true }).check();
  await editor.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(editor.getByRole('status')).toContainText(/saved/i);
  await page.getByRole('button', { name: 'Back to catalogue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit gift Our Anniversary', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Refresh records', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit gift Our Anniversary', exact: true })).toBeVisible();
  // Use client navigation so the storefront sees the product just published in this browser fixture.
  await page.getByRole('link', { name: 'View storefront', exact: true }).click();
  await page.getByRole('link', { name: 'View Our Anniversary', exact: true }).click();
  await expect(page).toHaveURL('/gifts/our-anniversary');
  await expect(page.getByRole('heading', { name: 'Our Anniversary', level: 1, exact: true })).toBeVisible();
});

test('failed gift creation keeps entered details and can be retried or cancelled', async ({ page }) => {
  const state = await boundary(page, { failedCreates: 1 });
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Add gift', exact: true }).click();
  const form = page.getByRole('form', { name: 'Add gift', exact: true });
  await form.getByLabel('Gift title', { exact: true }).fill('A New Melody');
  await form.getByLabel('URL slug', { exact: true }).fill('unique-melody');
  await form.getByRole('combobox', { name: 'Personalization template', exact: true }).selectOption('melody-secret');
  await form.getByLabel('Gift title', { exact: true }).fill('Our New Melody');
  await expect(form.getByLabel('URL slug', { exact: true })).toHaveValue('unique-melody');
  await form.getByRole('button', { name: 'Create draft gift', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('slug is already in use');
  await expect(form.getByLabel('Gift title', { exact: true })).toHaveValue('Our New Melody');
  await form.getByRole('button', { name: 'Create draft gift', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Our New Melody', exact: true })).toBeVisible();
  expect(state.calls.filter(call => call.action === 'admin.catalog.create')).toHaveLength(2);
  await page.getByRole('button', { name: 'Back to catalogue', exact: true }).click();
  await page.getByRole('button', { name: 'Add gift', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit gift Our New Melody', exact: true })).toBeVisible();
  expect(state.calls.filter(call => call.action === 'admin.catalog.create')).toHaveLength(2);
});

test('gift removal requires confirmation, recovers from failure and preserves existing orders', async ({ page }, info) => {
  const state = await boundary(page, { failedRemovals: 1 });
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  const editor = page.getByRole('article', { name: 'Valentine Edition', exact: true });
  await editor.getByRole('button', { name: 'Remove gift', exact: true }).click();
  await expect(editor.getByText(/Existing orders and delivered gifts will be preserved/)).toBeVisible();
  await editor.getByRole('button', { name: 'Keep gift', exact: true }).click();
  expect(state.calls.filter(call => call.action === 'admin.catalog.remove')).toHaveLength(0);
  await editor.getByRole('button', { name: 'Remove gift', exact: true }).click();
  await noDocumentOverflow(page);
  await screenshot(page, 'remove-gift', info);
  await editor.getByRole('button', { name: 'Confirm removal', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('could not be removed');
  await expect(editor.getByRole('button', { name: 'Confirm removal', exact: true })).toBeEnabled();
  await editor.getByRole('button', { name: 'Confirm removal', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true })).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Gift removed');
  await page.getByRole('button', { name: 'Refresh records', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true })).toHaveCount(0);
  await section(page, 'Store Orders');
  await page.getByRole('button', { name: 'View order FL-O-RELEASED101', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Valentine Edition', exact: true })).toBeVisible();
  await page.goto('/gifts/valentine-edition');
  await expect(page.getByRole('heading', { name: 'Gift not found.', exact: true })).toBeVisible();
});

test('catalogue labels can be saved, reopened and removed from the storefront', async ({ page }, info) => {
  const state = await boundary(page);
  await page.goto('/admin#catalogue');
  const openGift = () => page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  const editor = page.getByRole('article', { name: 'Valentine Edition', exact: true });
  const label = editor.getByRole('combobox', { name: 'Gift label', exact: true });
  const save = async () => {
    await editor.getByRole('button', { name: 'Save product', exact: true }).click();
    await expect(editor.getByRole('status')).toContainText(/saved/i);
  };
  await openGift();
  await expect(label).toBeVisible();
  await expect(label).toHaveValue('');
  await label.selectOption('Trending');
  await save();
  await page.getByRole('button', { name: 'Back to catalogue', exact: true }).click();
  await openGift();
  await expect(label).toHaveValue('Trending');
  await noDocumentOverflow(page);
  await screenshot(page, 'gift-label', info);
  await page.getByRole('link', { name: 'View storefront', exact: true }).click();
  await expect(page.locator('[data-product-label="Trending"]')).toBeVisible();
  await page.goto('/admin#catalogue');
  await openGift();
  await expect(label).toHaveValue('Trending');
  await label.selectOption('');
  await save();
  await page.getByRole('link', { name: 'View storefront', exact: true }).click();
  await expect(page.getByRole('link', { name: 'View Valentine Edition', exact: true })).toBeVisible();
  await expect(page.locator('[data-product-label]')).toHaveCount(0);
  expect(state.calls.filter(call => call.action === 'admin.catalog.update').map(call => call.payload.catalog_label)).toEqual(['Trending', null]);
});

test('record lists open the selected lifecycle and support status updates preserve the request command', async ({ page }, info) => {
  const state = await boundary(page);
  await page.goto('/admin#orders');
  await page.getByRole('button', { name: 'View order FL-O-RELEASED101', exact: true }).click();
  await expect(page.getByText('Payment', { exact: true })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: 'Captured' })).toBeVisible();
  await expect(page.getByText('Delivery', { exact: true })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: 'Not confirmed' })).toBeVisible();
  const delivery = page.getByRole('region', { name: 'Gift delivery' });
  await expect(delivery.getByRole('listitem').filter({ hasText: 'Email' })).toContainText('arjun.delivery.for.anniversary@example.com');
  await expect(delivery.getByRole('listitem').filter({ hasText: 'WhatsApp' })).toContainText('+919876543210');
  await expect(delivery).not.toContainText('***');
  expect(await delivery.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(page.getByText(/Hosting.*active/i)).toBeVisible();
  await expect(page.getByText(/Hosting deadline:.*\d{2}:\d{2}:\d{2}/)).toBeVisible();
  await screenshot(page, 'order-detail', info);
  await section(page, 'Custom Orders');
  await page.getByRole('button', { name: 'View request FL-C-ANNIVERSARY101', exact: true }).click();
  await expect(page.getByRole('article', { name: 'FL-C-ANNIVERSARY101', exact: true })).toContainText('tenth anniversary');
  await screenshot(page, 'custom-detail', info);
  await section(page, 'Customers & Support');
  await page.getByRole('button', { name: 'View request FL-S-DELIVERY101', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Support status', exact: true })).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Support status', exact: true }).selectOption('resolved');
  await page.getByRole('button', { name: 'Save support status', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Support status saved');
  expect(state.calls.filter(call => call.action === 'admin.support.update')).toEqual([{ action: 'admin.support.update', payload: { request_id: 'support-delivery', status: 'resolved' } }]);
  await expect(page.getByRole('combobox', { name: 'Support status', exact: true })).toHaveValue('resolved');
  await noDocumentOverflow(page);
  await screenshot(page, 'support-detail', info);
});

test('verified member lookup waits for an explicit appointment confirmation', async ({ page }, info) => {
  const state = await boundary(page);
  await page.goto('/admin#access');
  await page.getByLabel('Verified account email', { exact: true }).fill(candidate.email);
  await page.getByRole('button', { name: 'Find verified account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Appoint this administrator?', exact: true })).toBeVisible();
  expect(state.calls.filter(call => call.action === 'admin.members.lookup')).toEqual([{ action: 'admin.members.lookup', payload: { email: candidate.email } }]);
  expect(state.calls.filter(call => call.action === 'admin.members.add')).toHaveLength(0);
  await screenshot(page, 'access-confirmation', info);
  await page.getByRole('button', { name: 'Appoint administrator', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Administrator appointed');
  expect(state.calls.filter(call => call.action === 'admin.members.add')).toEqual([{ action: 'admin.members.add', payload: { user_id: candidate.user_id } }]);
  await expect(page.getByRole('heading', { name: candidate.username, exact: true })).toBeVisible();
});

test('operations and review controls preserve retry, admission and feature command payloads', async ({ page }, info) => {
  const state = await boundary(page);
  await page.goto('/admin#operations');
  await expect(page.getByText('Destination previous@example.com', { exact: true })).toBeVisible();
  const job = page.getByRole('listitem').filter({ hasText: 'job-delivery-failed' });
  await job.getByRole('button', { name: 'Retry job', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('queued for a safe retry');
  expect(state.calls.filter(call => call.action === 'admin.jobs.retry')).toEqual([{ action: 'admin.jobs.retry', payload: { job_id: 'job-delivery-failed' } }]);
  await expect(job.getByRole('button', { name: 'Retry job', exact: true })).toHaveCount(0);
  await page.getByLabel('Busy period', { exact: true }).check();
  await page.getByRole('button', { name: 'Save admission setting', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Admission setting saved');
  expect(state.calls.filter(call => call.action === 'admin.settings.update')).toEqual([{ action: 'admin.settings.update', payload: { busy_period: true } }]);
  await expect(page.getByLabel('Busy period', { exact: true })).toBeChecked();
  await screenshot(page, 'operations-updated', info);
  await section(page, 'Reviews');
  const review = page.getByRole('listitem').filter({ hasText: 'Ananya' });
  await review.getByRole('button', { name: 'Feature on homepage', exact: true }).click();
  await expect(review.getByRole('button', { name: 'Unfeature from homepage', exact: true })).toBeVisible();
  await review.getByRole('button', { name: 'Unfeature from homepage', exact: true }).click();
  await expect(review.getByRole('button', { name: 'Feature on homepage', exact: true })).toBeVisible();
  expect(state.calls.filter(call => call.action === 'admin.reviews.feature')).toEqual([
    { action: 'admin.reviews.feature', payload: { review_id: 'review-valentine', is_featured: true } },
    { action: 'admin.reviews.feature', payload: { review_id: 'review-valentine', is_featured: false } },
  ]);
  await noDocumentOverflow(page);
  await screenshot(page, 'reviews-updated', info);
});

test('Our evening defaults create an editable draft and preserve custom choices', async ({ page }) => {
  const state = await boundary(page);
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Add gift', exact: true }).click();
  const form = page.getByRole('form', { name: 'Add gift' });
  await form.getByLabel('URL slug').fill('evening-draft');
  await form.getByLabel('Personalization template').selectOption('our-evening');
  await expect(form.getByLabel('Gift title')).toHaveValue('Our evening');
  await expect(form.getByLabel(/Price \(INR/)).toHaveValue('69');
  await form.getByRole('button', { name: 'Create draft gift' }).click();
  const editor = page.getByRole('article', { name: 'Our evening', exact: true });
  await expect(editor.getByLabel('Published')).not.toBeChecked();
  expect(state.calls.find(call => call.action === 'admin.catalog.create')?.payload).toMatchObject({
    price_minor: 6900, hosting_months: 6, catalog_label: 'New', categories: ['love', 'anniversary'],
    template_key: 'our-evening', template_version: 2, slug: 'evening-draft',
  });
  await editor.getByLabel(/Store position/).fill('8');
  await editor.getByRole('button', { name: 'Save product' }).click();
  await expect(editor.getByRole('status')).toContainText(/saved/i);
  expect(state.calls.find(call => call.action === 'admin.catalog.update')?.payload).toMatchObject({ position: 8, published: false });
  await noDocumentOverflow(page);
});
