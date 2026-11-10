import { useEffect, useState } from 'react';
import { backendRequest, type Catalog } from './backend';

let pending: Promise<Catalog> | undefined;
let saved: Catalog | null = null;
export function invalidateCatalog() { pending = undefined; saved = null; }
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(saved);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    pending ??= backendRequest<Catalog>('catalog.list').then(value => { saved = value; return value; }).catch(failure => { pending = undefined; throw failure; });
    void pending.then(value => { if (active) setCatalog(value); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'The catalogue is temporarily unavailable.'); });
    return () => { active = false; };
  }, []);
  return { catalog, error, loading: !catalog && !error };
}
