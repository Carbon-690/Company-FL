import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrateCatalogArtwork } from '../scripts/migrate-catalog-artwork.mjs';

const bytes = new Uint8Array([255,216,255,...Array(29).fill(42)]);
const id = 'aa000000-0000-4000-8000-000000000001';
function fixture(truncated = false) {
  const original = { id: 'aa000000-0000-4000-8000-000000000002', url: '/assets/store/cover.jpeg', alt: 'A personal gift' };
  const upload = { id, bucket: 'foreverlink-catalog', path: `products/xxx1/${id}.jpg`, content_type: 'image/jpeg', size_bytes: bytes.length };
  const url = `https://db.example/storage/v1/object/public/${upload.bucket}/${upload.path}`;
  const product = { id: 'xxx1', cover_image: original };
  let pending: {id: string; filename: string}[] = [];
  const commands: string[] = [];
  const fetcher = async (input: string | URL | Request, init?: RequestInit) => {
    const path = String(input);
    if (path.includes('/rest/v1/rpc/')) {
      const { p_action: action, p_payload: payload } = JSON.parse(String(init?.body));
      commands.push(action);
      if (action === 'admin.overview') return Response.json({ products: [{ ...product }] });
      if (action.endsWith('.prepare')) return Response.json({ upload });
      if (action.endsWith('.complete')) { pending.push({id: original.id, filename: 'old-cover.jpeg'}); product.cover_image = { id, url, alt: '' }; }
      if (action.endsWith('.pending')) return Response.json({ deletions: pending });
      if (action.endsWith('.update')) product.cover_image.alt = payload.images[0].alt;
      if (action.endsWith('.delete')) { pending = pending.filter(image => image.id !== payload.upload_id); return Response.json({ product, paths: [] }); }
      return Response.json({ product });
    }
    if (path.includes('/object/upload/sign/') && init?.method === 'POST') return Response.json({ url: `/object/upload/sign/${upload.bucket}/${upload.path}?token=test` });
    if (init?.method === 'PUT') { assert.deepEqual(new Uint8Array(init.body as Uint8Array), bytes); return Response.json({}); }
    if (path.includes('/object/authenticated/')) return new Response(bytes, { status: 206, headers: { 'content-type': 'image/jpeg', 'content-range': `bytes 0-31/${bytes.length}` } });
    if (path === url) return new Response(truncated ? bytes.subarray(0, 10) : bytes);
    throw new Error('Unexpected import request');
  };
  return { product, commands, config: { base: 'https://db.example', serviceKey: 'fixture-only', actor: id, readAsset: async () => ({ bytes, contentType: 'image/jpeg' }), fetcher } };
}
test('existing covers transfer to storage with exact bytes, descriptions preserved', async () => {
  const x = fixture();
  const result = await migrateCatalogArtwork(x.config);
  assert.equal(result.transferred.length, 1);
  assert.equal(x.product.cover_image.id, id);
  assert.equal(x.product.cover_image.alt, 'A personal gift');
  assert.match(x.product.cover_image.url, /\/storage\/v1\/object\/public\/foreverlink-catalog\//);
  assert.equal((await migrateCatalogArtwork(x.config)).transferred.length, 0);
});
test('a truncated stored cover cannot replace the original product artwork', async () => {
  const x = fixture(true);
  await assert.rejects(() => migrateCatalogArtwork(x.config), /verification failed/i);
  assert.equal(x.commands.some(action => action.endsWith('.complete')), false);
  assert.equal(x.product.cover_image.url, '/assets/store/cover.jpeg');
});
