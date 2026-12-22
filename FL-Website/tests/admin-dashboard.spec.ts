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
async function boundary(page: Page, { admin = true, failedSaves = 0, failedCreates = 0, failedRemovals = 0, failedCouponDeletes = 0, couponListsUnavailable = false, showCouponAttention = false, campaignExamples = false, reorderExamples = 0 } = {}) {
  const result: Boundary = { calls: [], pageErrors: [], unsupported: [], allowCouponLists: () => { couponListsUnavailable = false; } };
  boundaries.set(page, result);
  page.on('pageerror', error => result.pageErrors.push(error.message));
  const products: BackendProduct[] = [
    { id: 'gift-valentine', title: 'Valentine Edition', slug: 'valentine-edition', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'valentine-edition', tagline: 'A little world for your favourite person', head_description: 'A personal Valentine surprise.', sub_description: 'Photos, memories and a message to keep.', personalization_description: 'Add your favourite photos and a personal note.', template_version: 2, hosting_months: 6, categories: ['Love', 'Anniversary'], search_keywords: 'valentine love', feature_badges: [{ label: 'Personalised', icon: 'heart' }], detail_steps: [{ title: 'Make it yours', description: 'Add memories and a message.' }] },
    { id: 'gift-melody', title: 'Melody Secret', slug: 'melody-secret', kind: 'paid', price_minor: 9900, currency: 'INR', published: false, template_key: 'melody-secret', template_version: 2, hosting_months: 12, categories: ['Music'] },
  ];
  if (campaignExamples) products[1].published = true;
  if (reorderExamples) {
    Object.assign(products[0], { position: 1, image_url: '/assets/store/gift-1.webp' });
    Object.assign(products[1], { position: 2, image_url: '/assets/store/gift-2-ivory-v2.webp' });
    for (const [slug, title] of [['our-evening', 'Our evening'], ['miles-apart', 'Miles Apart'], ['birthday-book', 'Birthday Book']]) {
      products.push({ ...products[0], id: slug, slug, title, template_key: slug, image_url: `/assets/store/${slug}.webp`, position: products.length + 97 });
    }
    for (let i = 5; i <= reorderExamples; i++) {
      products.push({ ...products[0], id: `gift-${i}`, slug: `gift-${i}`, title: `Anniversary gift number ${i}`, position: 97 + i });
    }
  }
  const deletedUsage = { completed: 0, pending: 0 };
  const example = { product_id: null, discount_bps: 2000, redemption_limit: 50, active: true, completed: 50, pending: 0, available: 0, needs_attention: 0, revision: 1, account_limit: 1 };
  const coupons: Array<Record<string, unknown> & { revision: number; completed: number; pending: number }> = campaignExamples ? [
    { ...example, id: 'demo1', code: 'BIRTHDAY20', categories: ['Love'] },
    { ...example, id: 'demo2', code: 'WELCOME10', discount_bps: 1000, completed: 48, pending: 2, audience: 'first' },
  ] : showCouponAttention ? [{ ...example, id: 'coupon-late', code: 'LATE10', discount_bps: 1000, redemption_limit: 5, completed: 1, pending: 2, available: 2, needs_attention: 1 }] : [];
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
      return data({ coupons, attention: couponAttention, deleted_usage: deletedUsage });
    }
    if (action === 'admin.coupons.create') {
      if (coupons.some(c => c.code === payload.code)) return json({ error: { code: 'DOMAIN_ERROR', message: 'This coupon code already exists.' } }, 409);
      coupons.push({ ...example, ...payload, id: `coupon-${payload.code}`, completed: 0, available: payload.redemption_limit, created_at: now });
      return data({});
    }
    if (action === 'admin.coupons.update' || action === 'admin.coupons.archive') {
      const coupon = coupons.find(item => item.id === payload.coupon_id);
      if (!coupon) return unsupported(action);
      Object.assign(coupon, payload, action.endsWith('archive') ? { active: false } : { available: payload.redemption_limit }, { revision: coupon.revision + 1 });
      return data({});
    }
    if (action === 'admin.coupons.delete') {
      const index = coupons.findIndex(item => item.id === payload.coupon_id);
      const coupon = coupons[index];
      if (!coupon?.archived || payload.revision !== coupon.revision) return unsupported(action);
      if (failedCouponDeletes-- > 0) return json({ error: { code: 'DOMAIN_ERROR', message: 'Could not delete this coupon.' } }, 409);
      deletedUsage.completed += coupon.completed;
      deletedUsage.pending += coupon.pending;
      coupons.splice(index, 1);
      return data({});
    }
    if (action === 'admin.coupons.set_active') {
      const coupon = coupons.find(item => item.id === payload.coupon_id);
      if (!coupon || typeof payload.active !== 'boolean') return unsupported(`${action}: invalid coupon`);
      coupon.active = payload.active;
      return data({});
    }
    if (action === 'admin.catalog.media.pending') return data({ deletions: [] });
    if (action === 'admin.catalog.reorder') {
      if (failedSaves-- > 0) return json({ error: { code: 'DOMAIN_ERROR', message: 'Could not save the store order.' } }, 503);
      const ids = payload.product_ids as string[];
      for (const gift of products) if (gift.published) gift.position = ids.indexOf(gift.id) + 1;
      products.sort((a, b) => Number(a.position) - Number(b.position) || a.id.localeCompare(b.id));
      return data({ products });
    }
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

  await page.getByRole('button', { name: 'Create coupon' }).click();
  const scope = page.getByLabel('Applies to');
  await scope.selectOption('gifts');
  await expect(page.getByRole('checkbox', { name: 'Melody Secret' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Valentine Edition' }).check();
  await page.getByLabel('Coupon code').fill('  love12  ');
  await page.getByLabel('Discount percentage').fill('12.345');
  await page.getByRole('textbox', { name: 'Total uses', exact: true }).fill('4');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('up to two decimal places');
  expect(state.calls.some(call => call.action === 'admin.coupons.create')).toBe(false);

  await page.getByLabel('Discount percentage').fill('12.35');
  await page.getByRole('textbox', { name: 'Total uses', exact: true }).fill('4.5');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('positive whole number');
  expect(state.calls.some(call => call.action === 'admin.coupons.create')).toBe(false);

  await page.getByRole('textbox', { name: 'Total uses', exact: true }).fill('4');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  const coupon = page.getByRole('article', { name: 'LOVE12', exact: true });
  await expect(coupon).toContainText('12.35% off');
  await expect(coupon).toContainText('Valentine Edition');
  expect(state.calls.find(call => call.action === 'admin.coupons.create')?.payload).toMatchObject({ code: 'LOVE12', product_id: 'gift-valentine', discount_bps: 1235, redemption_limit: 4 });

  await coupon.getByRole('button', { name: 'Pause LOVE12', exact: true }).click();
  await expect(coupon).toContainText('Paused');
  await coupon.getByRole('button', { name: 'Resume LOVE12', exact: true }).click();
  await expect(coupon).toContainText('Active');
  expect(state.calls.filter(call => call.action === 'admin.coupons.set_active').map(call => call.payload)).toEqual([
    { coupon_id: 'coupon-LOVE12', active: false },
    { coupon_id: 'coupon-LOVE12', active: true },
  ]);

  await page.getByRole('button', { name: 'Create coupon' }).click();
  await expect(scope).toHaveValue('all');
  await page.getByLabel('Coupon code').fill('all100');
  await page.getByLabel('Discount percentage').fill('100');
  await page.getByRole('textbox', { name: 'Total uses', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
  await expect(page.getByRole('article', { name: 'ALL100', exact: true })).toContainText('All eligible gifts');
  expect(state.calls.filter(call => call.action === 'admin.coupons.create').at(-1)?.payload).toMatchObject({ code: 'ALL100', product_id: null, discount_bps: 10000, redemption_limit: 1 });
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
  await expect(coupon).toContainText('Available now2');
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

test('store order includes all published gifts, cancels safely and survives a failed save, retry and reload', async ({ page }, info) => {
  const state = await boundary(page, { reorderExamples: 4, failedSaves: 1 });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const rows = page.getByRole('region', { name: 'Store order' }).getByRole('listitem').locator('strong');
  const initial = ['Valentine Edition', 'Our evening', 'Miles Apart', 'Birthday Book'];
  const desired = ['Birthday Book', 'Our evening', 'Valentine Edition', 'Miles Apart'];
  await page.goto('/admin#catalogue');
  const search = page.getByRole('searchbox', { name: 'Search catalogue' });
  await search.fill('Miles');
  await button('Reorder gifts').click();
  await expect(rows).toHaveText(initial);
  await expect(button('Save order')).toBeDisabled();
  await expect(button('Move Valentine Edition up')).toBeDisabled();
  await expect(button('Move Birthday Book down')).toBeDisabled();
  await button('Move Our evening up').click();
  await expect(rows.first()).toHaveText('Our evening');
  await button('Cancel').click();
  await expect(search).toHaveValue('Miles');
  expect(state.calls.some(call => call.action === 'admin.catalog.reorder')).toBe(false);
  await button('Reorder gifts').click();
  await expect(rows).toHaveText(initial);
  await page.getByLabel('Position of Birthday Book').selectOption('1');
  await button('Move Valentine Edition down').press('Enter');
  await expect(rows).toHaveText(desired);
  await expect(button('Move Valentine Edition down')).toBeFocused();
  await noDocumentOverflow(page);
  await page.screenshot({ path: info.outputPath('store-order.png'), scale: 'css' });
  await button('Save order').click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(rows).toHaveText(desired);
  await button('Save order').click();
  await expect(page.getByText('Store order saved.', { exact: true })).toBeVisible();
  await expect(search).toHaveValue('');
  const saves = state.calls.filter(call => call.action === 'admin.catalog.reorder');
  expect(saves).toHaveLength(2);
  expect(saves[0].payload).toEqual({
    expected_order: ['gift-valentine', 'our-evening', 'miles-apart', 'birthday-book'],
    product_ids: ['birthday-book', 'our-evening', 'gift-valentine', 'miles-apart'],
  });
  expect(saves[1]).toEqual(saves[0]);
  expect(state.calls.some(call => call.action === 'admin.catalog.update')).toBe(false);
  await expect(page.getByRole('button', { name: /^Edit gift / }).first()).toHaveAccessibleName('Edit gift Birthday Book');
  await expect(button('Edit gift Melody Secret')).toBeVisible();
  await page.reload();
  await button('Reorder gifts').click();
  await expect(rows).toHaveText(desired);
  await button('Cancel').click();
  await page.getByRole('link', { name: 'View storefront', exact: true }).click();
  await expect(page.locator('article[data-gift] h2')).toHaveText(desired);
});

async function orderPointer(page: Page, touch: boolean) {
  const session = touch ? await page.context().newCDPSession(page) : null;
  return {
    async press(x: number, y: number) {
      if (session) return session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.mouse.move(x, y);
      await page.mouse.down();
    },
    async move(x: number, y: number) {
      if (session) return session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
      await page.mouse.move(x, y, { steps: 5 });
    },
    async release(cancel = false) {
      if (session) return session.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
    },
  };
}

test('store order supports holding and dragging by grip or title, cancellation and explicit save', async ({ page, isMobile }, info) => {
  const state = await boundary(page, { reorderExamples: 4 });
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Reorder gifts' }).click();
  const list = page.getByRole('region', { name: 'Store order' }).getByRole('list');
  await list.evaluate(el => {
    if (el.getBoundingClientRect().bottom > window.innerHeight - 80) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  const rows = list.getByRole('listitem');
  const pointer = await orderPointer(page, isMobile);
  const point = (index: number, selector: string) => rows.nth(index).locator(selector).evaluate(el => {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  const grip = await point(0, '[data-grip]');
  const second = await point(1, 'strong');
  const third = await point(2, 'strong');
  await pointer.press(grip.x, grip.y);
  await expect(rows.first()).toHaveAttribute('data-held', 'true');
  await pointer.move(grip.x, (second.y + third.y) / 2 + 5);
  await expect(page.getByLabel('Position of Valentine Edition')).toHaveValue('3');
  // The row sliding up underneath the held gift must never paint over it.
  await expect.poll(() => rows.first().evaluate(el => {
    const rect = el.getBoundingClientRect();
    return document.elementFromPoint(rect.left + 12, rect.top + 10)?.closest('li') === el;
  })).toBe(true);
  await pointer.move(grip.x, third.y);
  await expect.poll(() => rows.evaluateAll(items => {
    const [held, , above] = items.map(item => item.getBoundingClientRect());
    return Math.abs(above.bottom - held.top);
  })).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath('dragging.png'), scale: 'css' });
  await pointer.release();
  const draft = ['Our evening', 'Miles Apart', 'Valentine Edition', 'Birthday Book'];
  await expect(rows.locator('strong')).toHaveText(draft);
  await expect(list.locator('[data-held]')).toHaveCount(0);

  for (const cancel of [true, false]) {
    const title = await point(3, 'strong');
    await pointer.press(title.x, title.y);
    await expect(rows.last()).toHaveAttribute('data-held', 'true');
    await pointer.move(title.x, grip.y);
    await expect(page.getByLabel('Position of Birthday Book')).toHaveValue('1');
    await pointer.release(cancel);
    await expect(list.locator('[data-held]')).toHaveCount(0);
    if (cancel) await expect(rows.locator('strong')).toHaveText(draft);
  }
  const desired = ['Birthday Book', 'Our evening', 'Miles Apart', 'Valentine Edition'];
  await expect(rows.locator('strong')).toHaveText(desired);
  expect(state.calls.filter(call => call.action === 'admin.catalog.reorder')).toHaveLength(0);
  await page.getByRole('button', { name: 'Save order' }).click();
  await expect(page.getByText('Store order saved.')).toBeVisible();
  expect(state.calls.filter(call => call.action === 'admin.catalog.reorder')).toHaveLength(1);
  await page.getByRole('link', { name: 'View storefront' }).click();
  await expect(page.locator('article[data-gift] h2')).toHaveText(desired);
});

test('store order auto-scrolls during a drag and allows quick touch swipes to scroll normally', async ({ page, isMobile }) => {
  await boundary(page, { reorderExamples: 21 });
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/admin#catalogue');
  await page.getByRole('button', { name: 'Reorder gifts' }).click();
  const list = page.getByRole('region', { name: 'Store order' }).getByRole('list');
  const pointer = await orderPointer(page, isMobile);
  const row = list.getByRole('listitem').first();
  const save = page.getByRole('button', { name: 'Save order' });
  // A hold without any movement must not displace even a partly hidden row.
  const visible = await row.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const header = parseFloat(getComputedStyle(el).getPropertyValue('--cover-header'));
    window.scrollBy({ top: rect.top + rect.height * .65 - header, behavior: 'instant' });
    return { x: rect.left + 16, y: el.getBoundingClientRect().bottom - 8 };
  });
  await pointer.press(visible.x, visible.y);
  await expect(row).toHaveAttribute('data-held', 'true');
  await pointer.release();
  await expect(list.locator('[data-held]')).toHaveCount(0);
  await expect(save).toBeDisabled();
  await list.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().top - 80, behavior: 'instant' }));
  const grip = await row.locator('[data-grip]').boundingBox();
  const edge = await save.evaluate(el => el.getBoundingClientRect().top);
  const start = await page.evaluate(() => window.scrollY);
  const x = grip!.x + 20;
  await pointer.press(x, grip!.y + 20);
  await expect(row).toHaveAttribute('data-held', 'true');
  await pointer.move(x, edge);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(start + 180);
  expect(await row.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(edge);
  await pointer.release();
  await expect(save).toBeEnabled();
  await expect(page.getByLabel('Position of Valentine Edition')).not.toHaveValue('1');
  if (isMobile) {
    const title = list.locator('strong').nth(2);
    await title.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const rect = await title.boundingBox();
    const initial = await page.evaluate(() => window.scrollY);
    const before = await list.locator('strong').allTextContents();
    await pointer.press(rect!.x + 8, rect!.y + 12);
    await pointer.move(rect!.x + 8, rect!.y - 35);
    await pointer.move(rect!.x + 8, rect!.y - 90);
    await pointer.release();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(initial);
    await expect(list.locator('[data-held]')).toHaveCount(0);
    await expect(list.locator('strong')).toHaveText(before);
  }
});

test('store order keeps the moved gift and Save in reach on long lists', async ({ page, isMobile }, info) => {
  await boundary(page, { reorderExamples: 21 });
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/admin#catalogue');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Reorder gifts').click();
  const moved = page.getByLabel('Position of Valentine Edition');
  await moved.selectOption('21');
  await expect(moved).toBeFocused();
  await expect(moved).toBeInViewport({ ratio: 1 });
  const save = button('Save order');
  await expect(save).toBeInViewport({ ratio: 1 });
  const bottom = await moved.evaluate(el => el.getBoundingClientRect().bottom);
  expect(bottom).toBeLessThan(await save.evaluate(el => el.getBoundingClientRect().top));
  await noDocumentOverflow(page);
  await page.screenshot({ path: info.outputPath('long-order.png'), scale: 'css' });
  await button('Move Valentine Edition up').click();
  await expect(moved).toHaveValue('20');
  await moved.selectOption('1');
  await expect(moved).toBeInViewport({ ratio: 1 });
  await expect(save).toBeDisabled();
});

test('catalogue selection keeps one editable gift and retries a failed INR save without false success', async ({ page }, info) => {
  const state = await boundary(page, { failedSaves: 1 });
  await page.goto('/admin#catalogue');
  await expect(page.getByRole('button', { name: 'Reorder gifts' })).toBeDisabled();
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

test('coupon manager distinguishes holds, schedules a targeted offer, edits, duplicates and archives it', async ({ page }, info) => {
  const state = await boundary(page, { campaignExamples: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const record = (name: string) => page.getByRole('article', { name, exact: true });
  await page.goto('/admin');
  await section(page, 'Coupons');
  await expect(record('BIRTHDAY20')).toContainText('Fully redeemed');
  await expect(record('WELCOME10')).toContainText('Remaining uses held');
  await button('Create coupon').click();
  await button('Generate code').click();
  await expect(page.getByLabel('Coupon code')).toHaveValue(/^[A-Z0-9]{10}$/);
  await page.getByLabel('Coupon code').fill('weekend49');
  await page.getByLabel('Campaign name').fill('Weekend special');
  await page.getByLabel('Discount type').selectOption('price');
  await page.getByRole('textbox', { name: 'Selling price' }).fill('69');
  await page.getByLabel('Applies to').selectOption('gifts');
  await page.getByLabel('Valentine Edition').check();
  await page.getByLabel('Melody Secret').check();
  await page.getByLabel('Customer eligibility').selectOption('selected');
  await page.getByLabel('Customer account emails').fill('BUYER@example.test');
  await page.getByLabel('Unlimited total uses').check();
  await page.getByRole('textbox', { name: 'Uses per account' }).fill('3');
  await page.getByLabel('Starts (IST)').fill('2099-02-14T00:00');
  await page.getByLabel('Ends (IST)').fill('2099-02-16T00:00');
  await button('Schedule coupon').click();
  await expect(page.getByRole('alert')).toContainText('at least ₹1');
  await page.getByRole('textbox', { name: 'Selling price' }).fill('49');
  const preview = page.getByRole('complementary', { name: 'Offer preview' });
  await expect(preview).toContainText('buyer@example.test');
  await page.getByLabel('Customer account emails').fill('other@example.test');
  await expect(preview).toContainText('other@example.test');
  await page.getByLabel('Customer account emails').fill('buyer@example.test');
  await expect(preview).toContainText('Sat');
  await expect(preview).toContainText('Mon');
  await expect(preview).toContainText('₹49');
  await expect(preview).toContainText('₹50');
  await noDocumentOverflow(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: info.outputPath('editor.png'), fullPage: true, scale: 'css' });
  await button('Schedule coupon').click();
  const offer = record('WEEKEND49');
  await expect(offer).toContainText('Scheduled');
  await expect(offer).toContainText('Available now0');
  await expect(offer).toContainText('Pay ₹49');
  await page.screenshot({ path: info.outputPath('scheduled.png'), fullPage: true, scale: 'css' });
  expect(state.calls.find(c => c.action === 'admin.coupons.create')?.payload).toMatchObject({
    code: 'WEEKEND49', product_ids: ['gift-valentine', 'gift-melody'], value_minor: 4900, discount_kind: 'price',
    customer_emails: ['buyer@example.test'], redemption_limit: null, account_limit: 3, starts_at: '2099-02-13T18:30:00.000Z',
  });
  await offer.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByLabel('Coupon code')).toHaveAttribute('readonly');
  await page.getByLabel('Applies to').selectOption('categories');
  await page.getByRole('checkbox', { name: 'Anniversary' }).check();
  await page.getByLabel('Discount type').selectOption('amount');
  await page.getByLabel('Discount amount').fill('10');
  await page.getByLabel('Starts (IST)').fill('');
  await page.getByLabel('Ends (IST)').fill('');
  await button('Save changes').click();
  await expect(offer).toContainText('₹10 off · Anniversary');
  await expect(offer).toContainText('Active');
  await page.screenshot({ path: info.outputPath('list.png'), fullPage: true, scale: 'css' });
  await button('Filters').click();
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Music');
  await expect(page.getByRole('article')).toHaveCount(1);
  await button('Clear filters').click();
  await page.getByLabel('Search coupons').fill('weekend');
  await offer.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByLabel('Coupon code')).toHaveValue('');
  await page.getByLabel('Coupon code').fill('weekend49');
  await button('Create coupon').click();
  await expect(page.getByRole('alert')).toContainText('already exists');
  await expect(page.getByLabel('Discount amount')).toHaveValue('10');
  await button('Cancel').click();
  await offer.getByRole('button', { name: 'Archive' }).click();
  await button('Confirm archive').click();
  await expect(offer).toHaveCount(0);
  await page.getByLabel('Coupon status').selectOption('Archived');
  await offer.getByRole('button', { name: 'Restore' }).click();
  await button('Confirm restore').click();
  await page.getByLabel('Coupon status').selectOption('Paused');
  await expect(offer).toContainText('Paused');
  await expect(offer).toContainText('Available now0');
  await button('Clear filters').click();
  for (const width of [960, 910, 620, 320]) {
    await page.setViewportSize({ width, height: 780 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    // The workspace swaps its sidebar for the mobile section strip on resize.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: info.outputPath(`list-${width}.png`), fullPage: true, scale: 'css' });
  }
});

test('only archived coupons offer deletion with cancel, failure and retry', async ({ page }, info) => {
  const state = await boundary(page, { campaignExamples: true, failedCouponDeletes: 1 });
  if (info.project.name === 'mobile-chromium') await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/admin#coupons');
  const offer = page.getByRole('article', { name: 'WELCOME10' });
  const button = (name: string) => offer.getByRole('button', { name, exact: true });
  await expect(offer).toBeVisible();
  await expect(button('Delete')).toHaveCount(0);
  await button('Archive').click();
  await button('Confirm archive').click();
  await expect(offer).toHaveCount(0);
  await page.getByLabel('Coupon status').selectOption('Archived');
  await button('Delete').click();
  await expect(offer).toContainText('Delete WELCOME10 permanently?');
  await noDocumentOverflow(page);
  await offer.screenshot({ path: info.outputPath('delete-confirmation.png') });
  await button('Cancel').click();
  await expect(button('Confirm delete')).toHaveCount(0);
  expect(state.calls.filter(c => c.action === 'admin.coupons.delete')).toHaveLength(0);
  await button('Delete').click();
  await button('Confirm delete').click();
  await expect(offer.getByRole('alert')).toContainText('Could not delete');
  await button('Confirm delete').click();
  await expect(page.getByText('WELCOME10 deleted.')).toBeVisible();
  await expect(offer).toHaveCount(0);
  await expect(page.getByText('No matching coupons')).toBeVisible();
  await expect(page.locator('dl').filter({ hasText: 'Redeemed' })).toContainText('Redeemed98Pending2');
  expect(state.calls.filter(c => c.action === 'admin.coupons.delete').map(c => c.payload)).toEqual([
    { coupon_id: 'demo2', revision: 2 }, { coupon_id: 'demo2', revision: 2 },
  ]);
  await page.reload();
  await expect(page.getByRole('article', { name: 'BIRTHDAY20' })).toBeVisible();
  await page.getByLabel('Coupon status').selectOption('Archived');
  await expect(page.getByText('No matching coupons')).toBeVisible();
});

test('coupon cap, minimum, schedule filters and full discount remain usable at 320px', async ({ page }, info) => {
  const state = await boundary(page, { campaignExamples: true });
  await page.setViewportSize({ width: 320, height: 690 });
  await page.goto('/admin#coupons');
  const create = page.getByRole('button', { name: 'Create coupon', exact: true });
  await create.click();
  const code = 'LONGCODE'.repeat(5);
  await page.getByLabel('Coupon code').fill(code);
  await page.getByLabel('Discount percentage').fill('50');
  await page.getByLabel('Maximum discount').fill('20.50');
  await page.getByLabel('Minimum gift price').fill('70');
  await page.getByLabel('Unlimited uses per account').check();
  await page.getByRole('textbox', { name: 'Total uses' }).fill('10');
  await page.getByLabel('Ends (IST)').fill('2099-01-02T00:00');
  const preview = page.getByRole('complementary', { name: 'Offer preview' });
  await expect(preview).toContainText('₹78.50');
  await expect(preview).toContainText('₹205');
  await expect(preview).not.toContainText('Valentine Edition');
  await noDocumentOverflow(page);
  await create.click();
  const result = page.getByRole('article', { name: code });
  await expect(result).toContainText('50% off up to ₹20.50');
  expect(state.calls.find(c => c.action === 'admin.coupons.create')?.payload).toMatchObject({
    cap_minor: 2050, minimum_minor: 7000, account_limit: null, redemption_limit: 10,
  });
  await noDocumentOverflow(page);
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByLabel('Valid on (IST)').fill('2099-01-02');
  await expect(result).toHaveCount(0);
  await page.getByLabel('Valid on (IST)').fill('2099-01-01');
  await expect(result).toBeVisible();
  await result.getByRole('button', { name: 'Duplicate' }).click();
  await page.getByLabel('Coupon code').fill('COMPENSATE');
  await page.getByLabel('Discount type').selectOption('free');
  await expect(preview).toContainText('Buyers pay ₹0');
  await page.getByLabel('Customer eligibility').selectOption('first');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: info.outputPath('editor-320.png'), fullPage: true, scale: 'css' });
  await noDocumentOverflow(page);
  await create.click();
  await expect(page.getByRole('article', { name: 'COMPENSATE' })).toContainText('First-time buyers');
  expect(state.calls.filter(c => c.action === 'admin.coupons.create').at(-1)?.payload)
    .toMatchObject({ discount_bps: 10000, cap_minor: null, ends_at: null });
});
