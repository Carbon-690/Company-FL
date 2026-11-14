import test from 'node:test';
import assert from 'node:assert/strict';

test('local gateway refuses a hosted backend before making any request', async () => {
  const { validateLocalSettings } = await import('./gateway.mjs');
  assert.throws(() => validateLocalSettings({ API_URL: 'https://example.supabase.co', MAILPIT_URL: 'http://127.0.0.1:55324' }), /isolated local/);
  assert.throws(() => validateLocalSettings({ API_URL: 'http://127.0.0.1:55321.evil.test', MAILPIT_URL: 'http://127.0.0.1:55324' }), /isolated local/);
});

test('private media capabilities stay on the local gift gateway', async () => {
  const { localGiftResponse } = await import('./gateway.mjs');
  const result = await localGiftResponse(Response.json({ data: { payload: { photos: [{ url: 'http://127.0.0.1:55321/functions/v1/foreverlink-api/gift/media/abc?session=private' }], message: 'Keep my text' } } }), 'http://127.0.0.1:55321');
  assert.equal((await result.json()).data.payload.photos[0].url, 'https://localhost/functions/v1/foreverlink-api/gift/media/abc?session=private');
});
