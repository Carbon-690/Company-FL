import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, readFile, writeFile, utimes, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { musicWithLargeTag } from './helpers/music-fixtures';
import { tinyPng } from './helpers/photo-fixtures';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const now = '2026-11-14T10:00:00Z';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const templates = {
  'melody-secret': { id: 'xxx2', title: 'Melody Secret', photos: 0, songs: 2, recipient: true, sender: false, letter: 'Proposal message' },
  'hold-me-close': { id: 'xxx3', title: 'Hold Me Close', photos: 3, songs: 0, recipient: true, sender: true, letter: 'Your letter' },
  'promises-i-made': { id: 'xxx5', title: 'Promises I Made', photos: 5, songs: 0, recipient: true, sender: false, letter: null },
  'warm-of-kiss': { id: 'xxx4', title: 'Warm of Kiss', photos: 5, songs: 0, recipient: false, sender: false, letter: null },
  'valentine-edition': { id: 'xxx1', title: 'Valentine Edition', photos: 5, songs: 0, recipient: true, sender: true, letter: 'Your message' },
} as const;
type Template = keyof typeof templates;

async function savedDraft(page: Page, slug: string) {
  return page.evaluate(async slug => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('foreverlink-personalisation-v1', 1); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try {
      const record = await new Promise<any>((resolve, reject) => { const request = database.transaction('drafts','readonly').objectStore('drafts').get(slug); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      return record ? { pin: record.draft.pin, photos: record.draft.photos.map((id: string) => record.files[id]?.name || id), songs: record.draft.musicIds.map((id: string) => record.files[id]?.name || id), fileSizes: Object.values(record.files).map(file => (file as File).size) } : null;
    } finally { database.close(); }
  },slug);
}
const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({page}) => { const errors: string[] = []; runtimeErrors.set(page,errors); page.on('pageerror', error => errors.push(error.message)); });
test.afterEach(async ({page}) => { expect(runtimeErrors.get(page)).toEqual([]); });

async function setup(page: Page, { free = false, signedIn = false, pending = false, template = 'melody-secret', verifyResponseLost = false, dismissFirst = false, whatsappAvailable = true }: { free?: boolean; signedIn?: boolean; pending?: boolean; template?: Template; verifyResponseLost?: boolean; dismissFirst?: boolean; whatsappAvailable?: boolean } = {}) {
  await setupBackendBoundary(page, { signedIn });
  const commands: { action: string; payload: Record<string, any>; guest?: string }[] = [];
  const meta = templates[template];
  const product = { id: meta.id, slug: template, title: meta.title, kind: free ? 'free' : 'paid', price_minor: free ? 0 : 6900, currency: 'INR', published: true, template_key: template, template_version: 2, hosting_months: 9, image_url: '/assets/store/gift-2-ivory-v2.webp' };
  const order = { id: orderId, reference: 'FL-O-JOURNEY', product_id: product.id, product_title: product.title, kind: product.kind, source: 'standard', template_key: product.template_key, template_version: 2, role: signedIn ? 'purchaser_owner' : 'guest', status: 'ACCEPTED', fulfilment_status: 'draft', payment_mode: 'live', amount_minor: product.price_minor, currency: 'INR', created_at: now, paid_at: null as string | null, ready_at: null, delivered_at: null, expires_at: null, released_at: null as string | null, personalization_locked_at: null as string | null, delivery: {} };
  let data = {}, payment: any = null;
  const uploads: { id: string; filename: string; content_type: string; size_bytes: number; status: string }[] = [];
  const uploadedFiles: { type: string; bytes: Buffer }[] = [];
  await page.route('https://upload.journey.test/**', route => {
    const method = route.request().method();
    if (method === 'PUT') uploadedFiles.push({ type: route.request().headers()['content-type'], bytes: route.request().postDataBuffer()! });
    return route.fulfill({ status: method === 'OPTIONS' ? 204 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,OPTIONS' }, body: method === 'GET' ? tinyPng() : '' });
  });
  await page.route('https://checkout.razorpay.com/v1/checkout.js', route => route.fulfill({ contentType: 'application/javascript', body: `window.Razorpay=class {constructor(options){this.options=options}on(){}open(){window.journeyCheckoutOpens=(window.journeyCheckoutOpens||0)+1;if(${dismissFirst}&&window.journeyCheckoutOpens===1){this.options.modal.ondismiss();return;}this.options.handler({razorpay_order_id:'order_journey',razorpay_payment_id:'pay_journey',razorpay_signature:'fixture'})}}` }));
  await page.route(api, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const command = route.request().postDataJSON(); commands.push({ ...command, guest: route.request().headers()['x-fl-guest-token'] });
    const json = (value: unknown) => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ data: value }) });
    const record = () => ({ personalization: { data, schema_version: 2, locked_at: order.personalization_locked_at, submitted_at: order.personalization_locked_at }, uploads, template_key: product.template_key, template_version: 2 });
    if (command.action === 'catalog.list') return json({ products: [product], capabilities: { payments_enabled: true, payments_mode: 'live', guest_checkout_enabled: true, free_claims_enabled: true, artifacts_enabled: true, delivery_channels: { email: true, whatsapp: whatsappAvailable } } });
    if (command.action === 'reviews.list') return json({ reviews: [], total: 0, average: null });
    if (command.action === 'uploads.prepare') { const upload = { id: `1a2463c7-2134-4bfa-b479-${String(uploads.length + 1).padStart(12,'0')}`, filename: command.payload.filename, content_type: command.payload.content_type, size_bytes: command.payload.size_bytes, status: 'reserved' }; uploads.push(upload); return json({ upload: { ...upload, signed_url: `https://upload.journey.test/${upload.id}` } }); }
    if (command.action === 'uploads.complete') { const upload = uploads.find(item => item.id === command.payload.upload_id); if (upload) upload.status = 'ready'; return json({ready:true}); }
    if (command.action === 'uploads.read') return json({signed_url:`https://upload.journey.test/${command.payload.upload_id}`});
    if (['checkout.create', 'orders.draft'].includes(command.action)) { order.delivery = command.payload.delivery; return json({ order, ...record() }); }
    if (command.action === 'checkout.resume') return json({ order, ...record(), payment });
    if (command.action === 'personalizations.update') { data = command.payload.data; return json({ saved: true }); }
    if (command.action === 'personalizations.lock') { order.personalization_locked_at = now; order.fulfilment_status = 'submitted'; return json({ locked: true }); }
    if (command.action === 'checkout.delivery') { order.delivery = command.payload.delivery; return json({ saved: true, order }); }
    if (command.action === 'personalizations.get') return json(record());
    if (command.action === 'payments.begin') { payment = { id: '9a2463c7-2134-4bfa-b479-d9fc3487bb49', order_id: orderId, amount_minor: 6900, currency: 'INR', status: 'created', purpose: 'purchase', provider_order_id: 'order_journey', provider_mode: 'live', setup_state: 'ready' }; return json({ payment, mode: 'live', key_id: 'rzp_live_fixture' }); }
    if (command.action === 'payments.verify') { payment.status = pending ? 'authorized' : 'captured'; if (!pending) order.paid_at = now; if (verifyResponseLost) return route.fulfill({ status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({error:{message:'Payment response interrupted. Check its status before retrying.'}}) }); return json({ payment, mode: 'live', pending }); }
    if (command.action === 'payments.status') { if (payment?.status === 'authorized') { payment.status = 'captured'; order.paid_at = now; } return json({ payment, mode: 'live' }); }
    if (command.action === 'gifts.prepare') { order.released_at = now; return json({ prepared: true, released: true }); }
    if (command.action === 'checkout.claim') { order.role = 'purchaser_owner'; return json({ order, claimed: true }); }
    return route.fallback();
  });
  await page.goto(`/personalise/${template}`);
  await expect(page.getByRole('heading', {name:'Make it personal.',exact:true})).toBeVisible();
  return { commands, order, product, uploadedFiles };
}

async function openDeliveryStep(page: Page) {
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A song for every ordinary Tuesday together.');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add delivery address', exact: true })).toBeVisible();
}

async function fillJourney(page: Page) {
  await openDeliveryStep(page);
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: /Continue to (payment|confirmation)/ }).click();
}

test('paid guests complete the three checkpoints using actual catalog totals and server-confirmed payment', async ({ page }) => {
  const { commands } = await setup(page);
  await fillJourney(page);
  await expect(page.getByRole('heading', { name: 'One last little look.', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Selected gift' })).toContainText('₹69');
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  const receiptDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  expect(commands.find(command => command.action === 'checkout.create')?.guest).toMatch(/^[a-f0-9]{64}$/);
  // Melody's server schema rejects even an empty photos field.
  expect(commands.find(command => command.action === 'personalizations.update')?.payload.data).toEqual({ recipient: 'Alex', message: 'A song for every ordinary Tuesday together.', instagram: '', music: [] });
  expect(commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
  expect(commands.findIndex(command => command.action === 'personalizations.lock')).toBeLessThan(commands.findIndex(command => command.action === 'payments.begin'));
  await expect(page.getByText('FL-O-JOURNEY', { exact: true }).first()).toBeVisible();
  const receipt = await receiptDownload;
  expect(receipt.suggestedFilename()).toBe('FL-O-JOURNEY-receipt.pdf');
  const receiptPath = `/tmp/foreverlink-order-receipt-${test.info().project.name}.pdf`;
  await receipt.saveAs(receiptPath);
  expect((await readFile(receiptPath)).subarray(0, 5).toString()).toBe('%PDF-');
  await page.reload();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  await page.getByText('View & download receipt', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download PDF receipt', exact: true })).toBeEnabled();
  // A manual re-download still works after returning to the success page.
  const manualReceipt = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF receipt', exact: true }).click();
  await manualReceipt;
  expect(downloads).toHaveLength(2);
  await page.screenshot({ path: `/tmp/personalisation-success-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Track your gift', exact: true }).click();
  await expect(page.getByRole('heading', { name: /A little closer to ready/ })).toBeVisible();
  await expect(page.getByText('Payment confirmed', { exact: true })).toBeVisible();
  const checks = commands.filter(command => command.action === 'checkout.resume').length;
  await page.getByRole('button', { name: 'Refresh order status', exact: true }).click();
  await expect.poll(() => commands.filter(command => command.action === 'checkout.resume').length).toBe(checks + 1);
  await expect(page.getByRole('button', { name: 'Refresh order status', exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('heading', { name: /A little closer to ready/ })).toBeVisible();
  await expect(page.getByText('FL-O-JOURNEY', { exact: true }).first()).toBeVisible();
});

test('drafts survive reload and validation keeps incomplete details at the correct checkpoint', async ({ page }) => {
  await setup(page, { whatsappAvailable: false });
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByText('Add the name of the person this is for.', { exact: true })).toBeVisible();
  await page.getByLabel('Their name', { exact: true }).fill('A saved name');
  await page.getByLabel('Proposal message', { exact: true }).fill('Words saved before I leave.');
  await expect(page.getByRole('status').filter({ hasText: /saved/i }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('A saved name');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /^WhatsApp/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await expect(page.getByText('Choose at least one available way to deliver the gift.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: `/tmp/personalisation-delivery-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
});

test('guests can choose manual WhatsApp delivery without adding email', async ({ page }) => {
  const { commands } = await setup(page);
  await openDeliveryStep(page);
  await expect(page.getByRole('checkbox', { name: /^Email/ })).toBeVisible();
  await page.getByRole('checkbox', { name: /^WhatsApp/ }).check();
  await expect(page.getByText('Our team sends WhatsApp gifts manually after preparation.')).toBeVisible();
  const phone = page.getByLabel('Your WhatsApp number');
  await phone.fill('91 98765 43210');
  const continueToPayment = page.getByRole('button', { name: 'Continue to payment', exact: true });
  await continueToPayment.click();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await phone.fill('+91 98765 43210');
  await continueToPayment.click();
  await expect(page.getByText('+91 98765 43210', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  for (const action of ['checkout.create', 'checkout.delivery']) {
    expect(commands.find(command => command.action === action)?.payload.delivery).toEqual({ whatsapp: '+919876543210' });
  }
});

test('pending payment stays at checkout until provider status confirms capture', async ({ page }) => {
  const { commands } = await setup(page, { pending: true });
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByText('Your payment is awaiting confirmation.', { exact: true })).toBeVisible();
  expect(downloads).toHaveLength(0);
  await page.reload();
  const receiptDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Check payment status', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  expect(commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
  expect((await receiptDownload).suggestedFilename()).toBe('FL-O-JOURNEY-receipt.pdf');
});

test('free guests can personalise before account verification at confirmation', async ({ page }) => {
  const { commands } = await setup(page, { free: true });
  await fillJourney(page);
  await page.getByRole('button', { name: 'Create my free gift', exact: true }).click();
  await expect(page.getByText(/Sign in to confirm your free gift/)).toBeVisible();
  expect(commands.some(command => ['checkout.create', 'orders.draft', 'payments.begin'].includes(command.action))).toBe(false);
});

for (const template of Object.keys(templates) as Template[]) test(`${template} renders its actual template fields`, async ({ page }) => {
  await setup(page, { template });
  const definition = templates[template];
  await expect(page.getByRole('region', { name: 'Selected gift' })).toContainText(definition.title);
  await expect(page.getByLabel('Their name', { exact: true })).toHaveCount(definition.recipient ? 1 : 0);
  await expect(page.getByLabel('Your name', { exact: true })).toHaveCount(definition.sender ? 1 : 0);
  await expect(page.locator('input[type=file][accept="image/jpeg,image/png,image/webp"]')).toHaveCount(definition.photos);
  await expect(page.locator('input[type=file][accept*="audio/mpeg"]')).toHaveCount(definition.songs);
  if (definition.letter) await expect(page.getByLabel(definition.letter, { exact: true })).toBeVisible();
  else await expect(page.getByLabel('Your message', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Promise 1', { exact: true })).toHaveCount(template === 'promises-i-made' ? 1 : 0);
  await expect(page.getByLabel('First meeting', { exact: true })).toHaveCount(template === 'valentine-edition' ? 1 : 0);
  await expect(page.getByLabel(/^Gift PIN/)).toBeVisible();
  if (template === 'melody-secret') {
    await expect(page.getByLabel(/^Instagram reply username/)).toBeVisible();
    const proposal = page.getByLabel('Proposal message', { exact: true });
    await expect(proposal).toHaveAttribute('maxlength', '2900');
    await expect(page.getByText('0 / 2,900', { exact: true })).toBeVisible();
    const atLimit = 'a'.repeat(2900);
    await proposal.fill(atLimit);
    await proposal.press('x');
    await expect(proposal).toHaveValue(atLimit);
    await expect(page.getByText('2,900 / 2,900', { exact: true })).toBeVisible();
  }
  if (template === 'hold-me-close' || template === 'valentine-edition') await expect(page.getByLabel(/^One last little message/)).toBeVisible();
  await expect(page.getByText('Review controls', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('real photos are staged, reordered and restored with their bytes while the optional PIN clears', async ({ page }) => {
  await setup(page, { template: 'hold-me-close' });
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Your name', { exact: true }).fill('Sam');
  await page.getByLabel('Your letter', { exact: true }).fill('These are the small moments I love.');
  await page.getByLabel('Choose photo 1', { exact: true }).setInputFiles({ name: 'first-memory.png', mimeType: 'image/png', buffer: tinyPng(255,0,0) });
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  await expect(page.getByLabel('Choose photo 2', { exact: true })).toBeEnabled();
  await page.getByLabel('Choose photo 2', { exact: true }).setInputFiles({ name: 'second-memory.png', mimeType: 'image/png', buffer: tinyPng(0,0,255) });
  await expect(page.locator('.photo-frame img')).toHaveCount(2);
  await page.getByRole('button', { name: 'Move photo 2 earlier', exact: true }).click();
  await expect.poll(async () => (await savedDraft(page, 'hold-me-close'))?.photos.slice(0,2)).toEqual(['second-memory.webp','first-memory.webp']);
  await page.getByLabel(/^Gift PIN/).fill('0123');
  await expect(page.getByRole('status').filter({ hasText: 'Draft saved on this device' })).toBeVisible();
  expect((await savedDraft(page, 'hold-me-close'))?.pin).toBe('');
  await expect(page.getByLabel(/^Gift PIN/)).toHaveValue('0123');
  await page.getByRole('button', { name: 'Save & exit', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good things/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Continue my gift', exact: true }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.locator('.photo-frame img')).toHaveCount(2);
  expect((await savedDraft(page, 'hold-me-close'))?.photos.slice(0,2)).toEqual(['second-memory.webp','first-memory.webp']);
  expect((await savedDraft(page, 'hold-me-close'))?.fileSizes.every(size => size > 0)).toBe(true);
  await expect(page.getByLabel(/^Gift PIN/)).toHaveValue('');
  await page.screenshot({ path: `/tmp/personalisation-photos-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
});

test('gallery photos stay readable when the picker source metadata changes before preview', async ({ page }) => {
  const directory = await mkdtemp(join(tmpdir(), 'fl-gallery-photo-'));
  const path = join(directory, 'gallery-memory.png');
  const bytes = tinyPng();
  await writeFile(path, bytes);
  try {
    await setup(page, { template: 'warm-of-kiss' });
    // Android gallery providers can change last_modified between selection and
    // blob loading (Chromium 40123366). Change a real file's metadata at that
    // boundary so the browser itself rejects any remaining file-backed blob.
    await page.route('**/__gallery_source_changed', async route => {
      await utimes(path, new Date('2020-01-01'), new Date('2020-01-01'));
      await route.fulfill({ body: 'changed' });
    });
    await page.evaluate(() => {
      const createObjectURL = URL.createObjectURL;
      let changed = false;
      URL.createObjectURL = function (object) {
        if (!changed && object instanceof File && object.name === 'gallery-memory.webp') {
          changed = true;
          const request = new XMLHttpRequest();
          request.open('GET', '/__gallery_source_changed', false);
          request.send();
        }
        return createObjectURL.call(URL, object);
      };
    });
    await page.getByLabel('Choose photo 1', { exact: true }).setInputFiles(path);
    await expect(page.locator('.photo-frame img')).toHaveCount(1);
    await expect.poll(() => page.locator('.photo-frame img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    await page.reload();
    await expect(page.locator('.photo-frame img')).toHaveCount(1);
    await expect.poll(() => page.locator('.photo-frame img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect((await savedDraft(page, 'warm-of-kiss'))?.photos[0]).toBe('gallery-memory.webp');
    await page.screenshot({ path: `/tmp/fl-gallery-fixed-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('invalid or oversized photos preserve the selected memory and allow the same file to be retried', async ({ page }) => {
  await setup(page, { template: 'warm-of-kiss' });
  const picker = page.getByLabel('Choose photo 1', { exact: true });
  const photo = { name: 'memory.png', mimeType: 'image/png', buffer: tinyPng() };
  await picker.setInputFiles(photo);
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  const currentPhoto = await savedDraft(page, 'warm-of-kiss');
  for (const [buffer, error] of [
    [Buffer.from('not a photo'), 'This photo could not be opened. Please choose another.'],
    [Buffer.alloc(10 * 1024 * 1024 + 1), 'Choose a photo smaller than 10 MB.'],
  ] as const) {
    await expect(picker).toBeEnabled();
    await picker.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer });
    await expect(page.getByRole('alert')).toContainText(error);
    expect(await savedDraft(page, 'warm-of-kiss')).toEqual(currentPhoto);
  }
  await expect(picker).toBeEnabled();
  await picker.setInputFiles(photo);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => page.locator('.photo-frame img').evaluateAll(images => images.length === 1 && (images[0] as HTMLImageElement).naturalWidth > 0)).toBe(true);
});

test('photos still become WebP when the canvas can only export PNG', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', { value: undefined });
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback) { toBlob.call(this, callback, 'image/png'); };
  });
  await setup(page, { template: 'warm-of-kiss' });
  const fallback = page.waitForResponse(response => /webp_enc(?:_simd)?(?:-[\w-]+)?\.wasm$/.test(new URL(response.url()).pathname) && response.ok());
  await page.getByLabel('Choose photo 1', { exact: true }).setInputFiles({ name: 'memory.png', mimeType: 'image/png', buffer: tinyPng() });
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  await fallback;
  expect((await savedDraft(page, 'warm-of-kiss'))?.photos[0]).toBe('memory.webp');
});

test('a prepared song and an unchanged song resume in order and upload once each', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page);
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A song for every ordinary Tuesday together.');
  await page.getByLabel(/^Instagram reply username/).fill('fixture.reply');
  const largeSong = await musicWithLargeTag();
  const smallSong = Buffer.from('staged audio two');
  await page.getByLabel('Choose song 1', { exact: true }).setInputFiles({ name: 'first-song.mp3', mimeType: 'audio/mpeg', buffer: largeSong });
  await expect(page.getByText('first-song.mp3', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Choose song 2', { exact: true })).toBeEnabled();
  await page.getByLabel('Choose song 2', { exact: true }).setInputFiles({ name: 'second-song.m4a', mimeType: 'audio/x-m4a', buffer: smallSong });
  await expect(page.getByText('second-song.m4a', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Move song 2 earlier', exact: true }).click();
  await expect.poll(async () => (await savedDraft(page, 'melody-secret'))?.songs).toEqual(['second-song.m4a','first-song.mp3']);
  await page.reload();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.getByLabel('Proposal message', { exact: true })).toHaveValue('A song for every ordinary Tuesday together.');
  await expect(page.getByLabel(/^Instagram reply username/)).toHaveValue('fixture.reply');
  await expect(page.locator('.music-row strong')).toHaveText(['second-song.m4a','first-song.mp3']);
  await expect(page.locator('audio')).toHaveCount(2);
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  expect(commands.find(command => command.action === 'personalizations.update')?.payload.data)
    .toMatchObject({ recipient: 'Alex', message: 'A song for every ordinary Tuesday together.', instagram: 'fixture.reply' });
  const prepared = commands.filter(command => command.action === 'uploads.prepare');
  expect(prepared.map(command => command.payload.filename)).toEqual(['second-song.m4a', 'first-song.mp3']);
  expect(commands.filter(command => command.action === 'uploads.complete')).toHaveLength(2);
  expect(uploadedFiles).toHaveLength(2);
  expect(uploadedFiles[0]).toEqual({ type: 'audio/mp4', bytes: smallSong });
  expect(uploadedFiles[1].type).toBe('audio/mpeg');
  expect(uploadedFiles[1].bytes.length).toBeLessThanOrEqual(largeSong.length * 0.8);
  expect(prepared.map(command => [command.payload.content_type, command.payload.size_bytes]))
    .toEqual(uploadedFiles.map(file => [file.type, file.bytes.length]));
});

test('a signed-in free claim uploads five WebP photos and prepares the gift without creating a payment', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page, { template: 'warm-of-kiss', free: true, signedIn: true });
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  for (let index = 1; index <= 5; index++) {
    await expect(page.getByLabel(`Choose photo ${index}`, { exact: true })).toBeEnabled();
    const buffer = index === 1 ? tinyPng(0, 40, 100, 2200, 1200) : tinyPng(index * 40, 0, 255);
    await page.getByLabel(`Choose photo ${index}`, { exact: true }).setInputFiles({ name: `memory-${index}.png`, mimeType: 'image/png', buffer });
    await expect(page.locator('.photo-frame img')).toHaveCount(index);
  }
  await expect.poll(() => page.locator('.photo-frame img').first().evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);
  const expectedPhotoOrder = ['memory-1.webp', 'memory-2.webp', 'memory-3.webp', 'memory-5.webp', 'memory-4.webp'];
  await page.getByRole('button', { name: 'Move photo 5 earlier', exact: true }).click();
  await page.getByLabel(/^Gift PIN/).fill('0421');
  await page.getByRole('button', { name: 'Save & exit', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue my gift', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Continue my gift', exact: true }).click();
  await expect(page.locator('.photo-frame img')).toHaveCount(5);
  expect((await savedDraft(page, 'warm-of-kiss'))?.photos).toEqual(expectedPhotoOrder);
  await expect(page.getByLabel(/^Gift PIN/)).toHaveValue('');
  await page.getByLabel(/^Gift PIN/).fill('0421');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to confirmation', exact: true }).click();
  await page.getByRole('button', { name: 'Create my free gift', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  expect(commands.filter(command => command.action === 'orders.draft')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'uploads.complete')).toHaveLength(5);
  const prepared = commands.filter(command => command.action === 'uploads.prepare');
  expect(prepared.map(command => command.payload.filename)).toEqual(expectedPhotoOrder);
  expect(uploadedFiles).toHaveLength(5);
  for (const [index, file] of uploadedFiles.entries()) {
    expect(file.type).toBe('image/webp');
    expect(file.bytes.length).toBe(prepared[index].payload.size_bytes);
    expect(file.bytes.toString('ascii', 8, 12)).toBe('WEBP');
  }
  expect(commands.filter(command => command.action === 'personalizations.lock')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'gifts.prepare')).toHaveLength(1);
  expect(commands.some(command => command.action.startsWith('payments.'))).toBe(false);
  const photoIds = commands.filter(command => command.action === 'uploads.complete').map(command => command.payload.upload_id);
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload).toMatchObject({
    data: { photos: photoIds }, pin: '0421',
  });
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload.data).not.toHaveProperty('pin');
  await expect(page.getByText('Keep private order access', { exact: true })).toHaveCount(0);
  await expect(page.getByText('View & download receipt', { exact: true })).toHaveCount(0);
  expect(downloads).toHaveLength(0);
});

test('the product personalisation button opens the production journey route', async ({ page }) => {
  await setup(page);
  await page.goto('/gifts/melody-secret');
  await page.getByRole('link', { name: 'Personalize this gift', exact: true }).click();
  await expect(page).toHaveURL(/\/personalise\/melody-secret$/);
  await expect(page.getByRole('heading', { name: 'Make it personal.', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('reduced motion keeps checkpoints functional with motion disabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page);
  await fillJourney(page);
  await expect(page.getByRole('heading', { name: 'One last little look.', exact: true })).toBeVisible();
  expect(await page.locator('.journey-main').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
  expect(await page.locator('.action-footer .primary-button').evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
  await expect(page.getByText('9 months of hosting', { exact: true })).toBeVisible();
});

test('a lost confirmation response recovers the captured order on reload without charging again', async ({ page }) => {
  const { commands } = await setup(page, { verifyResponseLost: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByText('Payment response interrupted. Check its status before retrying.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Your gift is on its way|A little love, on its way/ })).toBeVisible();
  expect(commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
});

test('a failed draft read preserves existing saved words and photo bytes', async ({ page }) => {
  await setup(page, { template: 'hold-me-close' });
  await page.getByLabel('Their name', { exact: true }).fill('An existing private draft');
  await page.getByLabel('Choose photo 1', { exact: true }).setInputFiles({ name: 'kept-memory.png', mimeType: 'image/png', buffer: tinyPng() });
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  await expect(page.getByRole('status').filter({ hasText: 'Draft saved on this device' })).toBeVisible();
  const before = await savedDraft(page, 'hold-me-close');
  await page.clock.install();
  await page.addInitScript(() => {
    const original = indexedDB.open.bind(indexedDB);
    (window as unknown as {flDraftReadFailure: boolean}).flDraftReadFailure = true;
    Object.defineProperty(indexedDB,'open',{configurable:true,value:(name:string,version?:number)=>{
      if (name === 'foreverlink-personalisation-v1' && (window as unknown as {flDraftReadFailure: boolean}).flDraftReadFailure) {
        const request: { onerror: null | ((event: Event) => void) } = { onerror: null };
        queueMicrotask(() => request.onerror?.(new Event('error')));
        return request as unknown as IDBOpenDBRequest;
      }
      return original(name,version);
    }});
  });
  await page.reload();
  await expect(page.getByRole('heading',{name:'Your saved draft could not be opened.',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Try opening my draft again',exact:true})).toBeVisible();
  await page.evaluate(() => { (window as unknown as {flDraftReadFailure: boolean}).flDraftReadFailure = false; });
  // Advance beyond autosave's debounce to prove a read error cannot write a blank replacement.
  await page.clock.fastForward(1000);
  expect(await savedDraft(page, 'hold-me-close')).toEqual(before);
});

test('a dismissed checkout can check the existing payment then retry instead of looping on status', async ({ page }) => {
  const { commands } = await setup(page, { dismissFirst: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByText('Checkout closed. Refresh payment status before trying again.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Check payment status', exact: true }).click();
  await expect(page.getByRole('button', { name: /Pay ₹69 securely/ })).toBeEnabled();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: /Your gift is on its way/ })).toBeVisible();
  expect(commands.filter(command => command.action === 'payments.begin')).toHaveLength(2);
  expect(commands.filter(command => command.action === 'payments.status')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
});
