import { useEffect, useState } from 'react';
import { useRevalidator, useRouteLoaderData } from 'react-router';
import { backendRequest, type Catalog } from './backend';

let pending: Promise<Catalog> | undefined;
let saved: Catalog | null = null;
export function invalidateCatalog() { pending = undefined; saved = null; }
export function requestCatalog() {
  if (pending) return pending;
  const request = backendRequest<Catalog>('catalog.list').then(value => {
    const catalog = { ...value, products: value.products.filter(product => product.published === true) };
    if (pending === request) saved = catalog;
    return catalog;
  }).finally(() => {
    if (pending === request) pending = undefined;
  });
  return pending = request;
}
export function cachedCatalog() { return saved; }
export function useCatalog({ checkout = false } = {}) {
  const data = useRouteLoaderData('root') as { catalog?: Catalog | null; catalogError?: string } | undefined;
  // Direct Pages links hydrate with a public SEO snapshot. It omits coupon
  // availability, so checkout must wait for the current API capabilities.
  const { catalog: initial, catalogError } = checkout ? {} : data ?? {};
  const revalidator = useRevalidator();
  const [catalog, setCatalog] = useState<Catalog | null>(checkout ? null : initial || saved);
  const [error, setError] = useState('');
  useEffect(() => {
    if (initial) {
      // Refresh prerendered data through the loader so metadata and content update together.
      if (!catalogError && initial !== cachedCatalog()) void revalidator.revalidate();
      return;
    }
    let active = true;
    void requestCatalog().then(value => {
      if (active) setCatalog(value);
    }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'The catalogue is temporarily unavailable.'); });
    return () => { active = false; };
  }, []);
  return { catalog: initial || catalog, error: catalogError || error, loading: !(initial || catalog) && !(catalogError || error) };
}
