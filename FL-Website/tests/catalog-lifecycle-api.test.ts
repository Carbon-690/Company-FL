import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const actor = 'f7000000-0000-4000-8000-000000000001';
function setup(deny = false) {
  const calls: { url: string; body: any }[] = [];
  const handler = createHandler({ env: { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'fixture-key' }, fetch: async (input, init) => {
    const url = String(input), body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, body });
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: actor, email: 'admin@example.invalid', email_confirmed_at: '2026-11-11' });
    if (deny) return Response.json({ code: 'P0001', message: 'Administrator access is required.' }, { status: 400 });
    return Response.json(body.p_action === 'admin.catalog.remove' ? { removed: true, product_id: body.p_payload.product_id } : { product: { id: 'gift_created', ...body.p_payload, published: false } });
  } });
  const request = (action: string, payload: Record<string, unknown>, authenticated = true) => handler(new Request('https://edge.example/functions/v1/foreverlink-api', { method: 'POST', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer session' } : {}) }, body: JSON.stringify({ action, payload }) }));
  return { calls, request };
}
const draft = { title: ' A new gift ', slug: 'new-gift', template_key: 'hold-me-close', template_version: 2, price_minor: 0, currency: 'INR' };
test('catalogue creation and removal require a verified session and current administrator membership', async () => {
  for (const [action, payload] of [['admin.catalog.create', draft], ['admin.catalog.remove', { product_id: 'xxx1' }]] as const) {
    const signedOut = setup(); assert.equal((await signedOut.request(action, payload, false)).status, 401); assert.equal(signedOut.calls.length, 0);
    assert.equal((await setup(true).request(action, payload)).status, 403);
    const admin = setup(), response = await admin.request(action, payload); assert.equal(response.status, 200);
    assert.equal(admin.calls.at(-1)?.body.p_actor, actor); assert.equal(admin.calls.at(-1)?.url, 'https://db.example/rest/v1/rpc/fl_production');
    if (action.endsWith('create')) assert.equal(admin.calls.at(-1)?.body.p_payload.title, 'A new gift');
    else assert.deepEqual((await response.json()).data, { removed: true, product_id: 'xxx1' });
  }
});
test('creation rejects malformed fields and publication before database writes', async () => {
  for (const change of [{ title: '' }, { slug: 'Bad slug' }, { template_key: '' }, { template_version: 0 }, { price_minor: -1 }, { price_minor: 1.5 }, { currency: 'USD' }, { published: true }, { catalog_label: 'invalid' }, { removed_at: 'today' }, { product_id: 'chosen-id' }, { hosting_months: 0 }]) {
    const x = setup(); assert.equal((await x.request('admin.catalog.create', { ...draft, ...change })).status, 400, JSON.stringify(change)); assert.equal(x.calls.length, 0);
  }
  const missing = setup(); assert.equal((await missing.request('admin.catalog.create', {})).status, 400); assert.equal(missing.calls.length, 0);
});
test('removal accepts only a concrete catalog identifier and never client ownership or archive state', async () => {
  for (const payload of [{}, { product_id: '' }, { product_id: '../xxx1' }, { product_id: 'xxx1', removed_at: null }, { product_id: 'xxx1', actor }]) {
    const x = setup(); assert.equal((await x.request('admin.catalog.remove', payload)).status, 400); assert.equal(x.calls.length, 0);
  }
});

test('reordering requires an admin and a permutation of the original published gift IDs', async () => {
  const order = { expected_order: ['xxx1', 'gift_22'], product_ids: ['gift_22', 'xxx1'] };
  const action = 'admin.catalog.reorder';
  assert.equal((await setup().request(action, order, false)).status, 401);
  assert.equal((await setup(true).request(action, order)).status, 403);
  const admin = setup();
  assert.equal((await admin.request(action, order)).status, 200);
  assert.deepEqual(admin.calls.at(-1), {
    url: 'https://db.example/rest/v1/rpc/fl_production',
    body: { p_action: action, p_actor: actor, p_payload: order },
  });
  for (const change of [
    { product_ids: null }, { product_ids: ['xxx1'] }, { product_ids: ['xxx1', 'xxx1'] },
    { expected_order: ['xxx1', 'xxx1'] }, { product_ids: ['xxx1', 'unknown'] },
    { expected_order: ['xxx1', 2], product_ids: [2, 'xxx1'] }, { published: true },
  ]) {
    const invalid = setup();
    assert.equal((await invalid.request(action, { ...order, ...change })).status, 400);
    assert.equal(invalid.calls.length, 0);
  }
});
