import { useEffect, useState } from 'react';
import { useRevalidator, useRouteLoaderData } from 'react-router';
import { backendRequest, type Catalog } from './backend';

let pending: Promise<Catalog> | undefined;
let saved: Catalog | null = null;
export function invalidateCatalog() { pending = undefined; saved = null; }
export function requestCatalog() {
  return pending ??= backendRequest<Catalog>('catalog.list').then(value => {
    saved = { ...value, products: value.products.filter(product => product.published === true) };
    return saved;
  }).catch(failure => { pending = undefined; throw failure; });
}
export function cachedCatalog() { return saved; }
export function useCatalog() {
  const initial = (useRouteLoaderData('root') as { catalog?: Catalog | null } | undefined)?.catalog;
  const revalidator = useRevalidator();
  const [catalog, setCatalog] = useState<Catalog | null>(initial || saved);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void requestCatalog().then(value => {
      if (!active) return;
      setCatalog(value);
      // Route metadata and visible content must update from the same catalogue.
      if (initial && initial !== value) void revalidator.revalidate();
    }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'The catalogue is temporarily unavailable.'); });
    return () => { active = false; };
  }, []);
  return { catalog: initial || catalog, error, loading: !(initial || catalog) && !error };
}
