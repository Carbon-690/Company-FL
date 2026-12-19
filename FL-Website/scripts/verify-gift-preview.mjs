import { checkArtwork, checkHead, previewSpec } from './gift-link-preview.mjs';

// No customer URLs or fragments as inputs. An optional loopback origin runs
// exactly the same checks against a local Wrangler Pages deployment.
const [key, local, ...extra] = process.argv.slice(2);
if (!key || extra.length || (local !== undefined && !/^http:\/\/127\.0\.0\.1:\d+$/.test(local))) {
  throw new Error('Usage: node scripts/verify-gift-preview.mjs TEMPLATE_KEY [http://127.0.0.1:PORT]');
}
const { root, properties, art } = previewSpec(key);
const base = local ? local + '/' : root;
async function get(url, mime) {
  const response = await fetch(url, {
    redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'WhatsApp/2.24.1', 'cache-control': 'no-cache' },
  });
  if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0] !== mime) {
    throw new Error('Unexpected public response for ' + url + ' (' + response.status + ')');
  }
  return response;
}

let failed = false;
for (const path of ['', 'v2/']) {
  try {
    const response = await get(base + path, 'text/html');
    checkHead(await response.text(), properties);
    if (response.headers.get('referrer-policy') !== 'no-referrer' || !response.headers.get('content-security-policy')) {
      throw new Error('Missing recipient security headers');
    }
    console.log('PASS', base + path, 'public Open Graph metadata and recipient headers');
  } catch (error) {
    console.error('FAIL', base + path, error.message);
    failed = true;
  }
}
const image = art.path ? base + art.path : properties['og:image'];
try {
  const response = await get(image, art.type);
  checkArtwork(Buffer.from(await response.arrayBuffer()), art);
  console.log('PASS', image, 'approved 1200 x 630 artwork');
} catch (error) {
  console.error('FAIL', image, error.message);
  failed = true;
}
if (failed) process.exitCode = 1;
