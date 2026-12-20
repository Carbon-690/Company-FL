import stories from '../scripts/story-artifacts.json' with { type: 'json' };
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';
import { createLocalTransport } from './transport.mjs';
import { validateLocalSettings, localGiftResponse } from './gateway.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
const settings = JSON.parse(await readFile(resolve(directory, '.runtime/settings.json'), 'utf8'));
validateLocalSettings(settings);
const apiPath = '/functions/v1/foreverlink-api';
const localOrigins = new Set(['http://127.0.0.1:55400', 'http://localhost:55400', 'https://localhost']);
const websiteOrigins = new Set([...localOrigins, 'http://127.0.0.1:5175', 'http://localhost:5175']);
const env = {
  FL_EMAIL_DELIVERY_ENABLED: 'true', FL_WHATSAPP_MANUAL_DELIVERY_ENABLED: 'true', FL_WHATSAPP_TEMPLATE_V2_ENABLED: 'true',
  SUPABASE_URL: settings.API_URL, SUPABASE_SERVICE_ROLE_KEY: settings.SERVICE_ROLE_KEY, SUPABASE_ANON_KEY: settings.ANON_KEY,
  FL_WORKER_SECRET: settings.workerSecret, FL_PUBLIC_SITE_URL: 'https://localhost', FL_ALLOWED_ORIGINS: [...websiteOrigins].join(','),
  RESEND_API_KEY: 'LOCAL-ONLY-NOT-A-PROVIDER-KEY', FL_EMAIL_FROM: 'Forever Link <gifts@foreverlink.local>', RESEND_WEBHOOK_SECRET: settings.resendSecret,
  WHATSAPP_ACCESS_TOKEN: 'LOCAL-ONLY-NOT-A-PROVIDER-KEY', WHATSAPP_GRAPH_VERSION: 'v23.0', WHATSAPP_PHONE_NUMBER_ID: '000000000000000',
  WHATSAPP_GIFT_TEMPLATE_NAME: 'local_simulated_gift', WHATSAPP_GIFT_TEMPLATE_LANGUAGE: 'en', WHATSAPP_APP_SECRET: settings.whatsappSecret,
};
const transport = await createLocalTransport({ stateDir: resolve(directory, '.runtime'), supabaseUrl: settings.API_URL, mailpitUrl: settings.MAILPIT_URL });
const handler = createHandler({ env, fetch: transport.fetch });
async function rpc(action, payload = {}, name = 'fl_production', actor = settings.buyerId) {
  const response = await transport.fetch(`${settings.API_URL}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: settings.SERVICE_ROLE_KEY, authorization: `Bearer ${settings.SERVICE_ROLE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_action: action, p_actor: actor, p_payload: payload }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? 'Local database request failed.');
  return data;
}
const environment = await rpc('environment.check', {}, 'fl_local_capture', null);
if (!environment.local || environment.origin !== 'https://localhost') throw new Error('The local database marker is missing.');

let session;
async function buyerSession() {
  if (!session || session.expires_at < Date.now() / 1000 + 60) {
    const response = await transport.fetch(`${settings.API_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: settings.PUBLISHABLE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ email: settings.buyerEmail, password: settings.buyerPassword }),
    });
    if (!response.ok) throw new Error('The local buyer session could not be opened.');
    session = await response.json();
  }
  return session;
}
async function accountAction(action, payload = {}) {
  const auth = await buyerSession();
  const response = await handler(new Request(`http://127.0.0.1:55400${apiPath}`, {
    method: 'POST', headers: { authorization: `Bearer ${auth.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify({ action, payload }),
  }));
  const value = await response.json();
  if (!response.ok) throw new Error(value.error?.message ?? 'The local account action failed.');
  return value.data;
}
let paused = false, running = false, lastWorker = null;
async function runWorker() {
  if (running) return { busy: true };
  running = true;
  try {
    const response = await handler(new Request(`http://127.0.0.1:55400${apiPath}/internal/jobs`, { method: 'POST', headers: { authorization: `Bearer ${settings.workerSecret}` } }));
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message ?? 'Local worker failed.');
    lastWorker = { at: new Date().toISOString(), ...result.data };
    return lastWorker;
  } finally { running = false; }
}
const timer = setInterval(() => { if (!paused) runWorker().catch(() => { lastWorker = { at: new Date().toISOString(), error: 'The local worker needs attention.' }; }); }, 4000);

const templates = {
  ...Object.fromEntries(Object.entries(stories).map(([key, { folder, entrypoints }]) =>
    [key, { folder, files: entrypoints, assets: [] }])),
  'miles-apart': { folder: 'Miles Apart', files: [
    'index.html', 'favicon.ico', 'access.css', 'recipient-entry.js', 'gift-loader.js', 'runtime-config.js',
    'scene.html', 'style.css', 'sample.js', 'art.js', 'music.js', 'story.js',
    'assets/fonts/dm-serif-OFL.txt', 'assets/fonts/dm-sans-OFL.txt', 'assets/fonts/caveat-OFL.txt',
  ], assets: ['assets/'] },
  'our-evening': { folder: 'Our evening', files: [
    'index.html', 'favicon.ico', 'access.css', 'recipient-entry.js', 'gift-loader.js', 'runtime-config.js',
    'scene.html', 'style.css', 'sample.js', 'lake.js', 'script.js',
    'assets/fonts/cormorant-garamond-OFL.txt', 'assets/fonts/dm-sans-OFL.txt',
  ], assets: ['assets/'] },
  'hold-me-close': { folder: 'Hold Me close', files: ['index.html', 'style.css', 'script.js', 'editMe.js', 'gift-loader.js', 'runtime-config.js'], assets: ['assets/'] },
  'promises-i-made': { folder: 'Promises I made', files: ['index.html', 'styles.css', 'script.js', 'config.js', 'gift-loader.js', 'runtime-config.js'], assets: ['asset/'] },
  'night-sky-love': { folder: 'NightSkyLove Template', files: [
    'index.html', 'style.css', 'constellation.css', 'cosmic-gesture.css', 'envelope.css',
    'star1.css', 'star2.css', 'star3.css', 'star4.css', 'finale.css',
    'recipient-entry.js', 'gift-loader.js', 'runtime-config.js', 'scene-settings.js', 'scene-lifecycle.js',
    'gift.js', 'constellation-core.js', 'cosmic-gesture.js', 'envelope.js', 'star1-story.js',
    'story-paragraphs.js', 'star2-keepsakes.js', 'star3-memory-orbit.js', 'star4-dates.js', 'finale.js',
    'assets/cosmic-hand.png',
    'assets/demo/demo_img-1.webp', 'assets/demo/demo_img-2.webp',
    'assets/demo/demo_img-3.webp', 'assets/demo/demo_img-4.webp',
    'assets/demo/demo_img-5.webp', 'assets/demo/demo_img-6.webp',
    'assets/demo/demo_img-7.webp', 'assets/demo/demo_img-8.webp',
    'assets/sounds/background.mp3', 'assets/sounds/charge-start.mp3',
  ], assets: [] },
  'warm-of-kiss': { folder: 'Warm of Kiss', files: ['index.html', 'style.css', 'script.js', 'config.js', 'gsap.min.js', 'gift-loader.js', 'runtime-config.js'], assets: ['assets/'] },
  'melody-secret': { folder: 'Melody Secret', files: ['index.html', 'style.css', 'script.js', 'config.js', 'gift-loader.js', 'runtime-config.js'], assets: ['asset/'] },
  'valentine-edition': { folder: 'Valentine Edition', files: ['index.html', 'style.css', 'script.js', 'config.js', 'gift-loader.js', 'runtime-config.js', 'confetti.browser.min.js'], assets: ['asset/'] },
};
const types = { '.ico': 'image/x-icon', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
async function templateResponse(path) {
  const match = /^\/templates\/([a-z-]+)\/(?:v2\/)?(.*)$/.exec(path);
  const template = match && templates[match[1]];
  if (!template) return new Response('Template not found', { status: 404 });
  const name = decodeURIComponent(match[2] || 'index.html');
  if (name.split('/').some(part => part.startsWith('.') || part.includes('\\')) || (!template.files.includes(name) && !template.assets.some(prefix => name.startsWith(prefix)))) return new Response('Not found', { status: 404 });
  if (name === 'runtime-config.js') return new Response(`export const apiBase = 'https://localhost${apiPath}/gift';`, { headers: { 'content-type': types['.js'] } });
  const root = await realpath(resolve(directory, '../../Digital-Artifacts/Dynamic-Hydrated-Artifacts', template.folder));
  let file;
  try { file = await realpath(resolve(root, name)); } catch { return new Response('Not found', { status: 404 }); }
  if (!file.startsWith(`${root}${sep}`) || !(await stat(file)).isFile()) return new Response('Not found', { status: 404 });
  let content = await readFile(file);
  if (name === 'gift-loader.js') content = Buffer.from(content.toString().replace("const trustedOrigin = 'https://wbmymigalgpaictdhxhq.supabase.co';", "const trustedOrigin = 'https://localhost';"));
  return new Response(content, { headers: { 'content-type': types[extname(name)] ?? 'application/octet-stream', 'referrer-policy': 'no-referrer' } });
}

const server = createServer(async (incoming, outgoing) => {
  try {
    if (!['127.0.0.1:55400', 'localhost:55400', 'localhost'].includes(incoming.headers.host)) return void outgoing.writeHead(403).end();
    const origin = incoming.headers.origin;
    const path = new URL(incoming.url, 'http://127.0.0.1:55400').pathname;
    const method = incoming.method ?? 'GET';
    const websiteCapture = path === '/__local/capture' && origin && websiteOrigins.has(origin);
    if (websiteCapture) {
      outgoing.setHeader('access-control-allow-origin', origin);
      outgoing.setHeader('vary', 'Origin');
      if (method === 'OPTIONS') {
        outgoing.writeHead(204, { 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type' }).end(); return;
      }
    }
    const chunks = []; let size = 0;
    for await (const chunk of incoming) { size += chunk.length; if (size > 300000) throw new Error('Request is too large.'); chunks.push(chunk); }
    const body = Buffer.concat(chunks);
    const request = new Request(`http://127.0.0.1:55400${incoming.url}`, { method, headers: incoming.headers, ...(!['GET', 'HEAD'].includes(method) && body.length ? { body } : {}) });
    let response;
    if (path.startsWith('/__local/')) {
      if (origin && !localOrigins.has(origin) && !websiteCapture) return void outgoing.writeHead(403).end();
      if (method === 'POST' && !incoming.headers['content-type']?.startsWith('application/json')) return void outgoing.writeHead(415).end();
      const payload = method === 'POST' ? JSON.parse(body.toString() || '{}') : {};
      let result;
      if (path === '/__local/state' && method === 'GET') result = { local: true, buyer_email: settings.buyerEmail, paused, lastWorker, records: await accountAction('orders.list'), messages: await transport.messages(), operations: await accountAction('admin.operations') };
      else if (path === '/__local/session' && method === 'POST') result = await buyerSession();
      else if (path === '/__local/api' && method === 'POST') result = await accountAction(payload.action, payload.payload ?? {});
      else if (path === '/__local/capture' && method === 'POST') {
        let actor = settings.buyerId;
        if (incoming.headers.authorization || (origin && !localOrigins.has(origin))) {
          const userResponse = await transport.fetch(`${settings.API_URL}/auth/v1/user`, { headers: { apikey: settings.ANON_KEY, authorization: incoming.headers.authorization ?? '' } });
          const user = await userResponse.json();
          if (!userResponse.ok || !user.id || !user.email_confirmed_at || user.is_anonymous) throw new Error('A verified local account is required.');
          actor = user.id;
        }
        result = await rpc('payment.confirm', { order_id: payload.order_id, request_key: `local-confirm-${payload.order_id}` }, 'fl_local_capture', actor);
      }
      else if (path === '/__local/worker' && method === 'POST') result = await runWorker();
      else if (path === '/__local/pause' && method === 'POST') { paused = payload.paused === true; result = { paused }; }
      else if (path === '/__local/receipt' && method === 'POST') result = await transport.deliver(payload.id, handler, env);
      else if (path === '/__local/fail-next' && method === 'POST') { await transport.failNext(payload.channel); result = { queued: true }; }
      else return void outgoing.writeHead(404).end();
      response = Response.json({ data: result });
    } else if (path.startsWith(apiPath)) {
      // The workbench owns worker authentication; never proxy it from a browser.
      if (path.endsWith('/internal/jobs')) return void outgoing.writeHead(403).end();
      response = await handler(request);
      if (path === apiPath && method !== 'OPTIONS' && response.status !== 204 && response.ok && response.headers.get('content-type')?.includes('application/json')) {
        const value = await response.json();
        if (value.data?.capabilities) value.data.capabilities = { ...value.data.capabilities, artifacts_enabled: true, free_claims_enabled: true };
        response = Response.json(value, { status: response.status, headers: response.headers });
      }
      if (path.includes('/gift/')) response = await localGiftResponse(response, settings.API_URL);
    } else if (path.startsWith('/auth/v1/') || path.startsWith('/storage/v1/') || path.startsWith('/rest/v1/')) {
      if (origin && !websiteOrigins.has(origin)) return void outgoing.writeHead(403).end();
      response = await transport.fetch(`${settings.API_URL}${incoming.url}`, { method, headers: incoming.headers, ...(!['GET', 'HEAD'].includes(method) && body.length ? { body } : {}) });
      const headers = new Headers(response.headers); headers.delete('content-encoding'); headers.delete('content-length');
      if (origin) headers.set('access-control-allow-origin', origin);
      response = new Response(response.body, { status: response.status, headers });
    } else if (path.startsWith('/templates/')) response = await templateResponse(path);
    else if (path === '/account' || path === '/admin') {
      const destination = new URL(path, 'http://127.0.0.1:5175');
      destination.search = new URL(request.url).search;
      response = Response.redirect(destination, 302);
    }
    else if (path === '/' || path === '/workbench.js' || path === '/workbench.css') {
      const file = path === '/' ? 'workbench.html' : path.slice(1);
      response = new Response(await readFile(resolve(directory, file)), { headers: { 'content-type': types[extname(file)] } });
    } else response = new Response('Not found', { status: 404 });
    const headers = Object.fromEntries(response.headers); headers['cache-control'] = 'no-store'; headers['x-content-type-options'] = 'nosniff';
    outgoing.writeHead(response.status, headers);
    if (method === 'HEAD') outgoing.end(); else outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    // Local diagnostic errors contain no credentials, tokens or message bodies.
    const message = error instanceof Error ? error.message : 'The local action failed.';
    outgoing.writeHead(400, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ error: { message } }));
  }
});
server.listen(55400, '127.0.0.1', () => console.log('Local gift workbench and API listening at http://127.0.0.1:55400'));
function stop() { clearInterval(timer); server.close(() => process.exit(0)); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
