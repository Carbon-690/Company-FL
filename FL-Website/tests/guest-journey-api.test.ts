import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';
import { paymentService } from '../supabase/functions/foreverlink-api/payments.ts';

const actor = '11111111-1111-4111-8111-111111111111';
const order = '22222222-2222-4222-8222-222222222222';
const payment = '33333333-3333-4333-8333-333333333333';
const token = 'ab'.repeat(32);
const hash = createHash('sha256').update(token).digest('hex');
const env = { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture', FL_PAYMENTS_ENABLED: 'true', RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'fixture-secret', RAZORPAY_WEBHOOK_SECRET: 'webhook-fixture', RAZORPAY_ACCOUNT_ID: 'acc_fixture' };
const ledger = { id: payment, order_id: order, purpose: 'purchase', provider_mode: 'test', status: 'created', setup_state: 'ready', provider_order_id: 'order_fixture', amount_minor: 6900, currency: 'INR' };

function setup() {
  const calls: { action: string; actor: string | null; payload: Record<string, unknown> }[] = [];
  const handler = createHandler({ env, fetch: async (input, init) => {
    if (String(input).endsWith('/auth/v1/user')) return Response.json({ id: actor, email: 'buyer@example.invalid', email_confirmed_at: '2026-11-14', is_anonymous: false });
    const body = JSON.parse(String(init?.body));
    calls.push({ action: body.p_action, actor: body.p_actor, payload: body.p_payload });
    return Response.json(body.p_action === 'payment.begin' ? { payment: ledger } : body.p_action === 'payment.read' ? { payment: null } : body.p_action === 'catalog.list' ? { capabilities: { guest_checkout_enabled: true } } : { saved: true, url: 'https://gift.example/' });
  } });
  const request = (action: string, payload: Record<string, unknown> = {}, options: { signed?: boolean; guest?: string | null } = {}) => handler(new Request('https://db.example/functions/v1/foreverlink-api', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(options.guest === null ? {} : { 'x-fl-guest-token': options.guest ?? token }), ...(options.signed ? { authorization: 'Bearer buyer' } : {}) }, body: JSON.stringify({ action, payload }),
  }));
  return { calls, request };
}

test('paid guest actions forward only a server-hashed capability and never invent an account actor', async () => {
  const x = setup();
  for (const [action, payload] of [
    ['checkout.create', { product_id: 'xxx2', request_key: 'guest-draft-fixture', delivery: { email: 'buyer@example.invalid' } }],
    ['checkout.resume', { order_id: order }],
    ['orders.cancel', { order_id: order }],
    ['personalizations.get', { order_id: order }],
    ['personalizations.update', { order_id: order, schema_version: 2, data: { recipient: 'Alex', message: 'For you.', music: [] } }],
    ['personalizations.lock', { order_id: order }],
    ['checkout.delivery', { order_id: order, delivery: { whatsapp: '+919876543210' } }],
    ['gifts.prepare', { order_id: order }],
    ['gifts.link', { order_id: order }],
  ] as const) {
    const response = await x.request(action, payload);
    assert.equal(response.status, 200, action);
    assert.equal(x.calls.at(-1)?.actor, null, action);
    assert.equal(x.calls.at(-1)?.payload._guest_hash, hash, action);
    assert.doesNotMatch(JSON.stringify(x.calls.at(-1)), new RegExp(token), action);
  }
  const delivery = x.calls.find(call => call.action === 'checkout.delivery')!;
  assert.match(String(delivery.payload.request_key), /^[a-f0-9]{64}$/);
});

test('guest capabilities grant no account, free identity, administrative or ownership-transfer authority', async () => {
  const x = setup();
  for (const action of ['orders.list', 'orders.draft', 'checkout.claim', 'admin.overview', 'transfers.create', 'personalizations.pin', 'gifts.preview']) {
    const response = await x.request(action, action === 'orders.draft' ? { product_id: 'xxx2', request_key: 'guest-fixture-denied' } : action === 'personalizations.pin' ? { order_id: order, pin: null } : { order_id: order });
    // Envelope validation can reject unknown fields before the auth boundary.
    assert.ok([400, 401].includes(response.status), action);
  }
  assert.equal(x.calls.length, 0);
  assert.equal((await x.request('checkout.resume', { order_id: order }, { guest: null })).status, 401);
  assert.equal((await x.request('checkout.resume', { order_id: order }, { guest: 'bad' })).status, 400);
  assert.equal((await x.request('checkout.resume', { order_id: order, _guest_hash: hash })).status, 400);
});

test('account claim carries both verified identity and the original guest capability', async () => {
  const x = setup();
  assert.equal((await x.request('checkout.claim', { order_id: order }, { signed: true })).status, 200);
  assert.deepEqual(x.calls[0], { action: 'checkout.claim', actor, payload: { order_id: order, _guest_hash: hash } });
});

test('guest payment begin/status use the existing ledger boundary and expose only safe provider fields', async () => {
  const x = setup();
  const response = await x.request('payments.begin', { order_id: order });
  assert.equal(response.status, 200);
  assert.equal(x.calls.at(-1)?.action, 'payment.begin');
  assert.equal(x.calls.at(-1)?.actor, null);
  assert.equal(x.calls.at(-1)?.payload._guest_hash, hash);
  assert.doesNotMatch(JSON.stringify(await response.json()), /fixture-secret|service-fixture|_guest_hash/);
  assert.equal((await x.request('payments.status', { order_id: order })).status, 200);
  assert.equal(x.calls.at(-1)?.payload._guest_hash, hash);
  assert.equal((await x.request('payments.begin', { order_id: order }, { guest: null })).status, 401);
});

test('guest provider-order setup retains capability through attachment and uncertain setup recovery', async () => {
  for (const failProvider of [false, true]) {
    const calls: { action: string; actor: string | null; payload: Record<string, unknown> }[] = [];
    const service = paymentService({ env, rpc: async (action, who, payload) => {
      calls.push({ action, actor: who, payload });
      if (action === 'payment.begin') return { payment: { ...ledger, provider_order_id: null, setup_state: 'creating' }, claim_token: actor };
      return { payment: action === 'payment.attach' ? ledger : { ...ledger, provider_order_id: null, setup_state: 'unknown' } };
    }, fetcher: async () => {
      if (failProvider) throw new Error('fixture timeout');
      return Response.json({ entity: 'order', id: 'order_fixture', amount: 6900, currency: 'INR', receipt: `fl_${payment}`, partial_payment: false });
    } });
    const result = await service.begin(null, { order_id: order, _guest_hash: hash });
    assert.equal(result.pending ?? false, failProvider);
    for (const call of calls) { assert.equal(call.actor, null); assert.equal(call.payload._guest_hash, hash); }
    assert.equal(calls.at(-1)?.action, failProvider ? 'payment.setup_failed' : 'payment.attach');
  }
});

test('guest capability is advertised only after the matching database migration is present', async () => {
  const x = setup();
  const response = await x.request('catalog.list', {}, { guest: null });
  assert.equal((await response.json()).data.capabilities.guest_checkout_enabled, true);
});
