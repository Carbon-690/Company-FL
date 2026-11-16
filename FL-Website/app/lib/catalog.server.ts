import { readFile } from 'node:fs/promises';
import type { Catalog } from './backend';

/** Pages uses exactly the public snapshot used to enumerate prerender URLs. */
export async function serverCatalog(): Promise<Catalog> {
  if (process.env.FL_PAGES_BUILD === '1') {
    const snapshot = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
    return snapshot.catalog;
  }
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('The catalogue is temporarily unavailable.');
  const response = await fetch(`${url.replace(/\/$/, '')}/functions/v1/foreverlink-api?action=catalog.list`, {
    headers: { apikey: key }, signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json();
  if (!response.ok || !Array.isArray(result?.data?.products)) throw new Error('The catalogue is temporarily unavailable.');
  return { ...result.data, products: result.data.products.filter((product: { published: boolean }) => product.published === true) };
}
