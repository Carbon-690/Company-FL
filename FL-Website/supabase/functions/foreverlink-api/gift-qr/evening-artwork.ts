// Paeth-filtered RGB compressed with Brotli. Only this fixed, public blank is
// fetched. The private URL is composed in the function after verification.
export const eveningArtworkUrl = 'https://our-evening.pages.dev/delivery/qr-e06c7c44098e8600.bin';
export const milesArtworkUrl = 'https://miles-apart.pages.dev/delivery/qr-663b6626aaf24df6.bin';
const digest = 'e06c7c44098e86000b6df6698d5232f6d67c1071cceae9a9799ac1c0e3383042';
const length = 1591555;

let cached: Promise<Uint8Array> | undefined;

export function milesArtwork(fetcher: typeof fetch) {
  return readBlank(fetcher, milesArtworkUrl, 2207887, '663b6626aaf24df6f59d4089559caa5ddaaebda214da82e31ef204f3cf74d7de');
}

export async function readBlank(fetcher: typeof fetch, url = eveningArtworkUrl, size = length, expected = digest) {
  const response = await fetcher(url, {
    credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || Number(response.headers.get('content-length')) > size) throw new Error('QR artwork unavailable');
  const data = await response.arrayBuffer();
  if (data.byteLength !== size) throw new Error('Invalid QR artwork');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  if (Array.from(hash, x => x.toString(16).padStart(2, '0')).join('') !== expected) throw new Error('Invalid QR artwork');
  return new Uint8Array(data);
}

export function eveningArtwork(fetcher: typeof fetch) {
  // Cache only the verified public bytes. Isolated test transports stay independent.
  if (fetcher !== globalThis.fetch) return readBlank(fetcher);
  return cached ??= readBlank(fetcher).catch(error => { cached = undefined; throw error; });
}
