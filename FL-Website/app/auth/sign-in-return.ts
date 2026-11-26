const appOrigin = 'https://foreverlink.online';

export const orderIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function signInReturn(value: string) {
  const url = new URL(value, appOrigin);
  if (url.origin !== appOrigin) return null;
  if (url.pathname === '/custom' && url.hash === '#request') return '/custom#request';
  const deliveryJob = url.searchParams.get('deliveryJob');
  if (url.pathname === '/admin' && url.hash === '#operations' && deliveryJob && orderIdPattern.test(deliveryJob)) {
    return `/admin?deliveryJob=${deliveryJob}#operations`;
  }

  const slug = /^\/personalise\/([a-z0-9-]+)$/.exec(url.pathname)?.[1];
  if (!slug) return null;
  const result = new URLSearchParams();
  const draft = url.searchParams.get('draft');
  const order = url.searchParams.get('order');
  if (draft && (draft === slug || draft.startsWith(`${slug}:`) && orderIdPattern.test(draft.slice(slug.length + 1)))) result.set('draft', draft);
  if (order && orderIdPattern.test(order)) result.set('order', order);
  const hash = url.hash === '#payment' || url.hash === '#tracking' ? url.hash : '';
  return `${url.pathname}${result.size ? `?${result}` : ''}${hash}`;
}
