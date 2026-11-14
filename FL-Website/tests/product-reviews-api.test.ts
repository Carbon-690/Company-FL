import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const userId = 'f9000000-0000-4000-8000-000000000001';
const reviewId = 'f9000000-0000-4000-8000-000000000002';
function setup(user: Record<string, unknown> = { id: userId, email: 'reviewer@example.invalid', email_confirmed_at: '2026-11-14', is_anonymous: false }) {
  const calls: { url: string; body: any }[] = [];
  const handler = createHandler({ env: { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'fixture-key' }, fetch: async (input, init) => {
    const url = String(input), body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, body });
    if (url.endsWith('/auth/v1/user')) return Response.json(user);
    return Response.json({ review_id: reviewId, helpful_count: 1, viewer_has_voted: true });
  } });
  const request = (action: string, payload: Record<string, unknown> = {}, signedIn = true) => handler(new Request('https://edge.example/functions/v1/foreverlink-api', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(signedIn ? { authorization: 'Bearer session' } : {}) }, body: JSON.stringify({ action, payload }),
  }));
  return { calls, request };
}

test('review list and featured reads use the safe review RPC without requiring sign-in', async () => {
  for (const [action, payload] of [['reviews.list', { product_id: 'xxx1', limit: 10, offset: 2 }], ['reviews.featured', { limit: 6 }]] as const) {
    const x = setup(); assert.equal((await x.request(action, payload, false)).status, 200);
    assert.equal(x.calls.at(-1)?.url, 'https://db.example/rest/v1/rpc/fl_reviews');
    assert.equal(x.calls.at(-1)?.body.p_actor, null);
    assert.deepEqual(x.calls.at(-1)?.body.p_payload, payload);
  }
});
test('helpful votes require a verified permanent account and forward only trusted identity', async () => {
  const signedOut = setup(); assert.equal((await signedOut.request('reviews.helpful', { review_id: reviewId }, false)).status, 401); assert.equal(signedOut.calls.length, 0);
  for (const user of [{ id: userId, email: 'x@example.invalid' }, { id: userId, email: 'x@example.invalid', email_confirmed_at: 'today', is_anonymous: true }]) {
    const x = setup(user); assert.equal((await x.request('reviews.helpful', { review_id: reviewId })).status, 401); assert.equal(x.calls.length, 1);
  }
  const x = setup(); const response = await x.request('reviews.helpful', { review_id: reviewId }); assert.equal(response.status, 200);
  assert.deepEqual(x.calls.at(-1), { url: 'https://db.example/rest/v1/rpc/fl_reviews', body: { p_action: 'reviews.helpful', p_actor: userId, p_payload: { review_id: reviewId } } });
  assert.deepEqual((await response.json()).data, { review_id: reviewId, helpful_count: 1, viewer_has_voted: true });
});
test('helpful rejects missing IDs, forged actor and client-selected counts before auth or database calls', async () => {
  for (const payload of [{}, { review_id: 'rev_007' }, { review_id: reviewId, p_actor: userId }, { review_id: reviewId, helpful_count: 20 }, { review_id: reviewId, viewer_has_voted: true }]) {
    const x = setup(); assert.equal((await x.request('reviews.helpful', payload)).status, 400); assert.equal(x.calls.length, 0);
  }
});
