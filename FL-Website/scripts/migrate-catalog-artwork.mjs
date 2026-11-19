// One-time, server-only transfer. Never put the service key in browser variables.
import { storageService } from '../supabase/functions/foreverlink-api/storage.ts';

export async function migrateCatalogArtwork({ base, serviceKey, actor, readAsset, fetcher = fetch, onProgress = () => {} }) {
  base = base.replace(/\/$/, '');
  if (!base || !serviceKey || !actor) throw new Error('Server configuration and an existing administrator are required.');
  const storage = storageService(base, serviceKey, fetcher);
  async function rpc(action, payload = {}, name = 'fl_catalog_media') {
    const response = await fetcher(`${base}/rest/v1/rpc/${name}`, {
      method: 'POST', headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_action: action, p_actor: actor, p_payload: payload }), signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.code === 'P0001' ? result.message : 'The catalogue import request failed.');
    return result;
  }
  const { products } = await rpc('admin.overview', {}, 'fl_production');
  const transferred = [];
  for (const product of products) {
    const legacy = product.cover_image;
    if (legacy?.url.startsWith('/assets/')) {
      const { bytes, contentType } = await readAsset(legacy.url);
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType) || !bytes.length || bytes.length > 5242880) throw new Error('A legacy cover is not a supported image within 5 MiB.');
      const { upload } = await rpc('admin.catalog.media.prepare', { product_id: product.id, filename: legacy.url.split('/').pop(), content_type: contentType, size_bytes: bytes.length, _public_base: base });
      const signed = await storage.signUpload(upload);
      const sent = await fetcher(signed.upload.signed_url, { method: 'PUT', headers: { 'content-type': contentType }, body: bytes, signal: AbortSignal.timeout(60000) });
      if (!sent.ok) throw new Error('The existing cover could not be transferred to Storage.');
      await storage.verifyCatalog(upload);
      const publicUrl = `${base}/storage/v1/object/public/${upload.bucket}/${upload.path}`;
      const response = await fetcher(publicUrl, { signal: AbortSignal.timeout(20000) });
      const stored = new Uint8Array(await response.arrayBuffer());
      if (!response.ok || stored.length !== bytes.length || !stored.every((byte, index) => byte === bytes[index])) throw new Error('Stored cover verification failed.');
      let current = (await rpc('admin.catalog.media.complete', { product_id: product.id, upload_id: upload.id })).product;
      current = (await rpc('admin.catalog.media.update', { product_id: product.id, images: [{ id: upload.id, alt: legacy.alt }] })).product;
      const cover = current.cover_image;
      const item = { product_id: product.id, source: legacy.url, url: cover.url, size_bytes: bytes.length };
      transferred.push(item); onProgress(item);
    }
    const { deletions } = await rpc('admin.catalog.media.pending', { product_id: product.id });
    for (const image of deletions) {
      if (image.retired_at) continue;
      const removal = await rpc('admin.catalog.media.delete', { product_id: product.id, upload_id: image.id });
      if (removal.retained) continue;
      await storage.remove(removal.paths || []);
      await rpc('admin.catalog.media.deleted', { product_id: product.id, upload_id: image.id });
    }
  }
  return { transferred };
}

if (typeof Deno === 'undefined' && process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const { readFile } = await import('node:fs/promises');
  const { resolve, sep } = await import('node:path');
  const publicRoot = resolve(new URL('../public/', import.meta.url).pathname);
  const result = await migrateCatalogArtwork({
    base: process.env.SUPABASE_URL || '', serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '', actor: process.env.FL_ADMIN_USER_ID || '',
    readAsset: async asset => {
      if (!/^\/assets\/[A-Za-z0-9_./-]+$/.test(asset) || asset.includes('..')) throw new Error('Invalid legacy asset path.');
      const path = resolve(publicRoot, `.${asset}`);
      if (!path.startsWith(publicRoot + sep)) throw new Error('Legacy image is outside the public assets directory.');
      const contentType = /\.jpe?g$/i.test(path) ? 'image/jpeg' : /\.png$/i.test(path) ? 'image/png' : /\.webp$/i.test(path) ? 'image/webp' : '';
      return { bytes: new Uint8Array(await readFile(path)), contentType };
    },
    onProgress: item => process.stdout.write(`Transferred ${item.product_id}: ${item.size_bytes} bytes\n`),
  });
  process.stdout.write(`Transferred ${result.transferred.length} catalogue images.\n`);
}
