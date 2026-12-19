// Exercises real running local services. No route mocks or external provider I/O.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { publicGiftLink } from '../supabase/functions/foreverlink-api/recipient-links.ts';
import { giftTokenFromHash } from '../supabase/functions/foreverlink-api/gift-token.ts';

const directory = dirname(fileURLToPath(import.meta.url));
const base = 'http://127.0.0.1:55400';
const evidence = '/tmp/foreverlink-local-gifts';
await mkdir(evidence, { recursive: true });
const checks = [];
const pass = text => { checks.push(text); console.log(`PASS ${text}`); };
async function local(path, payload) {
  const response = await fetch(`${base}/__local/${path}`, payload === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  const value = await response.json();
  if (!response.ok || value.error) throw new Error(value.error?.message ?? `Local ${path} failed.`);
  return value.data;
}
const api = (action, payload = {}) => local('api', { action, payload });
const state = () => local('state');
const orderById = async id => (await state()).records.orders.find(order => order.id === id);
const worker = async () => { for (let i = 0; i < 3; i++) await local('worker', {}); };
async function open(link, key, pin) {
  const response = await fetch(`${base}/functions/v1/foreverlink-api/gift/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: new URL(link).hash.slice(6), template_key: key, template_version: 2, ...(pin ? { pin } : {}) }) });
  return { status: response.status, value: await response.json() };
}
let browser;
await local('pause', { paused: true });
try {
  const preflight = await fetch(`${base}/functions/v1/foreverlink-api`, { method: 'OPTIONS', headers: { origin: 'http://127.0.0.1:5175', 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,apikey,content-type' } });
  assert.equal(preflight.status, 204); assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5175');
  pass('local website CORS preflight');
  const pids = await readFile(resolve(directory, '.runtime/processes.json'), 'utf8');
  const repeated = spawnSync(process.execPath, [resolve(directory, 'manage.mjs'), 'up'], { encoding: 'utf8', timeout: 20000 });
  assert.equal(repeated.status, 0); assert.equal(await readFile(resolve(directory, '.runtime/processes.json'), 'utf8'), pids);
  pass('repeating startup preserves the running services and process record');
  // Existing inbox links must still work after stopping/starting the stack.
  const before = await state();
  for (const message of before.messages.filter(message => message.gift_url && message.status === 'accepted')) {
    const order = before.records.orders.find(order => message.text.includes(`Support reference: ${order.reference}`));
    if (!order || new Date(order.expires_at).getTime() < Date.now()) continue;
    const recovered = await api('gifts.link', { order_id: order.id });
    assert.equal(recovered.url, publicGiftLink(message.gift_url));
  }
  await worker(); assert.equal((await state()).messages.length, before.messages.length);
  pass('persisted gift links survive restart and idle workers add no duplicate sends');

  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await page.locator('#worker-status').filter({ hasText: 'Worker paused' }).waitFor();
  await page.locator('input[name=recipient]').fill('Avery');
  const recipientEmail = `avery-${Date.now()}@example.test`;
  await page.locator('input[name=email]').fill(recipientEmail);
  await page.locator('input[name=whatsapp]').fill('+919876543210');
  const message = 'Every little moment with you is worth keeping. Prepared privately on our local server.';
  await page.locator('textarea[name=message]').fill(message);
  await page.getByRole('button', { name: 'Create and lock local gift' }).click();
  await page.locator('#notice').filter({ hasText: 'Personalization locked' }).waitFor();
  const order = (await state()).records.orders.find(order => order.delivery?.email === recipientEmail);
  assert.ok(order && ['submitted', 'preparing'].includes(order.fulfilment_status));
  const prepared = await api('gifts.prepare', { order_id: order.id });
  assert.equal(prepared.released, false);
  await assert.rejects(() => api('gifts.link', { order_id: order.id }), /not yet available/);
  pass('browser personalization locks real data and unpaid preparation cannot share');

  // Use a real local Supabase session in the real account UI. The separate OTP
  // sign-in check can be exercised manually in the same local Mailpit inbox.
  const session = await local('session', {});
  await context.addInitScript(value => localStorage.setItem('sb-127-auth-token', JSON.stringify(value)), session);
  const account = await context.newPage(); account.on('pageerror', error => errors.push(error.message));
  await account.goto('http://127.0.0.1:5175/account');
  await account.getByRole('button', { name: `View order ${order.reference}`, exact: true }).click();
  const checkout = account.locator('article').filter({ hasText: `Order ${order.reference}` }).getByRole('region', { name: 'Local development checkout' });
  const confirmationResponse = account.waitForResponse(response => response.url() === `${base}/__local/capture` && response.request().method() === 'POST');
  await checkout.getByRole('button', { name: 'Confirm simulated local payment' }).click();
  const confirmation = await confirmationResponse;
  assert.equal(confirmation.status(), 200); assert.equal((await confirmation.json()).data.simulated, true);
  assert.ok((await orderById(order.id)).paid_at);
  await account.screenshot({ path: resolve(evidence, 'account-desktop.png') });
  pass('actual website checkout authenticates and confirms only the synthetic local payment');

  await worker();
  let current = await orderById(order.id);
  assert.equal(current.delivery_status.find(channel => channel.channel === 'email').status, 'accepted');
  assert.equal(current.delivery_status.find(channel => channel.channel === 'whatsapp').status, 'awaiting_manual_delivery');
  assert.equal(current.delivered_at, null);
  const link = (await api('gifts.link', { order_id: order.id })).url;
  assert.match(link, /^https:\/\/localhost\/templates\/melody-secret\/#gift=/);
  assert.ok(giftTokenFromHash(new URL(link).hash));
  let messages = (await state()).messages;
  const mail = messages.find(item => item.gift_url === link && item.channel === 'email' && item.destination === recipientEmail);
  assert.equal(mail.destination, recipientEmail); assert.ok(mail.html.includes(`/view-gift#link=${encodeURIComponent(link)}`));
  assert.equal(messages.filter(item => item.gift_url === link && item.channel === 'email').length, 1);
  const inbox = await (await fetch('http://127.0.0.1:55324/api/v1/messages')).json();
  assert.ok(inbox.messages.some(item => item.To.some(address => address.Address === recipientEmail)));
  pass('recipient email and internal WhatsApp request reach the local inbox independently');

  const opened = await open(link, 'melody-secret'); assert.equal(opened.status, 200); assert.equal(opened.value.data.payload.message, message);
  assert.deepEqual(Object.keys(opened.value.data.payload).sort(), ['message', 'music', 'recipient']);
  assert.equal((await open(link, 'valentine-edition')).status, 404);
  assert.equal((await open(link.replace(/#gift=.*/, `#gift=${'0'.repeat(64)}`), 'melody-secret')).status, 404);
  messages = (await state()).messages;
  const whatsapp = messages.find(item => item.text.includes('deliveryJob=' + current.delivery_status.find(channel => channel.channel === 'whatsapp').job_id) && item.destination === 'mail-admin@foreverlink.online');
  assert.ok(whatsapp); assert.equal(whatsapp.channel, 'email'); assert.equal(whatsapp.gift_url, null);
  const whatsappJob = current.delivery_status.find(channel => channel.channel === 'whatsapp').job_id;
  assert.ok(whatsapp.text.includes('deliveryJob=' + whatsappJob));
  const draft = new URL((await api('admin.delivery.whatsapp_task', { job_id: whatsappJob, intent: 'open' })).draft_url);
  assert.equal(draft.pathname, '/919876543210'); assert.ok(draft.searchParams.get('text').split('\n').includes(link));
  assert.equal(messages.some(item => item.gift_url === link && item.channel === 'whatsapp'), false);
  await local('receipt', { id: whatsapp.id });
  assert.equal((await orderById(order.id)).delivered_at, null);
  await api('admin.delivery.mark_sent', { job_id: whatsappJob });
  await local('receipt', { id: mail.id });
  current = await orderById(order.id);
  assert.equal(current.delivery_status.find(channel => channel.channel === 'email').status, 'delivered');
  assert.equal(current.delivery_status.find(channel => channel.channel === 'whatsapp').status, 'manually_sent');
  assert.equal((await local('receipt', { id: mail.id })).deduplicated, true);
  pass('operator alert opens the protected task; its receipt never delivers WhatsApp; admin records manual sending');

  await api('personalizations.pin', { order_id: order.id, pin: '0123' });
  assert.equal((await open(link, 'melody-secret')).value.data.pin_required, true);
  assert.equal((await open(link, 'melody-secret', '1111')).status, 401);
  assert.equal((await open(link, 'melody-secret', '0123')).status, 200);
  assert.equal((await api('gifts.link', { order_id: order.id })).url, link);
  await api('personalizations.pin', { order_id: order.id, pin: null });
  pass('PIN enforcement and stable gift token');

  // Photo gift: real signed upload, Storage verification, manifest and media gate.
  const photoOrder = (await api('orders.draft', { product_id: 'xxx1', request_key: crypto.randomUUID(), delivery: { email: `photo-${Date.now()}@example.test` } })).order;
  const bytes = await readFile(resolve(directory, '../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close/assets/demo-memory-1.jpg'));
  const photos = [];
  for (let i = 0; i < 5; i++) {
    const { upload } = await api('uploads.prepare', { order_id: photoOrder.id, filename: `local-photo-${i + 1}.jpg`, content_type: 'image/jpeg', size_bytes: bytes.length });
    assert.equal(new URL(upload.signed_url).origin, 'http://127.0.0.1:55321');
    const sent = await fetch(upload.signed_url, { method: 'PUT', headers: { 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: bytes }); assert.ok(sent.ok);
    await api('uploads.complete', { order_id: photoOrder.id, upload_id: upload.id }); photos.push(upload.id);
  }
  await api('personalizations.update', { order_id: photoOrder.id, schema_version: 2, data: { recipient: 'Avery', sender: 'Taylor', message: 'Five memories, kept just for you.', photos, first_meeting: '2024-01-15', first_date: '2024-02-14', proposal_date: '2025-02-14', promise: 'To be there.', bucket_list: 'Watch the sunrise together.', final_message: 'Always.' } });
  await api('personalizations.lock', { order_id: photoOrder.id }); await local('capture', { order_id: photoOrder.id }); await worker();
  const photoLink = (await api('gifts.link', { order_id: photoOrder.id })).url;
  const photoGift = await open(photoLink, 'valentine-edition'); assert.equal(photoGift.status, 200); assert.equal(photoGift.value.data.payload.photos.length, 5);
  const mediaUrl = photoGift.value.data.payload.photos[0].url;
  assert.ok(mediaUrl.startsWith('https://localhost/functions/v1/foreverlink-api/gift/media/'));
  const media = await fetch(mediaUrl.replace('https://localhost', base)); assert.equal(media.status, 200); assert.equal((await media.arrayBuffer()).byteLength, bytes.length);
  const deniedMedia = await fetch(mediaUrl.replace('https://localhost', base).split('?')[0]); assert.ok(deniedMedia.status >= 400);
  pass('five real private uploads prepare, release and stream through the recipient media boundary');

  for (const [name, viewport] of [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]]) {
    const recipient = await browser.newContext({ ignoreHTTPSErrors: true, viewport });
    const giftPage = await recipient.newPage(); giftPage.on('pageerror', error => errors.push(error.message));
    await giftPage.goto(photoLink); await giftPage.locator('#gift-content').waitFor({ state: 'visible' });
    await giftPage.waitForFunction(() => { const heading = document.querySelector('h1[data-couple-names]'); return heading?.classList.contains('active') && getComputedStyle(heading).opacity === '1'; });
    assert.match(await giftPage.title(), /Avery/);
    await giftPage.screenshot({ path: resolve(evidence, `recipient-${name}.png`) });
    await giftPage.goto(base); await giftPage.locator('[data-order-id]').first().waitFor();
    assert.equal(await giftPage.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await giftPage.screenshot({ path: resolve(evidence, `workbench-${name}.png`), fullPage: true }); await recipient.close();
  }
  assert.deepEqual(errors, []);
  pass('desktop/mobile real recipient templates and workbench render without runtime errors or overflow');
  await writeFile(resolve(directory, '.runtime/verification.json'), JSON.stringify({ at: new Date().toISOString(), checks, order_id: order.id, media_order_id: photoOrder.id, screenshots: evidence }, null, 2), { mode: 0o600 });
  console.log(`Verified ${checks.length} critical local checks. Screenshots: ${evidence}`);
} finally {
  await browser?.close();
  await local('pause', { paused: false }).catch(() => {});
}
