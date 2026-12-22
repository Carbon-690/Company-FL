import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const actor = 'f4930000-0000-4000-8000-000000000001';
const order = 'f4930000-0000-4000-8000-000000000002';
const id = 'f4930000-0000-4000-8000-000000000003';
const claim = 'f4930000-0000-4000-8000-000000000004';
const url = 'https://db.example/functions/v1/foreverlink-api';
const env = {
  SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'service', FL_WORKER_SECRET: 'worker',
  FL_PAYMENTS_ENABLED: 'true', FL_COUPONS_ENABLED: 'true', RAZORPAY_MODE: 'live',
  RAZORPAY_LIVE_KEY_ID: 'rzp_live_fixture', RAZORPAY_LIVE_KEY_SECRET: 'live-key',
  RAZORPAY_LIVE_WEBHOOK_SECRET: 'live-webhook', RAZORPAY_LIVE_ACCOUNT_ID: 'acc_live',
  RAZORPAY_TEST_KEY_ID: 'rzp_test_fixture', RAZORPAY_TEST_KEY_SECRET: 'test-key',
  RAZORPAY_TEST_WEBHOOK_SECRET: 'test-webhook', RAZORPAY_TEST_ACCOUNT_ID: 'acc_test',
  FL_EMAIL_DELIVERY_ENABLED: 'true', RESEND_API_KEY: 're_fixture',
  FL_EMAIL_FROM: 'Gift <gift@example.invalid>', RESEND_WEBHOOK_SECRET: 'receipt-secret',
};
const amounts = { original_amount_minor: 10000, amount_minor: 7500 };
const coupon = { code: 'GIFT25', discount_bps: 2500, discount_minor: 2500, ...amounts, currency: 'INR' };
const expires = (offset: number) => new Date(Math.floor(Date.now() / 1000) * 1000 + offset).toISOString();
const attempt = {
  id, order_id: order, product_slug: 'melody-secret', provider_mode: 'live',
  provider_reference: 'flc_f4930000000040008000000000000003',
  provider_link_id: null as string | null, provider_order_id: null as string | null,
  expires_at: expires(30 * 60 * 1000), amount_minor: 7500, currency: 'INR',
};
const checkoutUrl = 'https://rzp.io/rzp/fixture';
function link(a = attempt, overrides: Record<string, unknown> = {}) {
  return { id: 'plink_fixture', reference_id: a.provider_reference, amount: a.amount_minor, amount_paid: 0, currency: 'INR',
    expire_by: Date.parse(a.expires_at) / 1000, upi_link: false, accept_partial: false,
    status: 'created', short_url: checkoutUrl, payments: null, ...overrides };
}
function setup(options: { env?: Record<string, string>; attempt?: typeof attempt; state?: string; previous?: object; refresh?: boolean; preview?: unknown; provider?: (path: string, body: any) => unknown } = {}) {
  const a = { ...(options.attempt ?? attempt) };
  let state = options.state ?? (a.provider_link_id ? 'open' : 'pending');
  const provider: { path: string; body: any; auth: string | null }[] = [];
  const sql: { name: string; action: string; actor: string | null; payload: any }[] = [];
  const current = () => ({ state, coupon, expires_at: a.expires_at, checkout_url: a.provider_link_id ? checkoutUrl : null, attempt: a });
  const handler = createHandler({ env: { ...env, ...options.env }, fetch: async (input, init) => {
    const target = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (target.hostname === 'api.razorpay.com') {
      const path = target.pathname + target.search;
      provider.push({ path, body, auth: new Headers(init?.headers).get('authorization') });
      const result = options.provider?.(path, body) ?? link(a);
      return result instanceof Response ? result : Response.json(result);
    }
    if (target.pathname === '/auth/v1/user') return Response.json({ id: actor, email: 'owner@example.invalid', email_confirmed_at: 'now' });
    const action = body.p_action;
    sql.push({ name: target.pathname.split('/').at(-1)!, action, actor: body.p_actor, payload: body.p_payload });
    switch (action) {
      case 'catalog.list': return Response.json({ products: [] });
      case 'coupons.preview': return Response.json(options.preview ?? { state: 'preview', coupon: { ...coupon, redemption_limit: 42 }, internal: actor });
      case 'coupons.quote': return Response.json({ coupon });
      case 'payment.event': return Response.json({ payment: { ...options.previous, status: body.p_payload.status } });
      case 'coupons.start':
        if (options.previous && !body.p_payload._checked_payment) return Response.json({ check_payment: options.previous });
        return Response.json({ ...current(), claim_token: a.provider_link_id ? null : claim });
      case 'coupons.status': return Response.json({ ...current(), refresh: options.refresh ?? true });
      case 'coupons.due': return Response.json({ attempts: body.p_payload._mode === a.provider_mode ? [a] : [] });
      case 'coupons.find': return Response.json({ attempt: body.p_payload._mode === a.provider_mode && (body.p_payload.provider_reference === a.provider_reference || body.p_payload.provider_link_id === a.provider_link_id) ? a : null });
      case 'coupons.attach': a.provider_link_id = body.p_payload.provider_link_id; state = 'open'; return Response.json(current());
      case 'coupons.setup_failed': return Response.json(current());
      case 'coupons.reconcile':
        state = { captured: state === 'expired' ? 'needs_attention' : 'confirmed', expired: 'expired', cancelled: 'expired',
          not_created: 'expired', pending: 'pending', mismatch: 'needs_attention', created: 'open' }[String(body.p_payload.provider_status)]!;
        return Response.json(current());
      case 'admin.coupons.list': return Response.json({ coupons: [] });
      default: return Response.json({ jobs: [] });
    }
  } });
  return { provider, sql, request(action: string, payload: object = {}, authenticated = true) {
    return handler(new Request(url, { method: 'POST', headers: authenticated ? { authorization: 'Bearer verified' } : { 'x-fl-guest-token': 'a'.repeat(64) }, body: JSON.stringify({ action, payload }) }));
  }, worker() { return handler(new Request(`${url}/internal/jobs`, { method: 'POST', headers: { authorization: 'Bearer worker' } })); },
  webhook(paymentLink: object, signatureSecret = 'live-webhook', account = 'acc_live', event = 'payment_link.paid', endpoint = 'live') {
    const raw = JSON.stringify({ entity: 'event', account_id: account, event, payload: { payment_link: { entity: paymentLink } } });
    return handler(new Request(`${url}/webhooks/razorpay/${endpoint}`, { method: 'POST', body: raw, headers: {
      'x-razorpay-signature': createHmac('sha256', signatureSecret).update(raw).digest('hex'), 'x-razorpay-event-id': 'evt_fixture',
    } }));
  } };
}

test('coupon admission is explicit, authenticated and routed through the service-only RPC', async () => {
  const disabled = setup({ env: { FL_COUPONS_ENABLED: '' } });
  assert.equal((await (await disabled.request('catalog.list')).json()).data.capabilities.coupons_enabled, false);
  assert.equal((await disabled.request('coupons.quote', { code: 'gift25', product_id: 'melody-secret' })).status, 503);
  const x = setup();
  assert.equal((await x.request('coupons.quote', { code: 'gift25', product_id: 'melody-secret' }, false)).status, 401);
  assert.equal((await x.request('coupons.quote', { code: 'gift25', product_id: 'melody-secret', order_id: order })).status, 400);
  assert.equal((await x.request('coupons.start', { code: 'gift25', order_id: order, ...amounts, _mode: 'test' })).status, 400);
  const quote = await x.request('coupons.quote', { code: ' gift25 ', product_id: 'melody-secret' });
  assert.deepEqual(await quote.json(), { data: { coupon } });
  assert.deepEqual(x.sql[0], { name: 'fl_coupon', action: 'coupons.quote', actor, payload: { code: 'GIFT25', product_id: 'melody-secret', _mode: 'live', _key_id: 'rzp_live_fixture', _account_id: 'acc_live' } });
  assert.equal((await x.request('admin.coupons.list', {}, false)).status, 401);
  assert.deepEqual(await (await x.request('admin.coupons.list')).json(), { data: { coupons: [] } });
});

test('guest preview returns only the exact code and amounts through a rate-limited read-only route', async () => {
  const x = setup();
  const payload = { code: ' gift25 ', product_id: 'melody-secret' };
  const response = await x.request('coupons.preview', payload, false);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { data: { coupon } });
  assert.deepEqual(x.sql.map(({ name, action, actor }) => [name, action, actor]), [['fl_coupon_preview', 'coupons.preview', null]]);
  assert.match(x.sql[0].payload._client_hash, /^[a-f0-9]{64}$/);
  assert.equal(x.sql[0].payload._mode, 'live');
  assert.equal(x.sql[0].payload.code, coupon.code);
  assert.deepEqual(x.provider, []);
  assert.equal((await x.request('coupons.preview', { ...payload, order_id: order }, false)).status, 400);
  assert.equal((await x.request('coupons.preview', { ...payload, _mode: 'test' }, false)).status, 400);
  assert.equal((await x.request('coupons.start', { code: coupon.code, order_id: order, ...amounts }, false)).status, 401);
  const disabled = setup({ env: { FL_COUPONS_ENABLED: '' } });
  assert.equal((await disabled.request('coupons.preview', payload, false)).status, 503);
  assert.deepEqual(disabled.sql, []);
  for (const [state, status] of [['unavailable', 400], ['depleted', 409], ['rate_limited', 429]] as const) {
    const fixture = setup({ preview: { state, limit: 42, actor } });
    const rejected = await fixture.request('coupons.preview', payload, false);
    assert.equal(rejected.status, status);
    const body = await rejected.json();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.deepEqual(Object.keys(body.error).sort(), ['code', 'message']);
    assert.equal(JSON.stringify(body).includes(actor), false);
  }
});

test('start only creates one fixed-price, expiring Standard Payment Link with partial payments and sends off', async () => {
  const x = setup();
  const r = await x.request('coupons.start', { code: 'gift25', order_id: order, ...amounts });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { data: { state: 'open', coupon, expires_at: attempt.expires_at, checkout_url: checkoutUrl } });
  assert.equal(x.provider.length, 1);
  const { path, body } = x.provider[0];
  assert.equal(path, '/v1/payment_links');
  assert.equal(body.reference_id, attempt.provider_reference);
  assert.equal(body.amount, 7500);
  assert.equal(body.currency, 'INR');
  assert.equal(body.expire_by, Date.parse(attempt.expires_at) / 1000);
  assert.equal(body.accept_partial, false);
  assert.equal(body.upi_link, false);
  assert.equal(body.reminder_enable, false);
  assert.deepEqual(body.notify, { sms: false, email: false });
  assert.equal(body.customer, undefined);
  assert.equal(body.callback_url, `https://foreverlink.online/personalise/melody-secret?order=${order}#payment`);
  await x.request('coupons.start', { code: 'gift25', order_id: order, ...amounts });
  assert.equal(x.provider.filter(item => item.body).length, 1);
});

test('ambiguous creation preserves the hold and recovers by exact reference without a second POST', async () => {
  const x = setup({ provider(path, body) {
    if (body) throw new Error('lost response');
    assert.equal(new URL(path, 'https://api.razorpay.com').searchParams.get('reference_id'), attempt.provider_reference);
    return { payment_links: [link()] };
  } });
  const start = await x.request('coupons.start', { code: 'gift25', order_id: order, ...amounts });
  assert.equal((await start.json()).data.state, 'pending');
  assert.equal(x.sql.find(call => call.action === 'coupons.setup_failed')?.payload.ambiguous, true);
  const status = await x.request('coupons.status', { order_id: order });
  assert.equal((await status.json()).data.state, 'open');
  assert.equal(x.provider.filter(item => item.body).length, 1);
});

test('a status poll without a database refresh lease uses the saved result', async () => {
  const x = setup({ attempt: { ...attempt, provider_link_id: 'plink_fixture' }, refresh: false });
  const response = await x.request('coupons.status', { order_id: order });
  assert.equal((await response.json()).data.state, 'open');
  assert.equal(x.provider.length, 0);
});

test('an authenticated provider order with no attempts can release an expired link while admissions are disabled', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture', expires_at: expires(-60_000) };
  const x = setup({ env: { FL_COUPONS_ENABLED: 'false' }, attempt: a, provider(path) {
    if (path.startsWith('/v1/orders/')) return { entity: 'collection', count: 0, items: [] };
    return link(a, { status: 'expired', expired_at: Date.parse(a.expires_at) / 1000, order_id: 'order_fixture' });
  } });
  assert.equal((await x.worker()).status, 200);
  assert.equal(x.sql.find(call => call.action === 'coupons.reconcile')?.payload.provider_status, 'expired');
  assert.equal(x.provider[1].path, '/v1/orders/order_fixture/payments');
});

test('authorization, a recent failure and an absent order ID each keep an expired link held', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture', expires_at: expires(-60_000) };
  for (const paymentStatus of ['authorized', 'failed', null]) {
    const x = setup({ attempt: a, provider(path) {
      if (path.startsWith('/v1/orders/')) return { entity: 'collection', count: 1, items: [{ id: 'pay_fixture', entity: 'payment', amount: 7500,
        currency: 'INR', order_id: 'order_fixture', status: paymentStatus, captured: false, created_at: Date.parse(a.expires_at) / 1000 - 120 }] };
      return link(a, { status: 'expired', expired_at: Date.parse(a.expires_at) / 1000, ...(paymentStatus ? { order_id: 'order_fixture' } : {}) });
    } });
    const status = await x.request('coupons.status', { order_id: order });
    assert.equal((await status.json()).data.state, 'pending', String(paymentStatus));
  }
});

test('a known provider order is checked even when the expired Link API omits it', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture', provider_order_id: 'order_fixture', expires_at: expires(-4 * 24 * 60 * 60 * 1000) };
  const x = setup({ attempt: a, provider(path) {
    if (path.startsWith('/v1/orders/')) return { entity: 'collection', count: 1, items: [{ id: 'pay_fixture', entity: 'payment', amount: 7500,
      currency: 'INR', order_id: 'order_fixture', status: 'authorized', captured: false, created_at: Date.parse(a.expires_at) / 1000 - 120 }] };
    return link(a, { status: 'expired', expired_at: Date.parse(a.expires_at) / 1000 });
  } });
  const response = await x.request('coupons.status', { order_id: order });
  assert.equal((await response.json()).data.state, 'pending');
  assert.equal(x.provider[1].path, '/v1/orders/order_fixture/payments');
  assert.equal(x.sql.find(call => call.action === 'coupons.reconcile')?.payload.provider_order_id, 'order_fixture');
});

test('a verified webhook reconciles only trusted capture facts even when admissions are disabled', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture' };
  const paid = link(a, { status: 'paid', amount_paid: 7500, order_id: 'order_fixture', payments: [{ payment_id: 'pay_fixture', amount: 7500, status: 'captured' }] });
  const x = setup({ env: { FL_COUPONS_ENABLED: 'false' }, attempt: a, provider(path) {
    if (path === '/v1/payments/pay_fixture') return { id: 'pay_fixture', entity: 'payment', amount: 7500, currency: 'INR', order_id: 'order_fixture', status: 'captured', captured: true, amount_refunded: 0, method: 'upi' };
    return paid;
  } });
  assert.equal((await x.webhook(paid, 'wrong-secret')).status, 401);
  assert.equal((await x.webhook(paid, 'live-webhook', 'acc_wrong')).status, 401);
  assert.equal(x.provider.length, 0);
  assert.equal((await x.webhook(paid)).status, 200);
  const written = x.sql.find(call => call.action === 'coupons.reconcile');
  assert.equal(written?.actor, null);
  assert.deepEqual(written?.payload, { attempt_id: id, provider_link_id: 'plink_fixture', provider_status: 'captured', provider_payment_id: 'pay_fixture',
    provider_order_id: 'order_fixture', provider_amount_minor: 7500, provider_currency: 'INR', event_id: 'coupon:live:pay_fixture:captured',
    _mode: 'live', _key_id: 'rzp_live_fixture', _account_id: 'acc_live' });
});

test('Test Mode admission requires explicit sandbox configuration and remains test-bound', async () => {
  const a = { ...attempt, provider_mode: 'test' };
  const disabled = setup({ env: { RAZORPAY_MODE: 'test' }, attempt: a });
  assert.equal((await disabled.request('coupons.start', { code: 'gift25', order_id: order, ...amounts })).status, 503);
  const x = setup({ env: { RAZORPAY_MODE: 'test', FL_COUPONS_TEST_MODE: 'true' }, attempt: a });
  assert.equal((await x.request('coupons.start', { code: 'gift25', order_id: order, ...amounts })).status, 200);
  assert.equal(x.provider[0].auth, `Basic ${btoa('rzp_test_fixture:test-key')}`);
  assert.equal(x.sql[0].payload._mode, 'test');
});

test('explicit status checks can pass a capture after release to the SQL review path', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture', expires_at: expires(-60_000) };
  const x = setup({ attempt: a, state: 'expired', provider(path) {
    if (path === '/v1/payments/pay_fixture') return { id: 'pay_fixture', entity: 'payment', amount: 7500, currency: 'INR', order_id: 'order_fixture', status: 'captured', captured: true, amount_refunded: 0, method: 'upi' };
    return link(a, { status: 'paid', amount_paid: 7500, payments: [{ plink_id: 'plink_fixture', payment_id: 'pay_fixture', amount: 7500, status: 'captured' }] });
  } });
  const result = await x.request('coupons.status', { order_id: order });
  assert.equal((await result.json()).data.state, 'needs_attention');
  assert.equal(x.sql.find(call => call.action === 'coupons.reconcile')?.payload.provider_status, 'captured');
});

test('an empty exact-reference result only permits release after the initial link expiration', async () => {
  for (const offset of [-60_000, 60_000]) {
    const x = setup({ attempt: { ...attempt, expires_at: expires(offset) }, provider() { return { payment_links: [] }; } });
    const result = await x.request('coupons.status', { order_id: order });
    assert.equal((await result.json()).data.state, offset < 0 ? 'expired' : 'pending');
    assert.equal(x.sql.find(call => call.action === 'coupons.reconcile')?.payload.provider_status, offset < 0 ? 'not_created' : undefined);
  }
});

test('a signed paid event retries if fresh payment link state still contradicts the capture', async () => {
  const a = { ...attempt, provider_link_id: 'plink_fixture' };
  const x = setup({ attempt: a });
  const response = await x.webhook(link(a, { status: 'paid' }));
  assert.equal(response.status, 502);
  assert.equal(x.sql.some(call => call.action === 'coupons.reconcile'), false);
});

const previous = {
  id: claim, order_id: order, amount_minor: 10000, currency: 'INR', status: 'created', purpose: 'purchase',
  provider_mode: 'live', provider_order_id: 'order_previous', setup_state: 'ready', updated_at: '2026-12-22T11:28:00Z',
};
const switchRequest = { code: coupon.code, order_id: order, ...amounts };
const previousOrder = { entity: 'order', id: 'order_previous', receipt: 'fl_' + claim, amount: 10000, amount_due: 10000,
  currency: 'INR', amount_paid: 0, attempts: 0, status: 'created' };
const previousAttempt = (status: string) => ({ entity: 'payment', id: 'pay_previous', order_id: 'order_previous',
  amount: 10000, currency: 'INR', status, captured: status === 'captured' });

test('coupon switch checks the original Razorpay order and only resubmits the server snapshot', async () => {
  for (const failed of [false, true]) {
    const x = setup({ previous, provider(path) {
      if (path.endsWith('/payments')) return { entity: 'collection', count: Number(failed), items: failed ? [previousAttempt('failed')] : [] };
      if (path.endsWith('/order_previous')) return failed ? { ...previousOrder, status: 'attempted', attempts: 1 } : previousOrder;
    } });
    assert.equal((await x.request('coupons.start', { ...switchRequest, _checked_payment: previous })).status, 400);
    const response = await x.request('coupons.start', switchRequest);
    assert.equal(response.status, 200);
    assert.equal(JSON.stringify(await response.json()).includes('order_previous'), false);
    assert.deepEqual(x.provider.map(v => v.path), ['/v1/orders/order_previous/payments', '/v1/orders/order_previous', '/v1/payment_links']);
    assert.deepEqual(x.sql.filter(v => v.action === 'coupons.start').map(v => v.payload._checked_payment), [undefined, previous]);
  }
});

test('a pending, captured, mismatched or unreachable earlier checkout blocks the switch', async () => {
  for (const status of ['authorized', 'created', 'captured', 'mismatch', 'unreachable', 'race']) {
    const x = setup({ previous, provider(path) {
      if (status === 'unreachable') return new Response('', { status: 503 });
      if (path.endsWith('/payments')) return ['race','mismatch'].includes(status)
        ? { entity: 'collection', count: 0, items: [] }
        : { entity: 'collection', count: 1, items: [previousAttempt(status)] };
      return status === 'race' ? { ...previousOrder, status: 'paid', amount_paid: 10000 } : { ...previousOrder, receipt: 'wrong' };
    } });
    const response = await x.request('coupons.start', switchRequest);
    assert.ok(response.status >= 400, status);
    assert.equal(x.sql.filter(v => v.action === 'coupons.start').length, 1);
    assert.equal(x.provider.some(v => v.body), false);
    if (['authorized','captured'].includes(status)) assert.equal(x.sql.find(v => v.action === 'payment.event')?.payload.status, status);
  }
});

test('coupon management validates scopes, limits, schedules and private offers at the API boundary', async () => {
  const x = setup();
  const payload = { code: ' vip49 ', discount_kind: 'price', value_minor: 4900, redemption_limit: null, account_limit: 3,
    product_ids: ['xxx1','xxx2'], audience: 'selected', customer_emails: ['BUYER@example.test'],
    starts_at: '2099-02-12T04:30:00Z', ends_at: '2099-02-15T04:30:00Z' };
  assert.equal((await x.request('admin.coupons.create', payload, false)).status, 401);
  for (const patch of [{ value_minor: -1 }, { discount_bps: 1 }, { cap_minor: 99 }, { value_minor: 5.1 },
    { redemption_limit: 0 }, { account_limit: 0 }, { categories: ['love'] }, { customer_emails: ['bad'] },
    { customer_emails: [] }, { audience: 'everyone' }, { ends_at: 'yesterday' }, { ends_at: payload.starts_at },
    { _mode: 'test' }, { archived: false }]) {
    assert.equal((await x.request('admin.coupons.create', { ...payload, ...patch })).status, 400, JSON.stringify(patch));
  }
  assert.equal((await x.request('admin.coupons.update', { ...payload, coupon_id: id })).status, 400);
  assert.equal((await x.request('admin.coupons.archive', { coupon_id: id, archived: 'false' })).status, 400);
  assert.equal((await x.request('admin.coupons.delete', { coupon_id: id, revision: 2 }, false)).status, 401);
  for (const body of [{ coupon_id: id }, { coupon_id: 'bad', revision: 1 }, { coupon_id: id, revision: 0 },
    { coupon_id: id, revision: 2, archived: true }]) {
    assert.equal((await x.request('admin.coupons.delete', body)).status, 400);
  }
  assert.equal(x.sql.length, 0);
  assert.equal((await x.request('admin.coupons.create', payload)).status, 200);
  assert.equal(x.sql[0].payload.code, 'VIP49');
  assert.deepEqual(x.sql[0].payload.customer_emails, ['buyer@example.test']);
  assert.equal((await x.request('admin.coupons.update', { ...payload, coupon_id: id, revision: 1 })).status, 200);
  assert.equal((await x.request('admin.coupons.archive', { coupon_id: id, archived: true })).status, 200);
  assert.equal((await x.request('admin.coupons.delete', { coupon_id: id, revision: 2 })).status, 200);
  assert.equal((await x.request('admin.coupons.create', { code: 'OLD', discount_bps: 1000, redemption_limit: 20 })).status, 200);
  assert.ok(x.sql.every(item => item.actor === actor && item.name === 'fl_coupon' && item.payload._mode === 'live'));
});
