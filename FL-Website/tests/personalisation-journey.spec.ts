import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdtemp, readFile, writeFile, utimes, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { musicTone, musicWithLargeTag, startsWithMp3Frame } from './helpers/music-fixtures';
import type { JourneySession } from '../app/components/personalisation/draft-store';
import type { CouponCheckoutStatus, CouponQuote, OrderSummary } from '../app/lib/backend';
import { tinyPng } from './helpers/photo-fixtures';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const now = '2026-11-14T10:00:00Z';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const templates = {
  'melody-secret': { id: 'xxx2', title: 'Melody Secret', photos: 0, songs: 2, recipient: true, sender: false, letter: 'Proposal message' },
  'hold-me-close': { id: 'xxx3', title: 'Hold Me Close', photos: 3, songs: 0, recipient: true, sender: true, letter: 'Letter inside the envelope' },
  'promises-i-made': { id: 'xxx5', title: 'Promises I Made', photos: 5, songs: 0, recipient: true, sender: false, letter: null },
  'warm-of-kiss': { id: 'xxx4', title: 'Warm of Kiss', photos: 5, songs: 0, recipient: false, sender: false, letter: null },
  'valentine-edition': { id: 'xxx1', title: 'Valentine Edition', photos: 5, songs: 0, recipient: true, sender: true, letter: 'Letter inside the envelope' },
} as const;
const storyTitles = {
  'all-our-sundays': 'All Our Sundays',
  'for-those-days': 'For Those Days',
  'the-rose-i-kept': 'The Rose I Kept',
  'im-sorry-for-her': 'I’m Sorry — For Her',
  'im-sorry-for-him': 'I’m Sorry — For Him',
  'birthday-airmail': 'Birthday Airmail',
  'birthday-picnic': 'Birthday Picnic',
  'a-year-together': 'A Year Together',
  'girlfriend-board-exam': 'Girlfriend Board Exam',
  'boyfriend-board-exam': 'Boyfriend Board Exam',
  'birthday-book': 'Birthday Book',
  'make-some-wishes': 'Make Some Wishes',
  'missing-you-oclock': 'Missing You O’Clock',
} as const;
type Template = keyof typeof storyTitles | keyof typeof templates | 'constellation-love' | 'our-evening' | 'miles-apart';

function isStoryTitle(template: Template): template is keyof typeof storyTitles {
  return Object.hasOwn(storyTitles, template);
}

async function savedDraft(page: Page, slug: string) {
  return page.evaluate(async slug => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('foreverlink-personalisation-v1', 1); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try {
      const record = await new Promise<any>((resolve, reject) => { const request = database.transaction('drafts','readonly').objectStore('drafts').get(slug); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      return record ? { requestKey: record.requestKey, orderId: record.order?.id ?? null, pin: record.draft.pin, photos: record.draft.photos.map((id: string) => record.files[id]?.name || id), songs: record.draft.musicIds.map((id: string) => record.files[id]?.name || id), useExistingSongs: record.draft.useExistingSongs, fileSizes: Object.values(record.files).map(file => (file as File).size) } : null;
    } finally { database.close(); }
  },slug);
}
const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({page}) => { const errors: string[] = []; runtimeErrors.set(page,errors); page.on('pageerror', error => errors.push(error.message)); });
test.afterEach(async ({page}) => { expect(runtimeErrors.get(page)).toEqual([]); });

async function setup(page: Page, { free = false, signedIn = false, pending = false, template = 'melody-secret', verifyResponseLost = false, dismissFirst = false, whatsappAvailable = true, allowEmailCode = false, allowGoogleSignIn = false, paymentMode = 'live', couponsEnabled = false, couponQuote, couponStartError, signedInCouponError, price = 6900 }: { free?: boolean; signedIn?: boolean; pending?: boolean; template?: Template; verifyResponseLost?: boolean; dismissFirst?: boolean; whatsappAvailable?: boolean; allowEmailCode?: boolean; allowGoogleSignIn?: boolean; paymentMode?: 'live' | 'test'; couponsEnabled?: boolean; couponQuote?: CouponQuote; couponStartError?: string; signedInCouponError?: string; price?: number } = {}) {
  await page.context().route('https://**', route => route.abort('blockedbyclient'));
  await setupBackendBoundary(page, { signedIn, allowEmailCode, allowGoogleSignIn });
  const commands: { action: string; payload: Record<string, any>; guest?: string; authorization?: string }[] = [];
  const constellation = template === 'constellation-love';
  const story = isStoryTitle(template);
  const meta = story ? { id: 'gift_' + template, title: storyTitles[template] }
    : template === 'miles-apart' ? { id: 'gift_miles_apart', title: 'Miles Apart' }
    : template === 'our-evening' ? { id: 'gift_our_evening', title: 'Our evening' } : constellation ? { id: 'gift_constellation_love', title: 'Constellation Love' } : templates[template];
  const product = { id: meta.id, slug: template, title: meta.title, kind: free ? 'free' : 'paid', price_minor: free ? 0 : price, currency: 'INR', published: true, template_key: constellation ? 'night-sky-love' : template, template_version: 2, hosting_months: 9, image_url: '/assets/store/gift-2-ivory-v2.webp' };
  const otherTemplate = template === 'melody-secret' ? 'hold-me-close' : 'melody-secret';
  const otherProduct = { ...product, id: templates[otherTemplate].id, slug: otherTemplate, title: templates[otherTemplate].title, template_key: otherTemplate };
  const order: OrderSummary = { id: orderId, reference: 'FL-O-JOURNEY', product_id: product.id, product_title: product.title, kind: product.kind, source: 'standard', template_key: product.template_key, template_version: 2, role: signedIn ? 'purchaser_owner' : 'guest', status: 'ACCEPTED', fulfilment_status: 'draft', payment_mode: paymentMode, amount_minor: product.price_minor, currency: 'INR', created_at: now, paid_at: null, ready_at: null, delivered_at: null, expires_at: null, released_at: null, personalization_locked_at: null, delivery: {} };
  let data = {}, payment: any = null;
  let couponStatus: CouponCheckoutStatus = { state: 'none' };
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
    const command = route.request().postDataJSON();
    const headers = route.request().headers();
    commands.push({ ...command, guest: headers['x-fl-guest-token'], authorization: headers.authorization });
    const json = (value: unknown) => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ data: value }) });
    const record = () => ({ personalization: { data, schema_version: 2, locked_at: order.personalization_locked_at, submitted_at: order.personalization_locked_at }, uploads, template_key: product.template_key, template_version: 2 });
    if (command.action === 'catalog.list') return json({ products: [product, otherProduct], capabilities: { payments_enabled: true, payments_mode: paymentMode, guest_checkout_enabled: true, free_claims_enabled: true, artifacts_enabled: true, coupons_enabled: couponsEnabled, delivery_channels: { email: true, whatsapp: whatsappAvailable } } });
    if (command.action === 'reviews.list') return json({ reviews: [], total: 0, average: null });
    if (command.action === 'uploads.prepare') { const upload = { id: `1a2463c7-2134-4bfa-b479-${String(uploads.length + 1).padStart(12,'0')}`, filename: command.payload.filename, content_type: command.payload.content_type, size_bytes: command.payload.size_bytes, status: 'reserved' }; uploads.push(upload); return json({ upload: { ...upload, signed_url: `https://upload.journey.test/${upload.id}` } }); }
    if (command.action === 'uploads.complete') { const upload = uploads.find(item => item.id === command.payload.upload_id); if (upload) upload.status = 'ready'; return json({ready:true}); }
    if (command.action === 'uploads.read') return json({signed_url:`https://upload.journey.test/${command.payload.upload_id}`});
    if (['checkout.create', 'orders.draft'].includes(command.action)) {
      order.role = command.action === 'orders.draft' ? 'purchaser_owner' : 'guest';
      order.delivery = command.payload.delivery;
      return json({ order, ...record() });
    }
    if (command.action === 'checkout.resume') return json({ order, ...record(), payment });
    if (command.action === 'coupons.status') return json(couponStatus);
    if (['coupons.preview', 'coupons.quote', 'coupons.start'].includes(command.action)) {
      const quoting = command.action !== 'coupons.start';
      const couponError = !quoting ? couponStartError : command.action === 'coupons.quote' && signedInCouponError
        || (command.payload.code.toUpperCase() === 'DEPLETED' ? 'This coupon has no uses available right now.'
          : command.payload.code.toUpperCase() !== couponQuote?.code && 'This coupon is invalid, expired, or unavailable for this gift.');
      if (couponError || !couponQuote) return route.fulfill({ status: 409, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: { message: couponError || 'This coupon is unavailable.' } }) });
      if (quoting) return json({ coupon: couponQuote });
      payment = null;
      order.coupon = couponQuote;
      if (couponQuote.amount_minor === 0) {
        order.coupon_confirmed_at = now;
        order.coupon_state = 'confirmed';
        return json(couponStatus = { state: 'confirmed', coupon: couponQuote });
      }
      order.coupon_state = 'open';
      return json(couponStatus = { state: 'open', coupon: couponQuote, expires_at: '2099-01-01T00:00:00.000Z', checkout_url: 'https://rzp.io/r/fixture-gift' });
    }
    if (command.action === 'personalizations.update') { data = command.payload.data; return json({ saved: true }); }
    if (command.action === 'personalizations.lock') { order.personalization_locked_at = now; order.fulfilment_status = 'submitted'; return json({ locked: true }); }
    if (command.action === 'checkout.delivery') { order.delivery = command.payload.delivery; return json({ saved: true, order }); }
    if (command.action === 'personalizations.get') return json(record());
    if (command.action === 'payments.begin') { payment = { id: '9a2463c7-2134-4bfa-b479-d9fc3487bb49', order_id: orderId, amount_minor: 6900, currency: 'INR', status: 'created', purpose: 'purchase', provider_order_id: 'order_journey', provider_mode: paymentMode, setup_state: 'ready' }; return json({ payment, mode: paymentMode, key_id: `rzp_${paymentMode}_fixture` }); }
    if (command.action === 'payments.verify') { payment.status = pending ? 'authorized' : 'captured'; if (!pending && paymentMode === 'live') order.paid_at = now; if (verifyResponseLost) return route.fulfill({ status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({error:{message:'Payment response interrupted. Check its status before retrying.'}}) }); return json({ payment, mode: paymentMode, pending }); }
    if (command.action === 'payments.status') { if (payment?.status === 'authorized') { payment.status = 'captured'; if (paymentMode === 'live') order.paid_at = now; } return json({ payment, mode: paymentMode }); }
    if (command.action === 'gifts.prepare') {
      order.ready_at = order.released_at = now;
      order.artifact_available = true;
      if (order.delivery?.email) order.delivery_status = [{ channel: 'email', status: 'failed', failed_at: now }];
      if (order.delivery?.whatsapp) (order.delivery_status ??= []).push({ channel: 'whatsapp', status: 'manually_sent', delivery_mode: 'manual_whatsapp', manual_sent_at: now });
      return json({ prepared: true, released: true });
    }
    if (command.action === 'checkout.claim' && headers.authorization?.endsWith('.external-provider-fixture') && headers['x-fl-guest-token'] === commands.find(item => item.action === 'checkout.create')?.guest) {
      order.role = 'purchaser_owner';
      return json({ order, claimed: true });
    }
    if (command.action === 'orders.get' && headers.authorization?.endsWith('.external-provider-fixture') && !headers['x-fl-guest-token'] && command.payload.order_id === orderId && order.role === 'purchaser_owner') return json({ order, payments: payment ? [payment] : [] });
    return route.fallback();
  });
  await page.goto(`/personalise/${template}`);
  if (story) await expect(page.frameLocator('iframe[title="Personalise ' + meta.title + '"]').locator('main:not([inert])')).toBeVisible();
  else if (template === 'miles-apart') await expect(page.frameLocator('iframe[title="Personalise Miles Apart"]').locator('main:not([inert])')).toBeVisible();
  else if (template === 'our-evening') await expect(page.frameLocator('iframe[title="Personalise Our evening"]').locator('[name=to]')).toBeVisible();
  else await expect(page.getByRole('heading', { name: template === 'hold-me-close' ? 'Personalise Hold Me Close' : 'Make it personal.', exact: true })).toBeVisible();
  return { commands, order, product, uploadedFiles, setCouponStatus: (status: CouponCheckoutStatus) => { couponStatus = status; } };
}

async function openDeliveryStep(page: Page) {
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A song for every ordinary Tuesday together.');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Where should we send your gift link?', exact: true })).toBeVisible();
}

async function fillJourney(page: Page, bothChannels = false) {
  await openDeliveryStep(page);
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  if (bothChannels) {
    await page.getByRole('checkbox', { name: /^WhatsApp/ }).check();
    await page.getByLabel('Your WhatsApp number').fill('+91 98765 43210');
  }
  await page.getByRole('button', { name: /Continue to (payment|confirmation)/ }).click();
}

const paymentConfirmed = (page: Page) => page.getByRole('heading', { name: /^(A little joy is on its way|Your gift is ready to share)\.$/ });
const orderDetails = (page: Page) => page.getByRole('button', { name: /^Order details/ });
const deliveryHeading = (page: Page) => page.locator('.gift-progress').getByRole('heading');
const giftProgress = (page: Page) => page.getByRole('list', { name: 'Gift progress' });

async function expectSingleDelivery(page: Page, channel: 'Email' | 'WhatsApp') {
  const timeline = giftProgress(page);
  await expect(timeline.getByRole('listitem')).toHaveCount(3);
  await expect(timeline.getByText(`${channel} delivery`, { exact: true })).toBeVisible();
  await expect(page.locator('.checkout-complete')).not.toContainText(channel === 'Email' ? /WhatsApp/i : /\bemail\b/i);
  await expect(timeline).not.toContainText('Not selected');
}

async function expectPrivateDelivery(page: Page) {
  await expect(page.getByRole('button', { name: /Get your gift link|Show private access link/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Open your gift|Get your gift link/ })).toHaveCount(0);
  await expect(page.locator('a[href*="delivery-fixture.test"], a[href*="#manage="], img[src*="delivery-fixture.test"]')).toHaveCount(0);
}

const fullCoupon: CouponQuote = { code: 'GIFT100', discount_bps: 10000, original_amount_minor: 6900, discount_minor: 6900, amount_minor: 0, currency: 'INR' };

test('payment keeps its total and single action together with the optional coupon field visible', async ({ page }, testInfo) => {
  await setup(page, { signedIn: true, couponsEnabled: true });
  await fillJourney(page, true);
  const field = page.getByRole('textbox', { name: 'Coupon code (optional)', exact: true });
  await expect(field).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled();
  const summary = page.getByRole('region', { name: 'Order summary', exact: true });
  await expect(summary).toContainText('Melody Secret');
  await expect(summary).toContainText('9 months of hosting included');
  await expect(summary).toContainText('₹69');
  await expect(page.getByRole('heading', { name: /Your personalisation|Your delivery details/ })).toHaveCount(0);
  await expect(page.locator('.stage-payment .product-column')).toHaveCount(0);
  const pay = page.getByRole('button', { name: 'Pay ₹69 securely', exact: true });
  await expect(pay).toHaveCount(1);
  await expect(pay).toBeEnabled();
  await expect(page.getByText('Personalisation is final once you continue to payment.', { exact: true })).toBeVisible();
  await expect(page.getByText('Secure payment via Razorpay', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('payment-default.png'), animations: 'disabled' });
  const placement = await pay.evaluate(button => {
    const action = button.closest('.payment-actions')!;
    const bounds = button.getBoundingClientRect();
    const card = button.closest('.payment-card')!.getBoundingClientRect();
    return { position: getComputedStyle(action).position, actionTop: action.getBoundingClientRect().top, buttonTop: bounds.top, buttonBottom: bounds.bottom,
      cardBottom: card.bottom, viewportHeight: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  expect(placement.overflow).toBeLessThanOrEqual(1);
  if (testInfo.project.name === 'mobile-chromium') {
    expect(placement.position).toBe('fixed');
    expect(placement.buttonBottom).toBeLessThanOrEqual(placement.viewportHeight);
    expect(placement.actionTop).toBeGreaterThan(placement.cardBottom);
  } else {
    expect(placement.position).toBe('static');
    expect(placement.buttonBottom).toBeLessThan(placement.cardBottom);
  }
  if (testInfo.project.name === 'mobile-chromium') {
    await page.setViewportSize({ width: 320, height: 568 });
    await summary.locator('.payment-total').evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const narrow = await summary.evaluate(card => ({
      totalBottom: card.querySelector('.payment-total')!.getBoundingClientRect().bottom,
      dockTop: card.querySelector('.payment-actions')!.getBoundingClientRect().top,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(narrow.overflow).toBeLessThanOrEqual(1);
    expect(narrow.totalBottom).toBeLessThan(narrow.dockTop);
    await page.getByLabel('Coupon code').focus();
    await page.getByLabel('Coupon code').evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const inputBottom = await page.getByLabel('Coupon code').evaluate(element => element.getBoundingClientRect().bottom);
    const dockTop = await page.locator('.payment-actions').evaluate(element => element.getBoundingClientRect().top);
    expect(inputBottom).toBeLessThan(dockTop);
    await page.setViewportSize({ width: 667, height: 375 });
    expect(await page.locator('.payment-actions').evaluate(element => getComputedStyle(element).position)).toBe('static');
    await pay.scrollIntoViewIfNeeded();
    await expect(pay).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 664 });
  }
  await page.getByRole('button', { name: 'Back to delivery', exact: true }).click();
  await expect(page.getByLabel('Your delivery email', { exact: true })).toHaveValue('buyer@example.com');
  await expect(page.getByLabel('Your WhatsApp number')).toHaveValue('+91 98765 43210');
});

test('a signed-in purchaser confirms a paid gift for ₹0 with its usual delivery and no receipt', async ({ page }) => {
  const { commands, order } = await setup(page, { signedIn: true, couponsEnabled: true, couponQuote: fullCoupon });
  await fillJourney(page, true);
  await page.getByLabel('Coupon code').fill('gift100');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('₹69 off with this code')).toBeVisible();
  await expect(page.getByText('Final Price', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Create my gift' }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.locator('.confirmation-status')).toHaveText('Gift confirmed');
  await expect(giftProgress(page)).toContainText('Gift preparation');
  await expect(giftProgress(page)).toContainText('buyer@example.com');
  await expect(page.getByRole('button', { name: 'Download receipt' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  await expect(page.locator('h1')).not.toContainText('₹');
  await expect(page.getByText('FL-O-JOURNEY')).toHaveCount(0);
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveTitle('Your gift order — Forever Link');
  await expect(page.getByRole('button', { name: 'Manage my gift' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save & manage my gift' })).toHaveCount(0);
  order.ready_at = order.released_at = now;
  order.delivery_status = [
    { channel: 'email', status: 'delivered', delivered_at: now, destination_masked: 'b***@example.com' },
    { channel: 'whatsapp', status: 'manually_sent', manual_sent_at: '2026-11-14T10:02:00Z', destination_masked: '***3210' },
  ];
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(page.getByRole('heading', { name: 'Your gift is ready to share.' })).toBeVisible();
  await expect(giftProgress(page)).toContainText('b***@example.com');
  await expect(giftProgress(page)).not.toContainText('buyer@example.com');
  await expect(giftProgress(page)).toContainText('***3210');
  await expect(giftProgress(page).locator('time')).toHaveCount(4);
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'false');
  await orderDetails(page).press('Enter');
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(page).toHaveURL(/#success$/);
  await expect(giftProgress(page)).toHaveCount(1);
  await expect(page.getByRole('button', { name: /View your order|Back to confirmation/ })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Checkout steps' })).toHaveCount(0);
  const details = page.locator('#order-panel');
  await expect(details).toContainText('FL-O-JOURNEY');
  await expect(details).toContainText('Discount (GIFT100)−₹69');
  await expect(details).toContainText('Order total₹0');
  await expect(orderDetails(page)).toBeFocused();
  await expectPrivateDelivery(page);
  await page.screenshot({ path: `/tmp/confirmation-coupon-${test.info().project.name}.png`, scale: 'css', fullPage: true, animations: 'disabled' });
  expect(commands.find(({ action }) => action === 'coupons.quote')?.payload).toEqual({ code: 'gift100', product_id: 'xxx2' });
  expect(commands.find(({ action }) => action === 'coupons.start')?.payload).toEqual({ code: 'GIFT100', order_id: orderId, original_amount_minor: 6900, amount_minor: 0 });
  expect(commands.some(({ action }) => action === 'payments.begin' || action === 'gifts.prepare')).toBe(false);

  // Tracking the first order must not overwrite a new purchase in another tab.
  const second = await page.context().newPage();
  await setup(second, { signedIn: true });
  await second.getByLabel('Their name', { exact: true }).fill('Sam');
  await second.getByRole('button', { name: 'Save & exit' }).click();
  await expect(second).toHaveURL(/#drafts$/);
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveURL(/#success$/);
  await page.reload();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.locator('.confirmation-status')).toHaveText('Gift confirmed');
  await second.reload();
  await second.getByRole('button', { name: 'Continue my gift' }).click();
  await expect(second.getByLabel('Their name', { exact: true })).toHaveValue('Sam');
});

test('buying the same gift from the store after a ₹0 confirmation starts a fresh draft', async ({ page }) => {
  const { commands } = await setup(page, { signedIn: true, couponsEnabled: true, couponQuote: fullCoupon });
  await fillJourney(page);
  await page.getByLabel('Coupon code').fill('GIFT100');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Create my gift' }).click();
  await expect(page).toHaveURL(/#success$/);
  await page.reload();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.locator('.confirmation-status')).toHaveText('Gift confirmed');
  await expectSingleDelivery(page, 'Email');
  await page.getByRole('link', { name: 'Explore more gifts' }).click();
  await page.getByRole('link', { name: 'View gift details for Melody Secret' }).click();
  await page.getByRole('link', { name: 'Personalise this gift' }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Proposal message', { exact: true })).toHaveValue('');
  await openDeliveryStep(page);
  await expect(page.getByRole('checkbox', { name: /^Email/ })).not.toBeChecked();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('another@example.com');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeEnabled();
  await expect(page.getByLabel('Coupon code')).toHaveValue('');
  const next = await savedDraft(page, 'melody-secret');
  expect(next?.orderId).toBeNull();
  expect(next?.requestKey).not.toBe(commands.find(command => command.action === 'orders.draft')?.payload.request_key);
  expect(commands.filter(command => command.action === 'orders.draft')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'coupons.start')).toHaveLength(1);
  expect(commands.some(command => command.action === 'payments.begin')).toBe(false);
});

test('invalid and changed coupons never turn into a full-price charge', async ({ page }) => {
  const { commands } = await setup(page, { signedIn: true, couponsEnabled: true, couponQuote: fullCoupon, couponStartError: 'The coupon price changed. Apply your coupon again.' });
  await fillJourney(page);
  const field = page.getByLabel('Coupon code');
  await field.fill('INVALID');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('This coupon is invalid, expired, or unavailable for this gift.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeDisabled();
  await field.fill('GIFT100');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Create my gift' }).click();
  await expect(page.getByText('The coupon price changed. Apply your coupon again.')).toBeVisible();
  await page.getByRole('button', { name: 'Check coupon checkout status' }).click();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeEnabled();
  expect(commands.some(({ action }) => action === 'payments.begin')).toBe(false);
});

test('a guest previews coupon savings by keyboard and revalidates after email sign-in before creating the gift', async ({ page }, testInfo) => {
  const quote = { ...fullCoupon, original_amount_minor: 11900, discount_minor: 11900 };
  const { commands } = await setup(page, { couponsEnabled: true, allowEmailCode: true, couponQuote: quote, price: 11900 });
  await fillJourney(page);
  await expect(page).toHaveURL(/\/personalise\/melody-secret#payment$/);
  const checkoutUrl = page.url();
  const pay = page.getByRole('button', { name: 'Pay ₹119 securely' });
  await expect(pay).toBeEnabled();
  await expect(pay).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('coupon-guest-idle.png'), animations: 'disabled', scale: 'css' });
  const field = page.getByRole('textbox', { name: 'Coupon code (optional)' });
  await field.fill('gift100');
  await field.press('Enter');
  await expect(page.getByText('Estimated total', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(field).toHaveValue('');
  await expect(pay).toBeEnabled();
  await field.fill('gift100');
  await field.press('Enter');
  await expect(page.getByText('₹119 off with this code')).toBeVisible();
  await expect(field).toBeFocused();
  const signIn = page.getByRole('button', { name: 'Sign in to redeem', exact: true });
  await expect(signIn).toHaveAccessibleDescription('Sign in to redeem. Your gift draft is saved.');
  await expect(page.getByText('Sign in to redeem. Your gift draft is saved.')).toBeVisible();
  await expect(page.locator('.payment-total s')).toHaveText('Original price ₹119');
  await expect(page.locator('.payment-total dd')).toContainText('₹0');
  await expect(page.getByRole('button', { name: 'Create my gift', exact: true })).toHaveCount(0);
  await expect(signIn).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('coupon-guest-accepted.png'), animations: 'disabled', scale: 'css' });
  if (testInfo.project.name === 'mobile-chromium') {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('.payment-total').evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await expect(signIn).toBeInViewport();
    await expect(page.locator('.payment-total')).toBeInViewport();
  }
  const preview = commands.find(({ action }) => action === 'coupons.preview');
  expect(preview?.payload).toEqual({ code: 'gift100', product_id: 'xxx2' });
  expect(preview?.authorization).toBeUndefined();
  expect(commands.some(({ action }) => /^(checkout\.create|orders\.draft|coupons\.start|payments\.)/.test(action))).toBe(false);
  await signIn.click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to redeem' });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(element => element.matches(':modal'))).toBe(true);
  await expect(dialog.getByRole('heading', { name: 'A little closer. Welcome.' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close sign-in' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Continue with email' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(signIn).toBeFocused();
  await expect(field).toHaveValue('GIFT100');

  await signIn.click();
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('coupon-sign-in-dialog.png'), animations: 'disabled', scale: 'css' });
  await dialog.getByRole('button', { name: 'Continue with email' }).click();
  await dialog.getByLabel('Your email address').fill('buyer@example.com');
  const accountRequest = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/auth/v1/otp'));
  await dialog.getByRole('button', { name: 'Send sign-in code' }).click();
  expect((await accountRequest).postDataJSON()).toMatchObject({ email: 'buyer@example.com', create_user: true });
  await dialog.getByLabel('Your email code').fill('123456');
  await dialog.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(checkoutUrl);
  await expect(field).toHaveValue('GIFT100');
  const create = page.getByRole('button', { name: 'Create my gift', exact: true });
  await expect(create).toBeEnabled();
  const recheck = commands.find(({ action }) => action === 'coupons.quote');
  expect(recheck?.authorization).toBeTruthy();
  expect(recheck?.payload).toEqual({ code: 'GIFT100', product_id: 'xxx2' });
  expect(commands.some(({ action }) => action === 'coupons.start')).toBe(false);
  await create.click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.locator('.confirmation-status')).toHaveText('Gift confirmed');
  await expect(giftProgress(page)).toContainText('buyer@example.com');
  expect(commands.find(({ action }) => action === 'coupons.start')?.payload).toMatchObject({ original_amount_minor: 11900, amount_minor: 0 });
  expect(commands.some(({ action }) => action === 'payments.begin' || action === 'checkout.create')).toBe(false);
});

test('guest coupon errors and a rejected Google return preserve the draft and block an unintended charge', async ({ page }) => {
  const signedInCouponError = 'Your account already has a checkout or redemption for this coupon.';
  const { commands } = await setup(page, { couponsEnabled: true, allowGoogleSignIn: true, couponQuote: fullCoupon, signedInCouponError });
  await fillJourney(page);
  const field = page.getByRole('textbox', { name: 'Coupon code (optional)' });
  const apply = page.getByRole('button', { name: 'Apply', exact: true });
  for (const [code, message] of [['INVALID', 'This coupon is invalid, expired, or unavailable for this gift.'], ['DEPLETED', 'This coupon has no uses available right now.']]) {
    await field.fill(code);
    await apply.click();
    await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeDisabled();
  }
  await field.fill('GIFT100');
  await apply.click();
  await page.getByRole('button', { name: 'Sign in to redeem', exact: true }).click();
  await page.getByRole('dialog', { name: 'Sign in to redeem' }).getByRole('button', { name: 'Continue with Google', exact: true }).click();
  await expect(page).toHaveURL(/\/personalise\/melody-secret#payment$/);
  await expect(field).toHaveValue('GIFT100');
  await expect(page.getByText(signedInCouponError)).toBeVisible();
  await expect(page.getByText('Final Price', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeEnabled();
  await page.getByRole('button', { name: 'Back to delivery', exact: true }).click();
  await expect(page.getByLabel('Your delivery email', { exact: true })).toHaveValue('buyer@example.com');
  expect(commands.some(({ action }) => /^(orders\.draft|checkout\.create|coupons\.start|payments\.begin)$/.test(action))).toBe(false);
});

test('Google sign-in returns to the same saved checkout with a discounted Pay action', async ({ page }) => {
  const quote = { ...fullCoupon, code: 'HALF50', discount_bps: 5000, discount_minor: 3450, amount_minor: 3450 };
  const { commands } = await setup(page, { couponsEnabled: true, allowGoogleSignIn: true, couponQuote: quote });
  await fillJourney(page);
  await expect(page).toHaveURL(/#payment$/);
  await page.goto('/personalise/melody-secret?draft=melody-secret#payment');
  const checkoutUrl = page.url();
  const field = page.getByRole('textbox', { name: 'Coupon code (optional)' });
  await field.fill('HALF50');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in to redeem', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to redeem' });
  await dialog.getByRole('button', { name: 'Continue with Google', exact: true }).click();
  await expect(page).toHaveURL(checkoutUrl);
  await expect(dialog).toHaveCount(0);
  await expect(field).toHaveValue('HALF50');
  await expect(page.getByRole('button', { name: 'Pay ₹34.50 securely', exact: true })).toBeEnabled();
  expect(commands.find(({ action }) => action === 'coupons.quote')?.authorization).toBeTruthy();
  expect(commands.some(({ action }) => /^(orders\.draft|checkout\.create|coupons\.start|payments\.)/.test(action))).toBe(false);
  await page.getByRole('button', { name: 'Back to delivery', exact: true }).click();
  await expect(page.getByLabel('Your delivery email', { exact: true })).toHaveValue('buyer@example.com');
});

test('All Our Sundays restores coupons after closing unpaid checkout and reuses the saved gift', async ({ page, isMobile }, testInfo) => {
  const { commands, order } = await setup(page, {
    template: 'all-our-sundays', signedIn: true, dismissFirst: true, couponsEnabled: true, couponQuote: fullCoupon,
  });
  order.hosting_months = 6;
  const editor = page.frameLocator('iframe[title="Personalise All Our Sundays"]');
  if (isMobile) await editor.locator('#fold').click();
  for (let step = 0; step < 4; step++) {
    if (step === 2) await editor.locator('#photo-file').setInputFiles({
      name: 'sunday.png', mimeType: 'image/png', buffer: tinyPng(20, 75, 130, 48, 48),
    });
    await editor.locator('.page:visible .sample-option input').check();
    await editor.locator('#next').click();
  }
  await editor.locator('#next').click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: /Continue to payment/ }).click();
  await page.getByRole('button', { name: 'Pay ₹69 securely' }).click();
  await expect.poll(() => commands.filter(c => c.action === 'payments.status').length).toBe(1);
  const field = page.getByLabel('Coupon code (optional)');
  await expect(field).toBeEnabled();
  await page.reload();
  await expect(field).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('unpaid-checkout.png'), animations: 'disabled', scale: 'css' });
  await field.fill(fullCoupon.code);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Create my gift' }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.find(c => c.action === 'coupons.quote')?.payload).toEqual({ order_id: orderId, code: fullCoupon.code });
  for (const action of ['orders.draft', 'personalizations.lock', 'uploads.prepare', 'payments.begin', 'coupons.start']) {
    expect(commands.filter(c => c.action === action), action).toHaveLength(1);
  }
});

test('a guest can sign in and switch an unpaid checkout to a coupon without a second order', async ({ page }) => {
  const { commands } = await setup(page, { dismissFirst: true, allowGoogleSignIn: true, couponsEnabled: true, couponQuote: fullCoupon });
  await fillJourney(page);
  await page.getByRole('button', { name: 'Pay ₹69 securely' }).click();
  await expect.poll(() => commands.some(c => c.action === 'payments.status')).toBe(true);
  await page.getByLabel('Coupon code').fill(fullCoupon.code);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in to redeem', exact: true }).click();
  await page.getByRole('button', { name: 'Continue with Google', exact: true }).click();
  await page.getByRole('button', { name: 'Create my gift' }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.filter(c => ['checkout.create', 'orders.draft'].includes(c.action))).toHaveLength(1);
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(1);
  expect(commands.find(c => c.action === 'coupons.start')?.payload.order_id).toBe(orderId);
});

test('resumed payment uses the hosting term saved with the order', async ({ page }) => {
  const { order, product } = await setup(page, { dismissFirst: true });
  order.hosting_months = 1;
  await fillJourney(page);
  await page.getByRole('button', { name: 'Pay ₹69 securely' }).click();
  await expect(page.getByRole('button', { name: 'Check payment status' })).toBeVisible();
  product.hosting_months = 12;
  await page.reload();
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText('1 month of hosting included');
  await expect(page.getByRole('region', { name: 'Order summary' })).not.toContainText('12 months');
});

test('a hosted coupon payment returns to its order and blocks another charge until the server confirms expiry', async ({ page }) => {
  const quote = { ...fullCoupon, code: 'GIFT50', discount_bps: 5000, discount_minor: 3450, amount_minor: 3450 };
  const { commands, setCouponStatus } = await setup(page, { signedIn: true, couponsEnabled: true, couponQuote: quote });
  await page.route('https://rzp.io/r/fixture-gift', route => route.fulfill({ status: 302,
    headers: { location: `http://127.0.0.1:5173/personalise/melody-secret?order=${orderId}#payment` } }));
  await fillJourney(page);
  await page.getByLabel('Coupon code').fill('GIFT50');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Pay ₹34.50 securely' }).click();
  await expect(page).toHaveURL(new RegExp(`order=${orderId}#payment`));
  await expect(page.getByRole('button', { name: 'Resume discounted payment' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toHaveCount(0);
  setCouponStatus({ state: 'pending', coupon: quote });
  await page.getByRole('button', { name: 'Check coupon checkout status' }).click();
  await expect(page.getByText(/discounted checkout is awaiting confirmation/)).toBeVisible();
  setCouponStatus({ state: 'expired', coupon: quote });
  await page.getByRole('button', { name: 'Check coupon checkout status' }).click();
  await expect(page.getByText(/discounted payment link expired/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay ₹69 securely' })).toBeEnabled();
  expect(commands.some(({ action }) => action === 'payments.begin')).toBe(false);
});

test('paid guests complete the three checkpoints using actual catalog totals and server-confirmed payment', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.matches('audio[src="/assets/sounds/payment-confirmed.mp3"]')) {
        this.dataset.playAttempts = String(Number(this.dataset.playAttempts ?? 0) + 1);
      }
      return play.call(this);
    };
  });
  const { commands, order } = await setup(page, { allowEmailCode: true });
  await fillJourney(page, true);
  await expect(page.getByRole('heading', { name: 'Complete your order', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Order summary', exact: true })).toContainText('₹69');
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  const receiptDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(commands.find(command => command.action === 'checkout.create')?.guest).toMatch(/^[a-f0-9]{64}$/);
  // Melody's server schema rejects even an empty photos field.
  expect(commands.find(command => command.action === 'personalizations.update')?.payload.data).toEqual({ recipient: 'Alex', message: 'A song for every ordinary Tuesday together.', instagram: '', music: [] });
  expect(commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
  expect(commands.findIndex(command => command.action === 'personalizations.lock')).toBeLessThan(commands.findIndex(command => command.action === 'payments.begin'));
  const timeline = giftProgress(page);
  await expect(timeline.getByRole('listitem')).toHaveCount(4);
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Gift preparation');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Email delivery' })).toContainText('buyer@example.com');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'WhatsApp delivery' })).toContainText(/98765\s*43210/);
  await expect(page.getByText(/gift link and QR code/)).toBeVisible();
  await expectPrivateDelivery(page);
  const markers = await timeline.locator('.gift-checkpoint-marker').evaluateAll(elements => elements.map(element => {
    const { x, y } = element.getBoundingClientRect();
    return { x, y };
  }));
  const vertical = test.info().project.use.isMobile;
  expect(new Set(markers.map(marker => vertical ? marker.x : marker.y)).size).toBe(1);
  expect(new Set(markers.map(marker => vertical ? marker.y : marker.x)).size).toBe(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  const marker = timeline.locator('[aria-current="step"] .gift-checkpoint-marker');
  const glow = page.locator('.delivery-glow');
  await expect(page.locator('.confirmation-mark')).toHaveCSS('animation-name', 'confirmation-mark');
  await expect(page.locator('.success-sparks > span')).toHaveCount(6);
  expect(await marker.evaluate(element => getComputedStyle(element, '::after').animationName)).toBe('delivery-activity-turn');
  expect(await glow.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('delivery-glow-drift');
  const audio = page.locator('audio[src="/assets/sounds/payment-confirmed.mp3"]');
  await expect(audio).toHaveAttribute('data-play-attempts', '1');
  await page.getByRole('button', { name: 'Play confirmation sound' }).click();
  await expect(audio).toHaveAttribute('data-play-attempts', '2');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0);
  await page.screenshot({ path: `/tmp/personalisation-success-${test.info().project.name}.png`, scale: 'css', fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible();
  expect(await glow.evaluate(element => getComputedStyle(element, '::before').animationPlayState)).toBe('paused');
  expect(await marker.evaluate(element => getComputedStyle(element, '::after').animationPlayState)).toBe('paused');
  const receipt = await receiptDownload;
  expect(receipt.suggestedFilename()).toBe('FL-O-JOURNEY-receipt.pdf');
  expect((await readFile((await receipt.path())!)).subarray(0, 5).toString()).toBe('%PDF-');
  Object.assign(order, {
    ready_at: now, released_at: now, hosting_active: true, artifact_available: true, artifact_url: 'https://delivery-fixture.test/private-gift',
    delivery_status: [
      { channel: 'email', status: 'delivered', delivered_at: now },
      { channel: 'whatsapp', status: 'awaiting_manual_delivery', delivery_mode: 'manual_whatsapp' },
    ],
  });
  await page.reload();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(timeline.locator('[aria-current="step"]')).toContainText('WhatsApp delivery');
  await expect(deliveryHeading(page)).toHaveText('Delivery in progress');
  await expect(page.locator('.gift-progress-heading')).toContainText('Email delivered. WhatsApp delivery is pending.');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Email delivery' })).toContainText('Delivered');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'WhatsApp delivery' }).getByText('Awaiting delivery', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible();
  await expect(audio).not.toHaveAttribute('data-play-attempts', /.+/);
  await expectPrivateDelivery(page);
  // A manual re-download still works after returning to the success page.
  const manualReceipt = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download receipt', exact: true }).click();
  expect((await manualReceipt).suggestedFilename()).toBe('FL-O-JOURNEY-receipt.pdf');
  expect(downloads).toHaveLength(2);
  await expect(page.getByText('FL-O-JOURNEY')).toHaveCount(0);
  await expect(page.locator('.order-details')).toHaveCount(0);
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Email delivery' }).locator('time')).toHaveAttribute('datetime', now);
  await expect(page.getByRole('button', { name: 'Refresh status' })).toBeVisible();
  const saveGift = page.getByRole('button', { name: 'Save & manage my gift' });
  await expect(saveGift).toBeVisible();
  await page.getByRole('button', { name: 'Maybe later' }).click();
  await expect(page.getByRole('heading', { name: 'Keep your gift within reach.' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download receipt' })).toBeVisible();
  await saveGift.click();
  const signIn = page.getByRole('dialog');
  await expect(signIn).toHaveAccessibleName('Save your gift');
  await expect(signIn.getByRole('heading')).toBeFocused();
  await expect(signIn).toHaveJSProperty('open', true);
  expect(await signIn.evaluate(dialog => dialog.matches(':modal'))).toBe(true);
  await expect(page.locator('.gift-progress-timeline')).toHaveCount(1);
  await expect(page.locator('#order-panel')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(signIn.getByRole('button', { name: 'Continue with Google' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(signIn).toHaveCount(0);
  await expect(saveGift).toBeFocused();
  await expect(page).toHaveURL(/#success$/);
  expect(commands.some(command => command.action === 'checkout.claim')).toBe(false);
  await orderDetails(page).click();
  await expect(signIn).toHaveAccessibleName('View order details');
  await signIn.getByRole('button', { name: 'Close sign-in' }).click();
  await expect(orderDetails(page)).toBeFocused();
  await orderDetails(page).click();
  await expect(signIn).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(orderDetails(page)).toBeFocused();
  await orderDetails(page).click();
  await expect(signIn).toBeInViewport({ ratio: 1 });
  if (test.info().project.use.isMobile) {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(signIn).toBeInViewport({ ratio: 1 });
      expect(await signIn.evaluate(dialog => dialog.scrollWidth - dialog.clientWidth)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: `/tmp/confirmation-guest-${width}.png`, scale: 'css', animations: 'disabled' });
    }
  }
  await page.getByRole('button', { name: 'Continue with email' }).click();
  await page.getByLabel('Your email address').fill('buyer@example.com');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await page.getByLabel('Your email code').fill('123456');
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByText('Saved to My orders', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  await expect(saveGift).toHaveCount(0);
  const summary = page.getByRole('region', { name: 'Order summary' });
  await expect(summary).toContainText('FL-O-JOURNEY');
  await expect(timeline).toHaveCount(0);
  expect(downloads).toHaveLength(2);
  expect(commands.filter(command => command.action === 'checkout.claim')).toEqual([
    expect.objectContaining({ payload: { order_id: orderId }, guest: expect.stringMatching(/^[a-f0-9]{64}$/), authorization: expect.stringMatching(/^Bearer .+\.external-provider-fixture$/) }),
  ]);
  await expectPrivateDelivery(page);
  expect(commands.some(command => command.action === 'gifts.link')).toBe(false);
  await page.reload();
  await expect(summary).toContainText('FL-O-JOURNEY');
  await expect(page.locator('.checkout-success-page')).toHaveCount(0);
  expect(downloads).toHaveLength(2);
  await page.screenshot({ path: `/tmp/personalisation-tracking-${test.info().project.name}.png`, scale: 'css', fullPage: true, animations: 'disabled' });
});

test('a guest chooses Google to save this purchase and opens the exact dashboard order', async ({ page }, info) => {
  const { commands, order } = await setup(page, { allowGoogleSignIn: true });
  await fillJourney(page, true);
  const receipt = page.waitForEvent('download');
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await receipt;
  order.ready_at = order.released_at = now;
  order.hosting_active = true;
  order.artifact_available = true;
  order.delivery_status = [
    { channel: 'email', status: 'delivered', delivered_at: now, destination_masked: 'b***@example.com' },
    { channel: 'whatsapp', status: 'awaiting_manual_delivery', destination_masked: '***3210' },
  ];
  await page.getByRole('button', { name: 'Refresh status' }).click();
  const save = page.getByRole('button', { name: 'Save & manage my gift' });
  await expect(save).toBeEnabled();
  await save.press('Enter');
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await expect(save).toBeFocused();
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(0);
  await save.click();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByText('Saved to My orders')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review options', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Manage PIN', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View status', exact: true })).toBeVisible();
  await expect(page.locator('.checkout-success-page')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  const state = await page.evaluate(() => history.state.usr.accountRecord);
  expect(state).toEqual({ section: 'orders', from: 'checkout', id: orderId, productId: 'xxx2', saved: true });
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(1);
  expect(commands.filter(c => c.action === 'payments.begin')).toHaveLength(1);
  await page.screenshot({ path: info.outputPath('saved-order.png'), fullPage: true, scale: 'css', animations: 'disabled' });
  await page.getByRole('link', { name: 'Back to my orders' }).click();
  await expect(page.getByRole('region', { name: 'Your orders' })).toBeVisible();
  await expect(page).toHaveURL(/\/account#orders$/);
});

test('signed-in checkout stays on confirmation until the buyer manages the exact order', async ({ page }, info) => {
  const { commands, order } = await setup(page, { signedIn: true });
  await fillJourney(page, true);
  const downloads: string[] = [];
  page.on('download', item => downloads.push(item.suggestedFilename()));
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page).toHaveURL(/#success$/);
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Selected order' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save & manage my gift' })).toHaveCount(0);
  await expect(page.getByText('Saved to your account')).toBeVisible();
  const manage = page.getByRole('button', { name: 'Manage my gift' });
  await expect(manage).toBeEnabled();
  await expect.poll(() => downloads).toEqual(['FL-O-JOURNEY-receipt.pdf']);
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(0);
  await page.screenshot({ path: info.outputPath('signed-in-confirmation.png'), fullPage: true, scale: 'css', animations: 'disabled' });
  await orderDetails(page).click();
  await expect(page.getByText(order.reference, { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#success$/);
  await expect(giftProgress(page)).toHaveCount(1);
  await orderDetails(page).click();
  await expect(manage).toBeEnabled();
  await manage.press('Enter');
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText(order.reference);
  await expect(page.locator('.checkout-success-page')).toHaveCount(0);
  expect(commands.filter(c => c.action === 'orders.get').at(-1)?.payload.order_id).toBe(order.id);
  await page.goBack();
  await expect(page).toHaveURL(/#success$/);
  await expect(manage).toBeVisible();
  await page.reload();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(manage).toBeVisible();
  expect(downloads).toHaveLength(1);
  expect(commands.filter(c => c.action === 'payments.begin')).toHaveLength(1);
  await page.getByRole('button', { name: 'Download receipt', exact: true }).click();
  await expect.poll(() => downloads).toHaveLength(2);
});

test('an interrupted guest save can be retried without losing progress or paying twice', async ({ page }) => {
  const { commands } = await setup(page, { allowEmailCode: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  const save = page.getByRole('button', { name: 'Save & manage my gift' });
  await save.click();
  await page.getByRole('button', { name: 'Continue with email' }).click();
  await page.getByLabel('Your email address').fill('buyer@example.com');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await page.getByLabel('Your email code').fill('123456');
  let interrupted = false;
  await page.route(api, route => {
    const request = route.request();
    if (request.method() === 'OPTIONS' || interrupted || !['checkout.claim', 'orders.get'].includes(request.postDataJSON().action)) return route.fallback();
    if (request.postDataJSON().action === 'orders.get') interrupted = true;
    return route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, json: { error: { message: 'Connection lost.' } } });
  });
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm that your order was saved');
  await expect(giftProgress(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download receipt' })).toBeVisible();
  await expect(page.getByText('FL-O-JOURNEY')).toHaveCount(0);
  await save.click();
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByText('Saved to My orders')).toBeVisible();
  expect(commands.filter(c => c.action === 'payments.begin')).toHaveLength(1);
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(1);
});

test('reopening guest tracking after an unrelated sign-in still requires an explicit save', async ({ page }) => {
  const { commands } = await setup(page, { allowGoogleSignIn: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  const save = page.getByRole('button', { name: 'Save & manage my gift' });
  await save.click();
  await expect(page.getByRole('button', { name: 'Continue as guest' })).toBeVisible();
  const tracking = page.url();
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await expect(save).toBeVisible();
  await page.goto('/account#orders');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('region', { name: 'Your orders' })).toBeVisible();
  await page.goto(tracking);
  await expect(page.getByText('Save this order to your signed-in account.')).toBeVisible();
  await expect(giftProgress(page)).toBeVisible();
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(0);
  await save.click();
  await expect(page.getByText('Saved to My orders')).toBeVisible();
  expect(commands.filter(c => c.action === 'checkout.claim')).toHaveLength(1);
});

test('the dashboard rejects a different order and retries the original purchase without a second payment', async ({ page }) => {
  const { commands, order } = await setup(page, { signedIn: true });
  await fillJourney(page);
  let mismatch = true;
  await page.route(api, route => {
    const request = route.request();
    if (!mismatch || request.method() === 'OPTIONS' || request.postDataJSON().action !== 'orders.get') return route.fallback();
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { data: {
      order: { ...order, id: 'other-purchase', product_title: 'Another buyer’s gift' }, payments: [],
    } } });
  });
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await page.getByRole('button', { name: 'Manage my gift' }).click();
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByRole('alert')).toContainText('Order not found or access denied.');
  await expect(page.getByText('Another buyer’s gift')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download receipt' })).toHaveCount(0);
  mismatch = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText(order.reference);
  await expect(page.locator('.checkout-success-page')).toHaveCount(0);
  expect(commands.filter(c => c.action === 'payments.begin')).toHaveLength(1);
});

test('failed order access and refresh keep progress visible and allow a safe retry', async ({ page }) => {
  const { commands, order } = await setup(page, { signedIn: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expect(orderDetails(page)).toBeEnabled();
  let failure = 'access';
  await page.route(api, route => {
    const request = route.request();
    if (request.method() === 'OPTIONS' || request.postDataJSON().action !== 'orders.get') return route.fallback();
    const headers = { 'access-control-allow-origin': '*' };
    if (failure === 'access') return route.fulfill({ headers, json: { data: {
      order: { ...order, role: 'owner', reference: 'PRIVATE-REFERENCE' }, payments: [],
    } } });
    if (failure === 'network') return route.fulfill({ headers, status: 503, json: { error: { message: 'Unable to check delivery right now.' } } });
    return route.fallback();
  });
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(page.getByRole('alert')).toContainText('Order not found or access denied.');
  await expect(page.getByText(/PRIVATE-REFERENCE|FL-O-JOURNEY/)).toHaveCount(0);
  await expect(giftProgress(page)).toContainText('Gift preparation');
  failure = '';
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await orderDetails(page).click();
  await expect(page.getByText(order.reference)).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const refresh = page.getByRole('button', { name: 'Refresh status' });
  failure = 'network';
  await refresh.click();
  await expect(page.getByRole('alert')).toContainText('Unable to check delivery right now.');
  await expect(page.getByText(order.reference)).toBeVisible();
  await expect(giftProgress(page)).toContainText('Gift preparation');
  failure = '';
  order.ready_at = order.released_at = now;
  order.delivery_status = [{ channel: 'email', status: 'delivered', delivered_at: now }];
  await refresh.click();
  await expect(giftProgress(page)).toContainText('Delivered');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  expect(commands.filter(command => command.action === 'payments.begin')).toHaveLength(1);
});

test('drafts survive reload and validation keeps incomplete details at the correct checkpoint', async ({ page }) => {
  await setup(page, { whatsappAvailable: false });
  const recipient = page.getByLabel('Their name', { exact: true });
  const letter = page.getByLabel('Proposal message', { exact: true });
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(recipient).toBeFocused();
  await expect(recipient).toHaveAccessibleDescription('Add the name of the person this is for.');
  await expect(recipient).toHaveCSS('border-color', 'rgb(163, 49, 60)');
  await expect(page.getByRole('alert')).toHaveCount(2);
  await letter.fill('Words saved before I leave.');
  await expect(letter).toHaveAttribute('aria-invalid', 'false');
  await expect(recipient).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await page.screenshot({ path: `/tmp/personalisation-inline-error-${test.info().project.name}.png`, animations: 'disabled' });
  await recipient.fill('A saved name');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: /saved/i }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('A saved name');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /^WhatsApp/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  const methods = page.getByRole('group', { name: 'Delivery methods' });
  await expect(methods).toBeFocused();
  await expect(methods).toHaveAccessibleDescription('Choose at least one available way to deliver the gift.');
  await expect(page.getByRole('alert')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: `/tmp/personalisation-delivery-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
});

test('Melody Secret explains who receives the gift link above the delivery options', async ({ page }) => {
  await setup(page);
  await openDeliveryStep(page);

  const explanation = page.getByText('We’ll send it to you to share', { exact: true });
  const methods = page.getByRole('group', { name: 'Delivery methods' });
  await expect(explanation).toBeVisible();
  await expect(methods.getByRole('checkbox', { name: /^Email/ })).toBeVisible();
  await expect(methods.getByRole('checkbox', { name: /^WhatsApp/ })).toBeVisible();
  const explanationBox = (await explanation.boundingBox())!;
  const methodsBox = (await methods.boundingBox())!;
  expect(explanationBox.y + explanationBox.height).toBeLessThan(methodsBox.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('email-only progress follows the final checkout choice through preparation, sending and delivery', async ({ page }) => {
  const { order, commands } = await setup(page, { signedIn: true });
  await fillJourney(page, true);
  await page.getByRole('button', { name: 'Back to delivery', exact: true }).click();
  await page.getByRole('checkbox', { name: /^WhatsApp/ }).uncheck();
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.find(command => command.action === 'checkout.delivery')?.payload.delivery).toEqual({ email: 'buyer@example.com' });
  await expectSingleDelivery(page, 'Email');
  const timeline = giftProgress(page);
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Gift preparation');
  await expect(page.locator('.gift-progress-heading')).toContainText('by email');

  order.ready_at = order.released_at = now;
  order.delivery_status = [{ channel: 'email', status: 'accepted', accepted_at: now }];
  await page.reload();
  await expectSingleDelivery(page, 'Email');
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Sent, awaiting delivery confirmation');
  await expect(deliveryHeading(page)).toHaveText('Awaiting delivery confirmation');
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expectSingleDelivery(page, 'Email');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Email delivery' }).locator('time')).toHaveAttribute('datetime', now);

  order.delivery_status = [{ channel: 'email', status: 'delivered', delivered_at: now }];
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(timeline.getByText('Delivered', { exact: true })).toBeVisible();
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.confirmation-subtitle')).toContainText('Check your email');
  await expectSingleDelivery(page, 'Email');
  await expect(timeline.locator('.is-complete')).toHaveCount(3);
  await expect(timeline.locator('[aria-current]')).toHaveCount(0);
  await expect(page.locator('.delivery-reassurance')).toHaveCount(0);
});

test('guests can choose WhatsApp delivery without adding email', async ({ page }) => {
  const { commands } = await setup(page);
  await openDeliveryStep(page);
  const emailChannel = page.getByRole('checkbox', { name: /^Email/ });
  await emailChannel.check();
  await page.getByRole('checkbox', { name: /^WhatsApp/ }).check();
  await expect(page.getByText(/manually|authorised operator/i)).toHaveCount(0);
  const email = page.getByLabel('Your delivery email', { exact: true });
  const phone = page.getByLabel('Your WhatsApp number');
  await email.fill('invalid-email');
  await phone.fill('98765 4321');
  const continueToPayment = page.getByRole('button', { name: 'Continue to payment', exact: true });
  await continueToPayment.click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription('Enter a valid email address.');
  await expect(phone).toHaveAccessibleDescription('Enter 10 digits for India or a full international WhatsApp number starting with +.');
  await expect(page.getByRole('alert')).toHaveCount(2);
  await expect(page.getByText('Include your country code, for example +91.')).toHaveCount(0);
  await page.screenshot({ path: `/tmp/delivery-inline-errors-${test.info().project.name}.png`, animations: 'disabled' });
  await emailChannel.uncheck();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await phone.fill('98765 43210');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(phone).toHaveAttribute('placeholder', '98765 43210');
  await expect(phone).toHaveAccessibleDescription('Use 10 digits for India (+91), or start with + for another country.');
  await expect(page.getByText(/include your country code/i)).toHaveCount(0);
  await continueToPayment.click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  for (const action of ['checkout.create', 'checkout.delivery']) {
    expect(commands.find(command => command.action === action)?.payload.delivery).toEqual({ whatsapp: '+919876543210' });
  }
  await expectSingleDelivery(page, 'WhatsApp');
  await expect(page.locator('.gift-progress-heading')).toContainText('by WhatsApp');
});

test('WhatsApp-only tracking follows the saved number through a failed attempt and a manual send', async ({ page }) => {
  const { order } = await setup(page, { signedIn: true });
  order.delivery_status = [{ channel: 'whatsapp', status: 'blocked_opt_in' }];
  await openDeliveryStep(page);
  await page.getByRole('checkbox', { name: /^WhatsApp/ }).check();
  await page.getByLabel('Your WhatsApp number').fill('98765 43210');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expectSingleDelivery(page, 'WhatsApp');
  await expect(giftProgress(page).locator('[aria-current]')).toContainText('Gift preparation');
  await expect(giftProgress(page)).not.toContainText('opt-in');

  order.ready_at = order.released_at = now;
  order.delivery_status = [
    { channel: 'email', status: 'failed', destination_masked: 'o***@old.example' },
    { channel: 'whatsapp', status: 'awaiting_manual_delivery', delivery_mode: 'manual_whatsapp' },
  ];
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expectSingleDelivery(page, 'WhatsApp');
  const timeline = giftProgress(page);
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Awaiting delivery');
  await expect(page.locator('.checkpoint-contact')).toContainText('9876543210');
  await expect(page.locator('.checkpoint-contact')).not.toContainText('old.example');

  const refresh = page.getByRole('button', { name: 'Refresh status' });
  order.delivery = undefined;
  order.delivery_status = [{ channel: 'whatsapp', status: 'failed', destination_masked: '***3210', failed_at: now }];
  await refresh.click();
  await expect(deliveryHeading(page)).toHaveText('WhatsApp delivery needs attention.');
  await expect(page.getByRole('link', { name: 'Get delivery help' })).toHaveAttribute('href', '/help#contact-support');
  await expect(page.locator('.checkpoint-contact')).toContainText('***3210');
  await expectSingleDelivery(page, 'WhatsApp');
  await expect(timeline.locator('[aria-current]')).toHaveCount(0);
  order.delivery_status = [{ channel: 'whatsapp', status: 'manually_sent', manual_sent_at: now, destination_masked: '***3210' }];
  await refresh.click();
  await expect(timeline.getByText('Sent', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get delivery help' })).toHaveCount(0);
  await expect(timeline).not.toContainText('Delivered');
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(timeline.getByText('Sent', { exact: true })).toBeVisible();
  await expectSingleDelivery(page, 'WhatsApp');
  await expect(timeline.locator('.is-complete')).toHaveCount(3);
  await expect(page.locator('.confirmation-subtitle')).toContainText('Check your WhatsApp');
});

test('a delivery issue names the affected method and preserves the other outcome', async ({ page }) => {
  const { order } = await setup(page, { signedIn: true });
  await fillJourney(page, true);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  order.ready_at = order.released_at = now;
  order.delivery_status = [{ channel: 'email', status: 'delivered' }, { channel: 'whatsapp', status: 'failed' }];
  await page.reload();
  const progress = page.locator('.gift-progress');
  await expect(progress.getByRole('heading')).toHaveText('WhatsApp delivery needs attention.');
  await expect(progress).toContainText('Email delivered.');
  await expect(progress.locator('[aria-current]')).toHaveCount(0);
  order.delivery_status = [{ channel: 'email', status: 'failed' }, { channel: 'whatsapp', status: 'manually_sent' }];
  await page.reload();
  await expect(progress.getByRole('heading')).toHaveText('Email delivery needs attention.');
  await expect(progress).toContainText('WhatsApp message sent.');
  order.delivery_status[1].status = 'failed';
  await page.reload();
  await expect(progress.getByRole('heading')).toHaveText('Delivery needs attention.');
  await expect(progress).not.toContainText(/you can close|has been sent|delivered/i);
  await progress.getByRole('link', { name: 'Get delivery help' }).press('Enter');
  await expect(page).toHaveURL(/\/help#contact-support$/);
  await expect(page.getByRole('button', { name: 'Write to us' })).toBeVisible();
});

test('automatic progress updates follow contact corrections and stop showing activity after closure', async ({ page }) => {
  await page.clock.install();
  const { order } = await setup(page, { signedIn: true });
  await fillJourney(page, true);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  const timeline = giftProgress(page);
  await expect(timeline.getByRole('listitem')).toHaveCount(4);
  await expect(orderDetails(page)).toBeEnabled();

  order.ready_at = order.released_at = now;
  order.delivery = { email: 'corrected@example.com' };
  order.delivery_status = [{ channel: 'email', status: 'sending' }];
  await page.clock.fastForward(15_000);
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Sending');
  await expectSingleDelivery(page, 'Email');
  await expect(timeline).toContainText('corrected@example.com');
  await expect(timeline).not.toContainText('buyer@example.com');

  order.status = 'REFUNDED';
  await page.clock.fastForward(15_000);
  await expect(page.getByRole('heading', { name: 'Order refunded' })).toBeVisible();
  await expect(timeline).toContainText('Closed');
  await expect(timeline).not.toContainText(/Sending|corrected@example.com/);
  await expect(timeline.locator('[aria-current], [data-working]')).toHaveCount(0);
  await expect(page.locator('.delivery-reassurance')).toHaveCount(0);
});

test('missing delivery details never invent contacts or completion', async ({ page }) => {
  const { order } = await setup(page, { signedIn: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  order.ready_at = order.released_at = now;
  order.delivery = {};
  order.delivery_status = [];
  await page.reload();
  await expect(giftProgress(page).getByRole('listitem')).toHaveCount(2);
  await expect(page.locator('.gift-progress')).not.toContainText(/email|WhatsApp|delivered|not selected/i);
  await expect(page.locator('.gift-progress-heading')).toContainText('Delivery updates will appear here.');
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.checkout-success-page')).not.toContainText(/email|WhatsApp|delivered|not selected/i);
  await expect(page.locator('.checkpoint-contact')).toHaveCount(0);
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
  await expect(paymentConfirmed(page)).toBeVisible();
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

for (const template of Object.keys(templates) as (keyof typeof templates)[]) test(`${template} renders its actual template fields`, async ({ page }, testInfo) => {
  await setup(page, { template });
  const definition = templates[template];
  await expect(page.getByRole('region', { name: 'Selected gift' })).toContainText(definition.title);
  await expect(page.getByLabel('Their name', { exact: true })).toHaveCount(definition.recipient ? 1 : 0);
  await expect(page.getByLabel('Your name', { exact: true })).toHaveCount(definition.sender ? 1 : 0);
  await expect(page.locator('input[type=file][accept="image/jpeg,image/png,image/webp"]')).toHaveCount(definition.photos);
  await expect(page.locator('input[type=file][accept*="audio/mpeg"]')).toHaveCount(definition.songs);
  await expect(page.getByRole('checkbox', { name: 'Use existing songs' })).toHaveCount(template === 'melody-secret' ? 1 : 0);
  if (definition.letter) await expect(page.getByLabel(definition.letter, { exact: true })).toBeVisible();
  else await expect(page.getByLabel('Your message', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Promise 1', { exact: true })).toHaveCount(template === 'promises-i-made' ? 1 : 0);
  if (template === 'promises-i-made') {
    const pairs = page.getByRole('group', { name: /^Promise and photo / });
    await expect(pairs).toHaveCount(5);
    for (let index = 1; index <= 5; index++) {
      const pair = pairs.nth(index - 1);
      await expect(pair.getByLabel(`Promise ${index}`, { exact: true })).toBeVisible();
      await expect(pair.getByLabel(`Choose photo ${index}`, { exact: true })).toHaveCount(1);
    }
    const secondPair = pairs.nth(1);
    const secondPromise = secondPair.getByLabel('Promise 2', { exact: true });
    await secondPromise.fill('I promise to make time for us.');
    await secondPair.getByLabel('Choose photo 2', { exact: true }).setInputFiles({ name: 'second-promise.png', mimeType: 'image/png', buffer: tinyPng() });
    await expect(secondPair.getByRole('img', { name: 'Memory 2', exact: true })).toBeVisible();
    await expect(secondPromise).toHaveValue('I promise to make time for us.');
    await expect(page.getByRole('status').filter({ hasText: '1 of 5 photos added' })).toBeVisible();
  }
  await expect(page.getByLabel('First meeting', { exact: true })).toHaveCount(template === 'valentine-edition' ? 1 : 0);
  await expect(page.getByLabel(template === 'valentine-edition' || template === 'hold-me-close' ? /^4-digit gift PIN/ : /^Gift PIN/)).toBeVisible();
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
  if (template === 'hold-me-close') {
    const form = page.locator('#journey-form');
    await expect(form.getByRole('heading', { level: 2 })).toHaveText(['Your names', 'Your photos *', 'Your words', 'Finishing touches']);
    await expect(form.getByRole('status')).toHaveText('0 of 3 added');
    if (!testInfo.project.use.isMobile) {
      await page.getByRole('navigation', { name: 'On this page', exact: true }).getByRole('link', { name: 'Your words' }).click();
      await expect(form.getByRole('region', { name: 'Your words' })).toBeFocused();
      await expect(page).toHaveURL(/\/personalise\/hold-me-close$/);
    }
    const letter = page.getByLabel('Letter inside the envelope', { exact: true });
    const atLimit = 'a'.repeat(3000);
    await letter.fill(atLimit);
    await letter.press('x');
    await expect(letter).toHaveValue(atLimit);
    await expect(page.getByText('3,000 / 3,000', { exact: true })).toBeVisible();
    await expect(page.getByLabel(/^Message after the hug/)).toHaveAccessibleDescription('Leave blank to use the gift’s built-in message.');
  }
  if (template === 'valentine-edition') {
    await expect(page.getByLabel(/^Message after they tap Yes/)).toBeVisible();
    await expect(page.getByLabel(/^Item 2/)).toBeHidden();
    await page.getByText('Add more items (optional)', { exact: true }).click();
    await expect(page.getByLabel(/^Item 2/)).toBeVisible();
    await expect(page.getByLabel(/^Item 3/)).toBeVisible();
    await page.getByText('Add a note (optional)', { exact: true }).first().click();
    await expect(page.getByLabel('First meeting note', { exact: true })).toBeVisible();
  }
  await expect(page.getByText('Review controls', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('real photos are staged, reordered and restored with their bytes while the optional PIN clears', async ({ page }) => {
  await setup(page, { template: 'hold-me-close' });
  const continueToDelivery = page.getByRole('button', { name: 'Continue to delivery', exact: true });
  const firstPhoto = page.getByLabel('Choose photo 1', { exact: true });
  await continueToDelivery.click();
  await expect(page.getByLabel('Your name', { exact: true })).toBeFocused();
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Your name', { exact: true }).fill('Sam');
  await page.getByLabel('Letter inside the envelope', { exact: true }).fill('These are the small moments I love.');
  await continueToDelivery.click();
  await expect(firstPhoto).toBeFocused();
  await firstPhoto.setInputFiles({ name: 'first-memory.png', mimeType: 'image/png', buffer: tinyPng(255,0,0) });
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  await expect(page.getByLabel('Choose photo 2', { exact: true })).toBeEnabled();
  await page.getByLabel('Choose photo 2', { exact: true }).setInputFiles({ name: 'second-memory.png', mimeType: 'image/png', buffer: tinyPng(0,0,255) });
  await expect(page.locator('.photo-frame img')).toHaveCount(2);
  await page.getByRole('button', { name: 'Move photo 2 earlier', exact: true }).click();
  await expect.poll(async () => (await savedDraft(page, 'hold-me-close'))?.photos.slice(0,2)).toEqual(['second-memory.webp','first-memory.webp']);
  await page.getByLabel(/^4-digit gift PIN/).fill('0123');
  await expect(page.getByRole('status').filter({ hasText: 'Draft saved on this device' })).toBeVisible();
  expect((await savedDraft(page, 'hold-me-close'))?.pin).toBe('');
  await expect(page.getByLabel(/^4-digit gift PIN/)).toHaveValue('0123');
  await page.getByRole('button', { name: 'Save & exit', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good things/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Continue my gift', exact: true }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.locator('.photo-frame img')).toHaveCount(2);
  expect((await savedDraft(page, 'hold-me-close'))?.photos.slice(0,2)).toEqual(['second-memory.webp','first-memory.webp']);
  expect((await savedDraft(page, 'hold-me-close'))?.fileSizes.every(size => size > 0)).toBe(true);
  await expect(page.getByLabel(/^4-digit gift PIN/)).toHaveValue('');
  await page.screenshot({ path: `/tmp/personalisation-photos-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
  await page.getByLabel('Choose photo 3', { exact: true }).setInputFiles({ name: 'third-memory.png', mimeType: 'image/png', buffer: tinyPng(0,255,0) });
  await expect(page.locator('#journey-form').getByRole('status')).toHaveText('3 of 3 added');
  await continueToDelivery.click();
  await expect(page.getByRole('heading', { name: 'Where should we send your gift link?', exact: true })).toBeVisible();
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
    await expect(page.locator('.photo-slot').filter({ has: picker }).getByRole('alert')).toHaveText(error);
    await expect(picker).toHaveAccessibleDescription(error);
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

test('Melody keeps custom songs in the local draft when using existing songs at checkout', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page);
  const existingSongs = page.getByRole('checkbox', { name: 'Use existing songs' });
  await expect(existingSongs).toBeChecked();
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('This song is for you.');
  await existingSongs.uncheck();
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await expect(page.getByText('Add a song or choose Use existing songs.', { exact: true })).toBeVisible();

  await existingSongs.check();
  const wav = await musicTone('wav');
  await page.getByLabel('Choose song 1', { exact: true }).setInputFiles({ name: 'our-song.wav', mimeType: 'audio/wav', buffer: wav });
  await expect(page.getByText('our-song.mp3', { exact: true })).toBeVisible();
  await expect(existingSongs).not.toBeChecked();
  await existingSongs.check();
  await expect.poll(() => savedDraft(page, 'melody-secret')).toMatchObject({ useExistingSongs: true, songs: ['our-song.mp3'] });

  await page.reload();
  await expect(existingSongs).toBeChecked();
  await existingSongs.uncheck();
  await expect(page.getByText('our-song.mp3', { exact: true })).toBeVisible();
  await existingSongs.check();
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.find(command => command.action === 'personalizations.update')?.payload.data).toMatchObject({ music: [] });
  expect(commands.filter(command => command.action === 'uploads.prepare')).toHaveLength(0);
  expect(uploadedFiles).toHaveLength(0);
});

test('a WAV and a large MP3 resume in order and upload once each as MP3', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page);
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A song for every ordinary Tuesday together.');
  await page.getByLabel(/^Instagram reply username/).fill('fixture.reply');
  const largeSong = await musicWithLargeTag();
  const wav = await musicTone('wav');
  await page.getByLabel('Choose song 1', { exact: true }).setInputFiles({ name: 'first-song.mp3', mimeType: 'audio/mpeg', buffer: largeSong });
  await expect(page.getByText('first-song.mp3', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Choose song 2', { exact: true })).toBeEnabled();
  await page.getByLabel('Choose song 2', { exact: true }).setInputFiles({ name: 'second-song.wav', mimeType: 'audio/x-wav', buffer: wav });
  await expect(page.getByText('second-song.mp3', { exact: true })).toBeVisible();
  await page.getByLabel('Choose song 2', { exact: true }).setInputFiles({ name: 'corrupt.wav', mimeType: 'audio/wav', buffer: Buffer.from('broken song') });
  await expect(page.getByRole('alert')).toContainText(/could not be converted|could not.*read/i);
  await expect(page.getByText('second-song.mp3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Move song 2 earlier', exact: true }).click();
  await expect.poll(async () => (await savedDraft(page, 'melody-secret'))?.songs).toEqual(['second-song.mp3','first-song.mp3']);
  await page.reload();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.getByLabel('Proposal message', { exact: true })).toHaveValue('A song for every ordinary Tuesday together.');
  await expect(page.getByLabel(/^Instagram reply username/)).toHaveValue('fixture.reply');
  await expect(page.locator('.music-row strong')).toHaveText(['second-song.mp3','first-song.mp3']);
  await expect(page.locator('audio')).toHaveCount(2);
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.find(command => command.action === 'personalizations.update')?.payload.data)
    .toMatchObject({ recipient: 'Alex', message: 'A song for every ordinary Tuesday together.', instagram: 'fixture.reply' });
  const prepared = commands.filter(command => command.action === 'uploads.prepare');
  expect(prepared.map(command => command.payload.filename)).toEqual(['second-song.mp3', 'first-song.mp3']);
  expect(commands.filter(command => command.action === 'uploads.complete')).toHaveLength(2);
  expect(uploadedFiles).toHaveLength(2);
  expect(uploadedFiles[0].type).toBe('audio/mpeg');
  expect(startsWithMp3Frame(uploadedFiles[0].bytes)).toBe(true);
  expect(uploadedFiles[1].type).toBe('audio/mpeg');
  expect(uploadedFiles[1].bytes.length).toBeLessThanOrEqual(largeSong.length * 0.8);
  expect(prepared.map(command => [command.payload.content_type, command.payload.size_bytes]))
    .toEqual(uploadedFiles.map(file => [file.type, file.bytes.length]));
});

test('a legacy locally saved M4A converts to MP3 before checkout upload', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page);
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await expect.poll(() => savedDraft(page, 'melody-secret')).not.toBeNull();
  await page.evaluate(async bytes => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('foreverlink-personalisation-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('drafts', 'readwrite');
        const store = transaction.objectStore('drafts');
        const request = store.get('melody-secret');
        request.onsuccess = () => {
          const session: JourneySession = request.result;
          session.draft.musicIds = ['local-legacy-song'];
          session.draft.musicNames = ['old-song.m4a'];
          session.files['local-legacy-song'] = new File([Uint8Array.from(bytes)], 'old-song.m4a', { type: 'audio/mp4' });
          store.put(session, 'melody-secret');
        };
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } finally { database.close(); }
  }, [...await musicTone('m4a')]);
  await page.reload();
  await expect(page.locator('.music-row strong').first()).toHaveText('old-song.m4a');
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.filter(command => command.action === 'uploads.prepare').map(command => command.payload))
    .toMatchObject([{ filename: 'old-song.mp3', content_type: 'audio/mpeg' }]);
  expect(uploadedFiles).toHaveLength(1);
  expect(uploadedFiles[0].type).toBe('audio/mpeg');
  expect(startsWithMp3Frame(uploadedFiles[0].bytes)).toBe(true);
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
  await expect(page.getByRole('checkbox', { name: /^WhatsApp/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue to confirmation', exact: true }).click();
  await page.getByRole('button', { name: 'Create my free gift', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your gift is confirmed.', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Email delivery needs attention.' })).toBeVisible();
  await expect(page.locator('.gift-progress-heading')).not.toContainText(/pending|you can close/i);
  await expect(page.getByText(/QR code/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  await expect(giftProgress(page).getByRole('listitem').filter({ hasText: 'Email delivery' })).toContainText('Needs attention');
  await expect(giftProgress(page).getByRole('listitem').filter({ hasText: 'WhatsApp delivery' })).toHaveCount(0);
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
  await expectPrivateDelivery(page);
  await expect(page.getByRole('button', { name: 'Download receipt', exact: true })).toHaveCount(0);
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Order type', { exact: true })).toBeVisible();
  await expect(giftProgress(page).getByRole('listitem').filter({ hasText: 'WhatsApp delivery' })).toHaveCount(0);
  await expectPrivateDelivery(page);
  expect(downloads).toHaveLength(0);
});

test('a captured test payment stays separate from live payment and delivery', async ({ page }) => {
  const { commands } = await setup(page, { signedIn: true, paymentMode: 'test' });
  await fillJourney(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByRole('heading', { name: 'Test payment confirmed.', level: 1 })).toBeVisible();
  await expect(page.getByText(/No (real )?money was charged/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gift delivery is paused.' })).toBeVisible();
  await expect(page.locator('.gift-progress')).not.toContainText('WhatsApp');
  await expect(giftProgress(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play confirmation sound' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download receipt', exact: true })).toBeVisible();
  expect((await download).suggestedFilename()).toBe('FL-O-JOURNEY-receipt.pdf');
  expect(commands.some(command => command.action === 'gifts.prepare')).toBe(false);
  await orderDetails(page).click();
  await expect(orderDetails(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(deliveryHeading(page)).toHaveText('Gift delivery is paused.');
  await expect(page.locator('#order-panel')).toContainText('Test amount₹69');
  await expect(giftProgress(page)).toHaveCount(0);
  await expectPrivateDelivery(page);
});

test('Constellation Love validates and submits an optional gift PIN separately from gift content', async ({ page }) => {
  const { commands } = await setup(page, { template: 'constellation-love', signedIn: true });
  await expect(page.getByRole('combobox', { name: 'Switch gift form', exact: true })).toHaveCount(0);
  await page.getByLabel('Recipient’s name', { exact: true }).fill('Aditi');
  await page.getByLabel('Our Story', { exact: true }).fill('I still remember the walk home.');
  await page.getByLabel('Choose photo 1', { exact: true }).setInputFiles({
    name: 'memory.png', mimeType: 'image/png', buffer: tinyPng(),
  });
  await expect(page.locator('.photo-frame img')).toHaveCount(1);
  const pin = page.getByLabel(/^Gift PIN/);
  const next = page.getByRole('button', { name: 'Continue to delivery', exact: true });
  await pin.fill('042');
  await next.click();
  await expect(page.getByText('Use exactly 4 digits for your optional PIN.')).toBeVisible();
  await pin.fill('0421');
  await next.click();
  expect((await savedDraft(page, 'constellation-love'))?.pin).toBe('');
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  const update = commands.find(command => command.action === 'personalizations.update')?.payload;
  expect(update?.pin).toBe('0421');
  expect(update?.data).not.toHaveProperty('pin');
  expect(commands.find(command => command.action === 'personalizations.lock')).toBeDefined();
});

test('the product personalisation button opens the production journey route', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Back to gift', exact: true }).click();
  await expect(page).toHaveURL(/\/gifts\/melody-secret$/);
  await page.getByRole('link', { name: 'Personalise this gift', exact: true }).click();
  await expect(page).toHaveURL(/\/personalise\/melody-secret$/);
  await expect(page.getByRole('heading', { name: 'Make it personal.', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('reduced motion keeps checkpoints functional with motion disabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page);
  await fillJourney(page);
  await expect(page.getByRole('heading', { name: 'Complete your order', exact: true })).toBeVisible();
  expect(await page.locator('.journey-main').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
  expect(await page.getByRole('button', { name: 'Pay ₹69 securely', exact: true }).evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
  await expect(page.getByText('9 months of hosting included', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  const timeline = giftProgress(page);
  const marker = timeline.locator('[aria-current="step"] .gift-checkpoint-marker');
  await expect(marker).toBeVisible();
  expect(await marker.evaluate(element => getComputedStyle(element, '::after').display)).toBe('none');
  await expect(page.locator('.confirmation-mark')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.delivery-glow')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden();
});

test('a lost confirmation response recovers the captured order on reload without charging again', async ({ page }) => {
  const { commands } = await setup(page, { verifyResponseLost: true });
  await fillJourney(page);
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(page.getByText('Payment response interrupted. Check its status before retrying.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(paymentConfirmed(page)).toBeVisible();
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
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(commands.filter(command => command.action === 'payments.begin')).toHaveLength(2);
  expect(commands.filter(command => command.action === 'payments.status')).toHaveLength(1);
  expect(commands.filter(command => command.action === 'payments.verify')).toHaveLength(1);
});

for (const template of ['our-evening', 'miles-apart', 'birthday-book'] as const) {
  test(`${template} saves unfinished edits before leaving the editor`, async ({ page }, info) => {
    const { commands } = await setup(page, { template });
    const editor = page.frameLocator('iframe[title^="Personalise "]');
    const name = editor.locator('[name=to]');
    await name.fill('Anika');
    const exit = editor.getByRole('button', { name: 'Save & exit' });
    await exit.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('save-exit.png') });
    await exit.click();
    await expect(page).toHaveURL(/#drafts$/);
    await page.reload();
    await page.getByRole('button', { name: 'Continue my gift' }).click();
    await expect(name).toHaveValue('Anika');
    expect(commands.filter(command => command.action === 'checkout.create')).toHaveLength(0);
  });
}

test('Our evening keeps the first photos in picker order and reports extras', async ({ page }) => {
  await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  await editor.locator('main:not([inert])').waitFor();
  await editor.locator('nav [data-go="photos"]').click();
  const images = [40, 80, 120, 160, 200].map(red => ({
    name: `photo-${red}.png`, mimeType: 'image/png', buffer: tinyPng(red, 20, 50, 40, 40),
  }));
  const pick = async (button: Locator, files: typeof images) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.click()]);
    await chooser.setFiles(files);
  };
  const status = editor.locator('#photo-status');
  const colours = () => editor.locator('.photo-thumb img').evaluateAll(async elements => {
    const context = document.createElement('canvas').getContext('2d')!;
    const values = [];
    for (const element of elements) {
      const img = element as HTMLImageElement;
      await img.decode();
      context.drawImage(img, 0, 0);
      values.push(Math.round(context.getImageData(0, 0, 1, 1).data[0] / 40));
    }
    return values;
  });
  await expect(editor.locator('.photo-thumb img[src]')).toHaveCount(0);
  await expect(editor.locator('.photo-add')).toHaveCount(3);
  await pick(editor.locator('#pick'), images);
  await expect(status).toHaveText('Added the first 3 photos. Skipped 2 extra photos.');
  expect(await colours()).toEqual([1, 2, 3]);
  await expect.poll(async () => (await savedDraft(page, 'our-evening'))?.fileSizes.length).toBe(3);
  await editor.locator('.photo-thumb').nth(1).click();
  await editor.locator('#restore-photo').click();
  await expect(editor.locator('.photo-thumb img[src]')).toHaveCount(2);
  await expect(editor.locator('.photo-thumb').nth(1).locator('img')).toBeHidden();
  await pick(editor.locator('.photo-add').nth(1), images.slice(3));
  await expect(status).toHaveText('Added the first photo. Skipped 1 extra photo.');
  expect(await colours()).toEqual([1, 4, 3]);
});

async function enterEveningPin(pad: Locator, digits: string) {
  for (const name of digits) await pad.getByRole('button', { name, exact: true }).click();
}

test('Our evening uses an optional on-screen keypad without an editable PIN or preview pane', async ({ page, isMobile }) => {
  await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  await editor.locator('nav [data-go=secure]').click();
  const pad = editor.getByRole('group', { name: 'Gift PIN (optional)' });
  const dots = pad.locator('.pin-dots');
  const filled = dots.locator('.filled');
  const zero = pad.getByRole('button', { name: '0', exact: true });
  const reveal = pad.getByRole('button', { name: 'Show PIN' });
  await expect(editor.locator('aside.scene')).toBeHidden();
  await expect(editor.locator('[data-page=secure] :is(input, textarea, [contenteditable])')).toHaveCount(0);
  await expect(editor.locator('#next')).toBeInViewport();
  await expect(editor.locator('#next')).toHaveText('Skip to delivery');
  if (isMobile) await zero.tap();
  else await zero.click();
  await expect(filled).toHaveCount(1);
  await expect(editor.locator('body')).not.toHaveClass(/keyboard/);
  await zero.press('Enter');
  await enterEveningPin(pad, '72');
  await expect(filled).toHaveCount(4);
  await expect(zero).toBeDisabled();
  await expect(dots).toHaveText('');
  await expect(editor.locator('#next')).toHaveText('Continue to delivery');
  await reveal.click();
  await expect(dots).toHaveText('0072');
  await editor.locator('#preview').click();
  await expect(editor.locator('#review')).toBeVisible();
  await expect(dots).toHaveText('');
  await editor.locator('#edit-again').click();
  await pad.getByRole('button', { name: 'Delete last digit' }).click();
  await expect(filled).toHaveCount(3);
  await expect(editor.locator('#pin-hint')).toHaveText('Enter 1 more digit.');
  await expect(editor.locator('#access-status')).toContainText('Tap Clear');
  await expect(zero).toBeEnabled();
  await zero.click();
  await reveal.click();
  await expect(dots).toHaveText('0070');
  await reveal.click();
  await expect(dots).toHaveText('');
  await pad.getByRole('button', { name: 'Clear PIN' }).click();
  await expect(filled).toHaveCount(0);
  await expect(reveal).toBeHidden();
  await expect(editor.locator('#next')).toHaveText('Skip to delivery');
  await editor.locator('#previous').click();
  await expect(editor.locator('aside.scene')).toBeVisible();
  await expect(editor.locator('[name=letter]')).toBeVisible();
});

test('Our evening keeps missing-field feedback in the section being edited, outside Preview', async ({ page }) => {
  await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  const tab = (name: string) => editor.locator(`nav [data-go="${name}"]`);
  const name = editor.locator('[name=to]');
  const sender = editor.locator('[name=from]');
  const error = editor.locator('#field-error');
  await expect(error).toHaveCount(0);
  await name.fill('  ');
  await sender.focus();
  await expect(editor.locator('[data-page=names] #field-error')).toContainText('their name');
  await expect(sender).toBeFocused();
  await name.fill('Ari');
  await expect(name).not.toHaveAttribute('aria-invalid');
  await expect(error).toHaveCount(0);
  await tab('messages').click();
  await expect(tab('names')).toHaveAttribute('data-incomplete', '');
  await expect(error).toHaveCount(0);
  await tab('names').click();
  await expect(error).toContainText('your name');
  await sender.fill('Kim');
  await tab('messages').click();
  await expect(tab('names')).not.toHaveAttribute('data-incomplete');
  await editor.locator('.sample-option:visible input').check();
  const missing = editor.locator('[name=message2]');
  await missing.fill('');
  await editor.locator('#preview').click();
  await expect(editor.locator('#review')).toBeVisible();
  await expect(editor.locator('#review .preview-notices')).toHaveCount(0);
  await editor.locator('#edit-again').click();
  await expect(missing).toBeFocused();
  await expect(editor.locator('[data-page=messages] #field-error')).toContainText('message 3');
  await missing.fill('Dinner on the balcony');
  await expect(error).toHaveCount(0);
  await tab('letter').click();
  await editor.getByRole('button', { name: 'Edit the ending' }).click();
  await editor.locator('[name=promise0]').focus();
  await editor.locator('[name=closing]').focus();
  await editor.locator('#next').click();
  await expect(editor.locator('#gift-lock')).toBeVisible();
  await expect(error).toHaveCount(0);
});

test('Our evening takes both delivery buttons to the first missing field', async ({ page }) => {
  await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  await editor.locator('main:not([inert])').waitFor();
  const tab = (name: string) => editor.locator(`nav [data-go="${name}"]`).click();
  const samples = () => editor.locator('.sample-option:visible input').check();
  const error = editor.locator('#field-error');
  const submit = async () => {
    await tab('secure');
    await editor.getByRole('button', { name: 'Skip to delivery' }).click();
  };
  const invalid = async (selector: string, text: string) => {
    await expect(editor.locator('#review')).toBeHidden();
    await expect(editor.locator(selector)).toBeFocused();
    await expect(editor.locator(selector)).toHaveAttribute('aria-errormessage', 'field-error');
    await expect(error).toContainText(text);
    await expect(error).toBeInViewport();
  };
  await submit();
  await invalid('[name=to]', 'their name');
  await samples();
  await expect(error).toHaveCount(0);
  await tab('messages');
  await samples();
  await editor.locator('[name=message3]').fill('   ');
  await editor.locator('#preview').click();
  await editor.locator('#continue').click();
  await invalid('[name=message3]', 'message 4');
  await editor.locator('[name=message3]').fill('Our bike rides');
  await expect(error).toHaveCount(0);
  await submit();
  await invalid('.picks > div:first-child .photo-add', 'slot 1');
  await editor.locator('#photo-file').setInputFiles([0, 1, 2].map(i => ({
    name: `photo-${i}.png`, mimeType: 'image/png', buffer: tinyPng(40 * i, 40, 200, 40, 40),
  })));
  await expect(editor.locator('#photo-count')).toContainText('3 of 3');
  await submit();
  await invalid('[name=title0]', 'caption for photo 1');
  await samples();
  await editor.locator('.photo-thumb').nth(2).click();
  await editor.locator('[name=note2]').fill('');
  await editor.locator('.photo-thumb').first().click();
  await submit();
  await invalid('[name=note2]', 'back of photo 3');
  await samples();
  await submit();
  await invalid('[name=letter]', 'your letter');
  await samples();
  await expect(editor.locator('nav button')).toHaveText(['Names', 'Messages', 'Photos', 'Letter', 'Secure']);
  await editor.getByRole('button', { name: 'Edit the ending' }).click();
  await expect(editor.locator('nav [aria-current="step"]')).toHaveText('Letter');
  await expect(editor.locator('[data-page="advanced"] #gift-lock')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Add pin', exact: true }).click();
  await expect(editor.getByRole('heading', { name: 'Secure your gift' })).toBeVisible();
  await editor.locator('#previous').click();
  await expect(editor.locator('[data-page="advanced"]')).toBeVisible();
  await editor.getByRole('button', { name: 'Add pin', exact: true }).click();
  await enterEveningPin(editor.locator('#gift-lock'), '12');
  await tab('letter');
  await editor.locator('#next').click();
  await expect(editor.locator('.pin-dots .filled')).toHaveCount(2);
  await expect(editor.locator('#next')).toHaveText('Continue to delivery');
  await editor.locator('#next').click();
  await invalid('#gift-lock', '4 digits');
  await expect(editor.locator('nav [data-go="secure"]')).toHaveAttribute('aria-current', 'step');
  await editor.getByRole('button', { name: 'Clear PIN' }).click();
  await expect(error).toHaveCount(0);
  await editor.getByRole('button', { name: 'Skip to delivery' }).click();
  await expect(page.getByRole('checkbox', { name: /^Email/ })).toBeVisible();
});

test('Our evening goes from Letter to Secure your gift and can skip the PIN without visiting Advanced', async ({ page }) => {
  const { commands } = await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  await editor.locator('main:not([inert])').waitFor();
  for (const name of ['names', 'messages', 'photos', 'letter']) {
    await editor.locator(`nav [data-go="${name}"]`).click();
    await editor.locator('.sample-option:visible input').check();
    if (name === 'photos') {
      await editor.locator('#photo-file').setInputFiles([0, 1, 2].map(i => ({
        name: `photo-${i}.png`, mimeType: 'image/png', buffer: tinyPng(40 * i, 40, 200, 40, 40),
      })));
      await expect(editor.locator('#photo-count')).toContainText('3 of 3');
    }
  }
  await expect(editor.locator('#next')).toHaveText('Add pin');
  await editor.locator('#preview').click();
  await expect(editor.locator('#review .preview-notices')).toHaveCount(0);
  await expect(editor.locator('#continue')).toBeEnabled();
  const scene = editor.frameLocator('#review iframe');
  await expect(scene.locator('#promises p')).toHaveCount(3);
  const promises = await scene.locator('#promises p').allTextContents();
  const closing = await scene.locator('[data-key=closing]').textContent();
  await editor.locator('#edit-again').click();
  await editor.locator('#next').click();
  await expect(editor.locator('#review')).toBeHidden();
  await expect(editor.locator('#gift-lock')).toBeVisible();
  await expect(editor.locator('#next')).toHaveText('Skip to delivery');
  await editor.locator('#previous').click();
  await expect(editor.locator('[name=letter]')).toBeVisible();
  await expect(editor.locator('#next')).toHaveText('Add pin');
  await editor.locator('#next').click();
  await editor.getByRole('button', { name: 'Skip to delivery' }).click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  await expectSingleDelivery(page, 'Email');
  const update = commands.find(c => c.action === 'personalizations.update')!.payload;
  expect(update.data.music).toBeUndefined();
  expect(update.data.promises).toEqual(promises);
  expect(update.data.final_message).toBe(closing);
  expect(update.pin).toBeUndefined();
});

test('Our evening previews the chosen song, keeps it on error and restores Pichola', async ({ page }) => {
  await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  await expect(editor.locator('[data-page=names] #pick-song')).toBeVisible();
  const picker = editor.locator('#song-file');
  const title = editor.locator('#song-name');
  await expect(title).toHaveText('Pichola · Original');
  await editor.locator('#listen').click();
  await expect(editor.locator('#listen')).toHaveAccessibleName('Pause background music');
  await picker.setInputFiles({ name: 'evening.wav', mimeType: 'audio/wav', buffer: await musicTone('wav') });
  await expect(title).toHaveText('evening.mp3');
  await expect(editor.locator('#listen')).toHaveAccessibleName('Play background music');
  await picker.setInputFiles({ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('bad') });
  await expect(editor.locator('#song-error')).toContainText('could not be opened');
  await expect(title).toHaveText('evening.mp3');
  await editor.locator('#listen').click();
  await editor.locator('nav [data-go=messages]').click();
  await editor.locator('[name=message0]').fill('A line inspired by the song');
  await expect(editor.locator('.preview-actions #listen')).toHaveAccessibleName('Pause background music');
  await editor.locator('nav [data-go=letter]').click();
  await editor.locator('#listen').click();
  await expect(editor.locator('#listen')).toHaveAccessibleName('Play background music');
  await editor.locator('#listen').click();
  const previewTrack = async () => {
    await editor.locator('#preview').click();
    const scene = editor.frameLocator('#review iframe');
    await expect(scene.locator('#intro')).toBeVisible();
    return scene.locator('body').evaluate(() => (window as any).sameSky.music);
  };
  expect(await previewTrack()).toMatch(/^blob:/);
  await editor.locator('#edit-again').click();
  await expect(editor.locator('#listen')).toHaveAccessibleName('Play background music');
  await editor.locator('nav [data-go=names]').click();
  await editor.locator('#original-song').click();
  await expect(title).toHaveText('Pichola · Original');
  await expect(editor.locator('#song-error')).toBeEmpty();
  await expect.poll(async () => (await savedDraft(page, 'our-evening'))?.fileSizes).toEqual([]);
  expect(await previewTrack()).toBe('assets/Pichola.mp3');
});

test('Our evening keeps the three photo slots with their text through a guest draft and private checkout', async ({ page }) => {
  const { commands, uploadedFiles } = await setup(page, { template: 'our-evening' });
  const editor = page.frameLocator('iframe[title="Personalise Our evening"]');
  const tab = (name: string) => editor.locator(`nav [data-go="${name}"]`).click();
  const samples = () => editor.locator('.sample-option:visible input');
  await editor.locator('#song-file').setInputFiles({ name: 'ours.wav', mimeType: 'audio/wav', buffer: await musicTone('wav') });
  await expect(editor.locator('#song-name')).toHaveText('ours.mp3');
  await editor.locator('[name=to]').fill('Ari');
  await samples().check();
  await expect(editor.locator('[name=to]')).toHaveValue('Ari');
  await expect(editor.locator('[name=from]')).toHaveValue('Arnav');
  await tab('messages');
  const times = ['6:07 pm', '6:08 pm', '6:09 pm', '6:11 pm', '6:12 pm'];
  await expect(editor.locator('#timeline time')).toHaveText(times);
  await expect(editor.locator('#timeline input')).toHaveCount(0);
  await expect(editor.locator('#messages small')).toHaveText(times);
  const firstMessage = editor.locator('[name=message0]');
  await firstMessage.fill('Your laugh');
  await editor.getByRole('checkbox', { name: 'Use sample messages', exact: true }).check();
  await expect(firstMessage).toHaveValue('Your laugh');
  await expect(editor.locator('[name=message1]')).not.toHaveValue('');
  for (const name of ['letter', 'photos']) {
    await tab(name);
    await samples().check();
  }
  const images = [0,1,2].map(i => ({ name: `photo-${i}.png`, mimeType: 'image/png', buffer: tinyPng(40 * i, 40, 200, 40, 40) }));
  const picker = editor.locator('#photo-file');
  await picker.setInputFiles(images.slice(0, 2));
  await expect(editor.locator('#photo-count')).toContainText('Add 1 more');
  await editor.locator('#preview').click();
  await expect(editor.locator('#continue')).toBeEnabled();
  await expect(editor.frameLocator('#review iframe').locator('#intro [data-key=to]')).toHaveText('Ari');
  await editor.locator('#edit-again').click();
  await expect(editor.locator('[data-page=photos] #field-error')).toContainText('slot 3');
  await expect(editor.locator('.photo-add').nth(2)).toBeFocused();
  await picker.setInputFiles(images.slice(2));
  await expect(editor.locator('#photo-count')).toContainText('3 of 3');
  await editor.locator('.photo-thumb').first().click();
  await editor.locator('[name=title0]').fill('Our trip');
  await editor.locator('[name=note0]').fill('On the train.');
  await editor.locator('#move-right').click();
  await tab('letter');
  await editor.getByRole('button', { name: 'Edit the ending' }).click();
  await editor.locator('[name=promise1]').fill('I’ll call you after dinner.');
  await editor.locator('[name=closing]').fill('See you on Sunday.');
  await editor.getByRole('button', { name: 'Add pin', exact: true }).click();
  await enterEveningPin(editor.locator('#gift-lock'), '0620');
  await expect.poll(async () => (await savedDraft(page, 'our-evening'))?.fileSizes.length).toBe(4);
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  expect((await savedDraft(page, 'our-evening'))?.pin).toBe('');
  await page.reload();
  await expect(editor.locator('#song-name')).toHaveText('ours.mp3');
  await tab('photos');
  await expect(editor.locator('[name=title1]')).toHaveValue('Our trip');
  await samples().uncheck();
  await expect(editor.locator('[name=title0]')).toHaveValue('');
  await expect(editor.locator('[name=note1]')).toHaveValue('On the train.');
  await samples().check();
  await tab('letter');
  await editor.locator('#next').click();
  await expect(editor.locator('.pin-dots .filled')).toHaveCount(0);
  await expect(editor.locator('#saved')).toBeHidden();
  await expect(editor.locator('#access-status')).toHaveText('Without a PIN, anyone with the link can open your gift.');
  await expect(editor.locator('[data-page=secure]')).not.toHaveClass(/locked/);
  await enterEveningPin(editor.locator('#gift-lock'), '0620');
  await expect(editor.locator('[data-page=secure]')).toHaveClass(/locked/);
  await expect(editor.locator('#access-status')).toContainText('Share your PIN separately');
  await expect(editor.locator('#next')).toHaveText('Continue to delivery');
  await editor.locator('#next').click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  expect(uploadedFiles).toHaveLength(4);
  expect(uploadedFiles[3].type).toBe('audio/mpeg');
  expect(startsWithMp3Frame(uploadedFiles[3].bytes)).toBe(true);
  const update = commands.find(c => c.action === 'personalizations.update')!.payload;
  expect(update.data.promises).toEqual(['I’ll make time to hear about your day.', 'I’ll call you after dinner.', 'And when I see the moon, I’ll think of you.']);
  expect(update.data.final_message).toBe('See you on Sunday.');
  expect(update.pin).toBe('0620');
  expect(update.data.pin).toBeUndefined();
  expect(update.data.photos).toHaveLength(3);
  expect(update.data.music).toEqual(['1a2463c7-2134-4bfa-b479-000000000004']);
  expect(update.data.captions[1]).toBe('Our trip');
  expect(update.data.notes[1]).toBe('On the train.');
  expect(update.data.messages[0]).toBe('Your laugh');
  expect(update.data.times).toEqual(['18:07','18:08','18:09','18:11','18:12']);
  expect(commands.some(c => c.action === 'personalizations.lock')).toBe(true);

  await page.goto('/gifts/our-evening');
  await page.getByRole('link', { name: 'Personalise this gift', exact: true }).click();
  await expect(editor.locator('[name=to]')).toHaveValue('');
  await expect(editor.locator('[name=from]')).toHaveValue('');
  await tab('photos');
  await expect(editor.locator('#photo-count')).toContainText('0 of 3');
  expect(commands.filter(c => c.action === 'checkout.create')).toHaveLength(1);
});

test('Miles Apart restores a mixed album, keeps the first five and previews the selected music and words', async ({ page, isMobile }) => {
  const { commands, uploadedFiles } = await setup(page, { template: 'miles-apart' });
  const editor = page.frameLocator('iframe[title="Personalise Miles Apart"]');
  const next = editor.locator('#next');
  const samples = editor.locator('.page:visible .sample-option input');
  await editor.locator('[name=to]').fill('River');
  await samples.check();
  await editor.locator('[name=daysUntil]').fill('0');
  await expect(editor.locator('.counter')).toContainText('Today');
  const listen = editor.locator('#listen');
  const tone = await musicTone('wav');
  for (const name of ['tune.wav', 'replacement.wav']) {
    const picker = page.waitForEvent('filechooser');
    await editor.locator('#pick-song').click();
    await (await picker).setFiles({ name, mimeType: 'audio/wav', buffer: tone });
    await expect(editor.locator('#song-name')).toHaveText(name.replace('.wav', '.mp3'));
    await expect(listen).toHaveAccessibleName('Pause background music');
  }
  await listen.click();
  await expect(listen).toHaveAccessibleName('Play background music');
  await listen.click();
  await expect(listen).toHaveAccessibleName('Pause background music');
  await editor.locator('#original-song').click();
  await expect(listen).toHaveAccessibleName('Play background music');
  await expect(editor.locator('#song-name')).toHaveText('Original piano');
  if (isMobile) {
    await editor.locator('#fold').click();
    await expect(editor.locator('#fold')).toHaveAttribute('aria-expanded','false');
    await editor.locator('#fold').click();
  }
  await next.click();
  await expect(editor.locator('[name=heading], [name=finalMessage], [data-go=advanced]')).toHaveCount(0);
  await expect(editor.locator('.chat .line')).toHaveText('One day closer to that very long hug. ♡');
  await editor.locator('#attachment-file').setInputFiles({ name: 'surprise.png', mimeType: 'image/png', buffer: tinyPng() });
  await expect(editor.locator('#attachment-name')).toHaveText('surprise.png');
  await next.click();
  await next.click();
  await expect(editor.locator('#field-error')).toContainText('at least 3');
  await editor.getByRole('button', { name: 'Add illustration', exact: true }).click();
  await editor.locator('#art-picks button').first().click();
  await editor.locator('[name=title0]').fill('Our day');
  await editor.locator('[name=note0]').fill('The very first time');
  await editor.locator('#photo-file').setInputFiles([30,60,90,120,150].map(red => ({
    name: 'photo-' + red + '.png', mimeType: 'image/png', buffer: tinyPng(red, 20, 50, 40, 40),
  })));
  await expect(editor.locator('#photo-status')).toContainText('Skipped 1');
  await samples.check();
  await editor.locator('.photo-thumb').first().click();
  await editor.locator('#move-right').click();
  await next.click();
  await expect(editor.locator('nav [data-go=plans]')).toHaveAttribute('aria-current', 'step');
  const plans = editor.locator('#vows textarea');
  await expect(plans).toHaveCount(5);
  const defaults = await plans.evaluateAll(inputs => inputs.map(input => (input as HTMLTextAreaElement).value));
  expect(defaults.every(line => line.trim())).toBeTruthy();
  await expect(editor.locator('#add-plan')).toBeHidden();
  await plans.nth(2).fill('Dance in the rain');
  await editor.getByRole('button', { name: 'Remove plan 2' }).click();
  await expect(plans.nth(1)).toHaveValue('Dance in the rain');
  await editor.locator('#add-plan').click();
  await expect(plans.nth(4)).toBeFocused();
  await next.click();
  await expect(plans.nth(4)).toHaveAttribute('aria-invalid', 'true');
  await plans.nth(4).fill('Walk home');
  await editor.getByRole('button', { name: 'Remove plan 3' }).click();
  await next.click();
  await samples.check();
  await expect.poll(async () => (await savedDraft(page, 'miles-apart'))?.photos[1]).toBe('art:date');
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  await page.reload();
  await expect(editor.locator('[name=to]')).toHaveValue('River');
  await editor.locator('#preview').click();
  const scene = editor.frameLocator('#review iframe');
  await expect(scene.locator('h1')).toHaveText('I Miss You');
  const gift = await scene.locator('h1').evaluate(() => (window as any).gift);
  expect(gift.memories).toHaveLength(5);
  expect(gift.memories[1]).toMatchObject({ title: 'Our day', note: 'The very first time', scene: 'date' });
  expect(gift.promises).toEqual([defaults[0], 'Dance in the rain', defaults[4], 'Walk home']);
  expect(gift.lastBubble).toBe('One day closer to that very long hug. ♡');
  expect(gift.ticket).toMatch(/^blob:/);
  expect(gift.music).toBe('');
  await editor.locator('#edit-again').click();
  await editor.locator('[data-go=plans]').click();
  await expect(plans).toHaveCount(4);
  for (let i = 4; i >= 2; i--) await editor.getByRole('button', { name: 'Remove plan ' + i }).click();
  await expect(editor.locator('#vows button:visible')).toHaveCount(0);
  await editor.locator('#preview').click();
  await expect(scene.locator('h1')).toHaveText('I Miss You');
  expect(await scene.locator('h1').evaluate(() => (window as any).gift.promises)).toEqual([defaults[0]]);
  await editor.locator('#continue').click();
  await expect(editor.locator('#gift-lock')).toBeVisible();
  await next.click();
  await expect(page.getByRole('group', { name: 'Delivery methods' })).toBeVisible();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /Pay ₹69 securely/ }).click();
  await expect(paymentConfirmed(page)).toBeVisible();
  const data = commands.find(c => c.action === 'personalizations.update')!.payload.data;
  expect(data.promises).toEqual([defaults[0]]);
  expect(data.heading).toBe(gift.heading);
  expect(data.final_message).toBe(gift.lastBubble);
  expect(data.album).toEqual(['upload', 'date', 'upload', 'upload', 'upload']);
  expect(data.captions[1]).toBe('Our day');
  expect(data.photos).toHaveLength(4);
  expect(uploadedFiles.map(file => file.type)).toEqual([...Array(4).fill('image/jpeg'), 'image/png']);
  expect(commands.some(c => c.action === 'personalizations.lock')).toBe(true);
});

test('Miles Apart shows only selected pictures in the album and adds illustrations separately', async ({ page }) => {
  await setup(page, { template: 'miles-apart' });
  const editor = page.frameLocator('iframe[title="Personalise Miles Apart"]');
  const addArt = editor.getByRole('button', { name: 'Add illustration', exact: true });
  const picker = editor.getByRole('dialog', { name: 'Add an illustration' });
  const album = editor.getByRole('group', { name: 'In your gift' });
  const thumbs = album.getByRole('button');
  await editor.locator('[data-go=photos]').click();
  await expect(editor.locator('#art-picks')).toBeHidden();
  await expect(editor.locator('#photo-count')).toHaveText('0 of 3 photos added · Add 3 more to continue');
  await expect(album.locator('.empty-photo')).toHaveText(['1', '2', '3']);
  await editor.locator('#photo-file').setInputFiles([10, 90, 170].map(red => ({
    name: red + '.png', mimeType: 'image/png', buffer: tinyPng(red, 30, 70, 64, 60),
  })));
  await expect(thumbs).toHaveCount(3);
  await expect(editor.locator('#photo-count')).toHaveText('3 of 5 added');
  const card = editor.locator('#moment .memory');
  await expect(card).toHaveText('[Your caption]');
  await editor.locator('#flip').click();
  await expect(card).toHaveText('[Your note]');
  await editor.locator('[name=title0]').fill('Morning coffee');
  await expect(card).toHaveText('Morning coffee');
  const samples = editor.getByRole('checkbox', { name: 'Use sample captions and notes' });
  await samples.check();
  await expect(card).toHaveText('Morning coffee');
  await editor.locator('#flip').click();
  await expect(card).toHaveText(await editor.locator('[name=note0]').inputValue());
  await samples.uncheck();
  await expect(card).toHaveText('[Your note]');
  const uploads = await album.locator('img').evaluateAll(images => images.map(img => img.getAttribute('src')));
  await addArt.click();
  await expect(picker.getByRole('button', { name: /^Add illustration/ })).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(thumbs).toHaveCount(3);
  await addArt.click();
  await picker.getByRole('button', { name: /Our first date/ }).click();
  await expect(picker).toBeHidden();
  await expect(thumbs).toHaveCount(4);
  await expect(thumbs.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(editor.locator('#order-tip')).toHaveText('Illustration 4');
  await expect(editor.locator('#photo-count')).toHaveText('4 of 5 added');
  await addArt.click();
  await expect(picker.getByRole('button', { name: /Our first date/ })).toBeDisabled();
  await picker.getByRole('button', { name: 'Close illustrations' }).click();
  await editor.getByRole('button', { name: 'Remove illustration 4' }).click();
  await expect(thumbs).toHaveCount(3);
  expect(await album.locator('img').evaluateAll(images => images.map(img => img.getAttribute('src')))).toEqual(uploads);
  await expect(editor.locator('#photo-count')).toHaveText('3 of 5 added');
});

test('Miles Apart fills the tapped box and keeps the other boxes available', async ({ page }) => {
  await setup(page, { template: 'miles-apart' });
  const editor = page.frameLocator('iframe[title="Personalise Miles Apart"]');
  await editor.locator('[data-go=photos]').click();
  const boxes = editor.locator('.picks > button');
  const fill = async (slot: number, reds: number[]) => {
    const picker = page.waitForEvent('filechooser');
    await editor.getByRole('button', { name: 'Add photo ' + slot, exact: true }).click();
    await (await picker).setFiles(reds.map(red => ({
      name: red + '.png', mimeType: 'image/png', buffer: tinyPng(red, 20, 50, 80, 40),
    })));
    await expect(boxes.nth(slot - 1).locator('img')).toBeVisible();
  };
  await fill(3, [180]);
  await expect(editor.locator('#order-tip')).toHaveText('Photo 3');
  await expect(editor.locator('.empty-photo')).toHaveText(['1', '2']);
  await editor.locator('[name=title0]').fill('Last one');
  await fill(1, [10, 90]);
  await expect(editor.locator('.empty-photo')).toHaveCount(0);
  await expect(editor.locator('[name=title2]')).toHaveValue('Last one');
  await boxes.nth(1).click();
  await editor.locator('#restore-photo').click();
  await expect(editor.locator('.empty-photo')).toHaveText('2');
  await expect(editor.locator('#photo-count')).toContainText('Add 1 more to continue');
  await fill(2, [80]);
  await expect(editor.locator('[name=title2]')).toHaveValue('Last one');
  await expect(editor.locator('.picks img')).toHaveCount(3);
});

test('Miles Apart skips broken photos and keeps replaced pictures with their words after a move and reload', async ({ page }) => {
  await setup(page, { template: 'miles-apart' });
  const editor = page.frameLocator('iframe[title="Personalise Miles Apart"]');
  const photos = editor.locator('.photo-thumb');
  const choose = async (button: string, files: { name: string; mimeType: string; buffer: Buffer }[]) => {
    const picker = page.waitForEvent('filechooser');
    await editor.locator(button).click();
    await (await picker).setFiles(files);
  };
  const good = [20, 50, 80, 110, 140, 200].map(red => ({
    name: red + '.png', mimeType: 'image/png', buffer: tinyPng(red, 20, 50, 80, 40),
  }));
  const bad = { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') };
  await editor.locator('[data-go=photos]').click();
  await choose('#pick', [bad, ...good.slice(0, 5)]);
  await expect(photos).toHaveCount(5);
  await expect(editor.locator('#photo-status')).toHaveText('5 photos added. Skipped 1 unreadable file.');
  await expect(editor.locator('#pick')).toBeDisabled();
  await photos.nth(2).click();
  await editor.locator('[name=title2]').fill('Our trip');
  await editor.locator('[name=note2]').fill('The train home');
  const first = await photos.nth(2).locator('img').getAttribute('src');
  await choose('#replace-photo', [bad]);
  await expect(editor.locator('#replace-photo')).toBeEnabled();
  await expect(editor.locator('#photo-status')).toContainText('Your original photo is still here');
  await expect(photos.nth(2).locator('img')).toHaveAttribute('src', first!);
  await choose('#replace-photo', [good[5]]);
  await expect(photos.nth(2).locator('img')).not.toHaveAttribute('src', first!);
  await editor.locator('#move-left').click();
  await expect(editor.locator('[name=title1]')).toHaveValue('Our trip');
  await expect(editor.locator('[name=note1]')).toHaveValue('The train home');
  await photos.nth(3).click();
  await editor.locator('#restore-photo').click();
  await expect(photos).toHaveCount(4);
  await expect(editor.locator('#pick')).toBeEnabled();
  await choose('#pick', [good[3]]);
  await expect(photos).toHaveCount(5);
  await expect.poll(async () => (await savedDraft(page, 'miles-apart'))?.fileSizes.length).toBe(5);
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  await page.reload();
  await editor.locator('[data-go=photos]').click();
  await photos.nth(1).click();
  await expect(editor.locator('#moment .memory')).toContainText('Our trip');
  await editor.locator('#flip').click();
  await expect(editor.locator('#moment .memory')).toContainText('The train home');
  await editor.locator('#preview').click();
  const scene = editor.frameLocator('#review iframe');
  await expect(scene.locator('h1')).toHaveText('I Miss You');
  const red = await scene.locator('h1').evaluate(async () => {
    const img = new Image();
    img.src = (window as any).gift.memories[1].photo;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(5, 5, 1, 1).data[0];
  });
  expect(Math.abs(red - 200)).toBeLessThan(5);
});

test('Birthday Book guides the buyer back to unfinished captions and notes without losing edits', async ({ page }) => {
  await setup(page, { template: 'birthday-book' });
  const editor = page.frameLocator('iframe[title="Personalise Birthday Book"]');
  const next = editor.locator('#next');
  const live = editor.frameLocator('#book-stage iframe');
  const samples = editor.locator('.page:visible .sample-option input');
  const photos = Array.from({ length: 8 }, (_, i) => ({
    name: 'photo-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(i * 29, 35, 90, 80, 40),
  }));
  await samples.check();
  const cover = page.waitForEvent('filechooser');
  await live.locator('.collage .first').click();
  await (await cover).setFiles(photos.slice(0, 2));
  await expect(editor.locator('#covers img')).toHaveCount(2);
  await next.click();
  await samples.check();
  await next.click();
  const album = page.waitForEvent('filechooser');
  await next.click();
  await (await album).setFiles(photos.slice(2));
  await editor.locator('[name=title0]').fill('Our first trip');
  await next.click();
  await expect(editor.locator('[name=title1]')).toBeFocused();
  await editor.locator('#preview').click();
  await expect(editor.locator('#continue')).toHaveText('Finish editing');
  await editor.locator('#continue').click();
  await expect(editor.locator('[name=title1]')).toHaveAttribute('aria-invalid', 'true');
  await expect(live.locator('.card').first()).toContainText('[Caption 2]');
  await samples.check();
  await next.click();
  await editor.locator('[name=note0]').fill('Your smile');
  await next.click();
  await expect(editor.locator('[name=note1]')).toBeFocused();
  await editor.locator('#previous').click();
  await expect(live.locator('.reason')).toHaveText('Your smile');
  await editor.locator('[data-go=secure]').click();
  await next.click();
  await expect(editor.locator('[name=note1]')).toHaveAttribute('aria-invalid', 'true');
  await expect(live.locator('.env').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await samples.check();
  await next.click();
  await samples.check();
  await editor.locator('#preview').click();
  await expect(editor.locator('#draft-label')).toBeHidden();
  await expect(editor.locator('#continue')).toHaveText('Secure your gift');
  await editor.locator('#edit-again').click();
  await editor.locator('[data-go=photos]').click();
  await expect(editor.locator('[name=title0]')).toHaveValue('Our first trip');
});

for (const template of ['birthday-book', 'make-some-wishes', 'missing-you-oclock'] as const) {
  test(storyTitles[template] + ' keeps its own fields, media order and private draft', async ({ page, isMobile }) => {
    await setup(page, { template });
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const next = editor.locator('#next');
    const samples = editor.locator('.page:visible .sample-option input');
    const book = template === 'birthday-book';
    const clock = template === 'missing-you-oclock';
    const images = Array.from({ length: 7 }, (_, i) => ({
      name: 'photo-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(i * 35, 40, 160, 40, 40),
    }));
    await next.click();
    await expect(editor.locator('#field-error')).toBeVisible();
    await editor.locator('[name=to]').fill('Ira');
    await samples.check();
    await expect(editor.locator('[name=to]')).toHaveValue('Ira');
    if (isMobile) {
      await editor.locator('#fold').click();
      await expect(editor.locator('#fold')).toHaveAttribute('aria-expanded','false');
      await editor.locator('#fold').click();
    }
    if (book || clock) {
      await editor.locator('#song-file').setInputFiles({ name: 'sample.wav', mimeType: 'audio/wav', buffer: await musicTone('wav') });
      await editor.locator('#original-song').click();
      await expect(editor.locator('#song-name')).toHaveText('Original music');
    } else await expect(editor.locator('#pick-song')).toBeHidden();
    await next.click();
    const live = editor.frameLocator('#book-stage iframe');
    const chapter = editor.frameLocator('#review iframe');
    if (book) {
      await expect(editor.locator('#field-error')).toContainText('cover');
      await expect(live.locator('.name')).toContainText('Ira');
      await editor.locator('#cover-file').setInputFiles(images.slice(0, 3));
      await expect(editor.locator('#cover-status')).toContainText('Skipped 1');
      await expect(live.locator('.teddy')).toBeVisible();
      const before = await live.locator('.first img').getAttribute('src');
      await editor.locator('#crop-cover').click();
      await editor.locator('#crop input').fill('1.5');
      await editor.locator('#crop canvas').press('ArrowLeft');
      await editor.locator('#crop .main').click();
      await expect(live.locator('.first img')).not.toHaveAttribute('src', before!);
      await editor.locator('#see-present').click();
      await expect(live.locator('.package-photo')).toContainText('That smile. My favourite.');
      await next.click();
      await editor.locator('[name=opening]').fill('For your birthday');
      await expect(live.locator('.note')).toContainText('For your birthday');
      await next.click();
      await expect(editor.locator('#album-count')).toContainText('0 of 6');
    }
    if (!clock) {
      if (!book) {
        await next.click();
        await expect(editor.locator('#field-error')).toContainText('at least 3');
      }
      const size = book ? 6 : 5;
      await editor.locator('#photo-file').setInputFiles(images.slice(0, size + 1));
      await expect(editor.locator('#photo-status')).toContainText('Skipped 1');
      await expect(editor.locator('#album button')).toHaveCount(size);
      await editor.locator('#album button').first().click();
      if (book) {
        await editor.locator('#inspect').click();
        await expect(editor.locator('#draft-label')).toBeVisible();
        await expect(chapter.locator('.card').first()).toContainText('[Caption 1]');
        await editor.locator('#edit-again').click();
        await next.click();
        await expect(editor.locator('#field-error')).toContainText('caption');
      }
      await editor.locator('[name=title0]').fill('First memory');
      if (book) await samples.check();
      await expect.poll(async () => (await savedDraft(page, template))?.photos.length).toBe(book ? 8 : 5);
      const original = (await savedDraft(page, template))!.photos;
      await editor.locator('#move-right').click();
      const offset = book ? 2 : 0;
      const expected = [...original];
      expected.splice(offset, 2, original[offset + 1], original[offset]);
      await expect.poll(async () => (await savedDraft(page, template))!.photos).toEqual(expected);
      if (book) await next.click();
      else await editor.locator('#skip-captions').click();
      if (book) {
        await editor.locator('#choices button').nth(2).click();
        await editor.locator('[name=note2]').fill('Window seat');
        await expect(live.locator('.reason')).toContainText('Window seat');
        await live.locator('.env').nth(5).click();
        await expect(editor.locator('[name=note5]')).toBeFocused();
        await editor.locator('[name=note5]').fill('Envelope six');
        await expect(live.locator('.reason')).toContainText('Envelope six');
        await editor.locator('#inspect').click();
        await expect(chapter.locator('.reason')).toContainText('Envelope six');
        await editor.locator('#edit-again').click();
        await expect(editor.locator('[name=note5]')).toBeVisible();
        await samples.check();
        await next.click();
        await editor.locator('[name=letter]').fill('My birthday letter');
        await expect(live.locator('.letter div')).toHaveText('My birthday letter');
        await editor.locator('#inspect').click();
        await expect(chapter.locator('.letter div')).toHaveText('My birthday letter');
        await editor.locator('#edit-again').click();
      } else await samples.check();
      await next.click();
    }
    await editor.locator('.pin-keys [value="4"]').click();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await expect.poll(async () => (await savedDraft(page, template))?.pin).toBe('');
    await page.reload();
    await expect(editor.locator('[name=to]')).toHaveValue('Ira');
    await editor.locator('#preview').click();
    const scene = editor.frameLocator('#review iframe');
    await expect(scene.locator(clock ? '#start' : book ? '.ribbon' : '#openMail')).toBeVisible();
    const gift = await scene.locator('body').evaluate(() => (window as any).storySample);
    expect(gift.recipientName || gift.recipient).toBe('Ira');
    if (!clock) expect(gift.memories[1].caption).toBe('First memory');
    if (book) {
      expect(gift.reasons[2]).toBe('Window seat');
      expect(gift.reasons[5]).toBe('Envelope six');
      expect(gift.note).toBe('For your birthday');
      expect(gift.portrait).not.toEqual(gift.memories[0].photo);
      expect(gift.secondCover).toMatch(/^blob:/);
    }
    await editor.locator('#continue').click();
    await expect(next).toContainText('Skip to delivery');
    await next.click();
    await expect(page.getByRole('group', { name: 'Delivery methods' })).toBeVisible();
  });
}

for (const template of ['boyfriend-board-exam', 'girlfriend-board-exam'] as const) {
  const girlfriend = template === 'girlfriend-board-exam';
  const recipient = girlfriend ? 'Maya' : 'Dev';
  const sender = girlfriend ? 'Dev' : 'Maya';
  const closing = girlfriend
    ? 'My turn now. If I met you all over again, would I still fall for you?\nEvery single time.'
    : 'My turn now. Who would I choose all over again?\nYou. Every single time.';

  test(storyTitles[template] + ' makes a five-question gift with only two typed names', async ({page, isMobile}) => {
    await setup(page, { template });
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const next = editor.locator('#next');
    await editor.locator('[name=to]').fill(recipient);
    await editor.locator('[name=from]').fill(sender);
    await expect(editor.locator('[data-page=names]')).toContainText(girlfriend ? 'Her name' : 'His name');
    await editor.getByRole('button', { name: 'Background music', exact: true }).click();
    await expect(editor.locator('#pick-song')).toBeVisible();
    await editor.getByRole('button', { name: 'Done', exact: true }).click();
    await next.click();
    await next.click();
    await expect(editor.locator('#field-error')).toContainText(girlfriend ? 'she should pick' : 'he should pick');
    await expect(editor.locator('.cue')).toContainText(recipient);
    await expect(editor.locator('#question')).toContainText(girlfriend ? 'make you laugh' : 'smile the fastest');
    const layout = await editor.locator('[data-mode=play]').evaluate(card => {
      const {height, width} = card.getBoundingClientRect();
      const intro = card.querySelector('.intro')!.getBoundingClientRect();
      const answers = card.querySelector('.answers')!.getBoundingClientRect();
      return {portrait: height > width, stacked: answers.top >= intro.bottom};
    });
    expect(layout).toEqual({portrait: true, stacked: true});
    const picks = [2, 1, 3, 0, 1];
    const expected = [];
    for (const i of picks) {
      const option = editor.locator('.option').nth(i);
      const text = await option.evaluate(el => el.childNodes[1].textContent);
      if (isMobile) await option.tap();
      else await option.click();
      await expect(option).toHaveAttribute('aria-pressed', 'true');
      expected.push({ question: await editor.locator('#question').innerText(), text });
      await next.click();
    }
    await expect(editor.locator('.selected li')).toHaveCount(5);
    await next.click();
    await expect(editor.locator('[name=closing_note], [data-go=letter]')).toHaveCount(0);
    await editor.locator('.pin-keys [value="7"]').click();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await expect.poll(async () => (await savedDraft(page, template))?.pin).toBe('');
    await page.reload();
    await expect(editor.locator('[name=to]')).toHaveValue(recipient);
    await editor.locator('#preview').click();
    const frame = editor.locator('#review iframe');
    const gift = frame.contentFrame();
    const data = await frame.evaluate(el => (el as any).storyData);
    expect(data.senderName).toBe(sender);
    expect(data.letter).toContain('hug');
    expect(data.questions).toHaveLength(5);
    expect(new Set(data.questions.map((q: any) => q.dare)).size).toBe(5);
    await gift.locator('#open').click();
    await gift.locator('#start').click();
    for (const [i, pick] of picks.entries()) {
      const q = data.questions[i];
      expect(q.question).toBe(expected[i].question);
      expect(q.choices[pick]).toBe(expected[i].text);
      expect(q.answer).toBe('ABCD'[pick]);
      await gift.locator('#answers button').nth(i ? pick : 0).click();
      await expect(gift.locator('#reply')).toHaveText(i ? q.reaction : q.dare);
      await gift.locator('#next').click();
    }
    await expect(gift.locator('#score')).toHaveText('4/5');
    await expect(gift.locator('#closing')).toHaveText(closing);
    await editor.locator('#continue').click();
    await expect(next).toHaveText('Skip to delivery');
    await next.click();
    await expect(page.getByRole('group', { name: 'Delivery methods' })).toBeVisible();
  });

  test(storyTitles[template] + ' swaps whole questions and restores an inside joke with a stable answer', async ({page}) => {
    await setup(page, { template });
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const next = editor.locator('#next');
    await editor.locator('[name=to]').fill(recipient);
    await editor.locator('[name=from]').fill(sender);
    await next.click();
    const prompt = editor.locator('#question');
    const first = await prompt.innerText();
    await editor.locator('.option').first().click();
    await expect(editor.locator('.reveal label').first()).toContainText(girlfriend ? 'If she gets it right' : 'If he gets it right');
    const original = await editor.locator('[name=reaction]').inputValue();
    await editor.locator('.option').last().click();
    await expect(editor.locator('[name=reaction]')).not.toHaveValue(original);
    await editor.getByText('Swap question').click();
    await expect(prompt).not.toHaveText(first);
    await expect(editor.locator('.option[aria-pressed=true]')).toHaveCount(0);
    await editor.getByText('Undo swap').click();
    await expect(prompt).toHaveText(first);
    await expect(editor.locator('.option').last()).toHaveAttribute('aria-pressed', 'true');
    await editor.locator('.ready').click();
    await editor.locator('.add button').last().click();
    await editor.locator('[name=prompt]').fill('Where did we get lost?');
    await editor.locator('[name=right]').fill('The library');
    await editor.locator('[name=guess0]').fill('the library');
    await next.click();
    await expect(editor.locator('#field-error')).toContainText('different');
    await editor.locator('[name=guess0]').fill('The park');
    await editor.locator('.more').click();
    await editor.locator('[name=guess1]').fill('The supermarket');
    await editor.locator('.reveal summary').click();
    await editor.locator('[name=reaction]').fill('We took the long way home.');
    await editor.locator('[name=dare]').fill('Draw me a map.');
    await next.click();
    await editor.locator('.remove').first().click();
    await editor.locator('.undo').click();
    await expect(editor.locator('.selected li')).toHaveCount(2);
    await editor.locator('nav [data-go=names]').click();
    await expect(editor.locator('[name=letter], [data-page=names] summary')).toHaveCount(0);
    await editor.locator('#preview').click();
    const frame = editor.locator('#review iframe');
    const before = await frame.evaluate(el => (el as any).storyData);
    const q = before.questions[1];
    expect(q.choices).toHaveLength(3);
    expect(q.choices['ABC'.indexOf(q.answer)]).toBe('The library');
    expect(q).toMatchObject({ question: 'Where did we get lost?', reaction: 'We took the long way home.', dare: 'Draw me a map.' });
    expect(before.letter).toContain(girlfriend ? 'I made you a little quiz about me.' : 'I have a little challenge for you.');
    expect(before.closingNote).toBe(closing);
    await editor.locator('#edit-again').click();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await page.reload();
    await expect(editor.locator('[name=from]')).toHaveValue(sender);
    await editor.locator('#preview').click();
    expect(await frame.evaluate(el => (el as any).storyData)).toEqual(before);
  });
}

test('Birthday Picnic album accepts batches, drops and recovery at the photo limit', async ({ page }) => {
  await setup(page, { template: 'birthday-picnic' });
  const editor = page.frameLocator('iframe[title="Personalise Birthday Picnic"]');
  await editor.locator('nav [data-go=photos]').click();
  const pick = editor.getByRole('button', { name: 'Add photos', exact: true });
  const count = editor.locator('#photo-count');
  const thumbs = editor.locator('#album img');
  const file = (i: number) => ({
    name: 'memory-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(i * 20, 80, 100, 48, 48),
  });
  await expect(count).toContainText('0 of 8');
  const choose = page.waitForEvent('filechooser');
  await pick.press('Enter');
  await (await choose).setFiles([file(1), file(2)]);
  await expect(thumbs).toHaveCount(2);
  const original = await thumbs.first().getAttribute('src');
  const cancel = page.waitForEvent('filechooser');
  await editor.locator('#replace-photo').click();
  await (await cancel).setFiles([]);
  await thumbs.first().evaluate((target, bytes) => {
    const files = new DataTransfer();
    files.items.add(new File([new Uint8Array(bytes)], 'three.png', { type:'image/png' }));
    for (const type of ['dragover', 'drop'])
      target.dispatchEvent(new DragEvent(type, { dataTransfer:files, bubbles:true, cancelable:true }));
  }, [...file(3).buffer]);
  await expect(count).toContainText('3 of 8');
  await expect(thumbs.first()).toHaveAttribute('src', original!);
  const more = page.waitForEvent('filechooser');
  await pick.click();
  await (await more).setFiles([4, 5, 6, 7, 8, 9].map(file));
  await expect(thumbs).toHaveCount(8);
  await expect(editor.locator('#photo-status')).toContainText('Skipped 1');
  await expect(pick).toBeHidden();
  await editor.locator('#restore-photo').click();
  await expect(count).toContainText('7 of 8');
  await expect(pick).toBeEnabled();
  await expect(editor.locator('#photo-status')).toBeEmpty();
});

test('Birthday Picnic lets the sender upload from a camera slot and mix optional photos and illustrations', async ({ page }) => {
  await setup(page, { template: 'birthday-picnic' });
  const editor = page.frameLocator('iframe[title="Personalise Birthday Picnic"]');
  const live = editor.frameLocator('.still iframe');
  await editor.locator('nav [data-go=photos]').click();
  await editor.locator('#jump-camera').click();
  const slots = editor.locator('.pose-grid button');
  await expect(slots).toHaveCount(4);
  const picker = editor.locator('.pose-picker');
  for (let i = 0; i < 4; i++) {
    await slots.nth(i).click();
    await expect(picker).toBeVisible();
    await expect(picker.locator('h2')).toHaveText('Choose pose ' + (i+1));
    await expect(picker.locator('.pose-artwork button')).toHaveCount(4);
    await expect(picker.locator('.pose-upload')).toBeVisible();
    if (i !== 3) await page.keyboard.press('Escape');
  }
  const slot = slots.last();
  const upload = page.waitForEvent('filechooser');
  await picker.locator('.pose-upload').click();
  await (await upload).setFiles({ name: 'starlight.png', mimeType: 'image/png', buffer: tinyPng(38, 95, 160, 64, 48) });
  await expect(slot).toHaveAttribute('aria-label', /Photo 1/);
  const original = await editor.locator('#album img').getAttribute('src');
  await expect(live.locator('#souvenir img')).toHaveAttribute('src', original!);
  await editor.locator('#album button').click();
  await editor.locator('#crop-photo').click();
  await editor.locator('#crop input').fill('1.7');
  await editor.locator('#crop .actions button').first().click();
  await expect(editor.locator('#album img')).toHaveAttribute('src', original!);
  await editor.locator('#restore-photo').click();
  await expect(slot).toHaveAttribute('aria-label', /Empty/);
  await expect(editor.locator('.pose-count')).toContainText('0 of 4');
  await slots.nth(1).press('Enter');
  await picker.getByRole('button', { name: 'Stargazing' }).click();
  await expect(picker).toBeHidden();
  await expect(slots.nth(1).locator('img')).toHaveAttribute('src', 'assets/pose-3.webp');
  await expect(live.locator('#souvenir img')).toHaveAttribute('src', 'assets/pose-3.webp');
  await editor.locator('#inspect').click();
  const play = editor.frameLocator('#review iframe');
  await expect(play.locator('#choices button')).toHaveCount(1);
  await expect(play.locator('#lens img')).toHaveAttribute('src', 'assets/pose-3.webp');
  await editor.locator('#edit-again').click();
  await slots.nth(1).click();
  await expect(picker.locator('h2')).toHaveText('Edit pose 2');
  await picker.getByRole('button', { name: 'Clear pose' }).click();
  await editor.locator('#inspect').click();
  await expect(play.locator('#choices button')).toHaveCount(4);
});

for (const template of ['make-some-wishes', 'birthday-picnic'] as const) {
  test(storyTitles[template] + ' follows the selected photo, returns to writing and keeps optional extras separate', async ({ page }) => {
    await setup(page, { template });
    const picnic = template === 'birthday-picnic';
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const live = editor.frameLocator('.still iframe');
    const play = editor.frameLocator('#review iframe');
    const scene = editor.locator('#placement');
    const next = editor.locator('#next');
    const samples = editor.locator('.page:visible .sample-option input');
    const front = picnic ? '.pos0 span' : '[data-position=front] .print-caption';
    await editor.locator('[name=to]').fill('Diya');
    await editor.locator('[name=from]').fill('Kabir');
    if (picnic) {
      await expect(editor.locator('[name=birthday_date]')).toHaveCount(0);
      await expect(live.locator('#birthdayDate')).toHaveCount(0);
      await next.click();
      await expect(editor.locator('[name=age]')).toBeFocused();
      await expect(editor.locator('#field-error')).toContainText('age');
    }
    await editor.locator('[name=age]').fill('0');
    await next.click();
    await expect(editor.locator('[name=age]')).toBeFocused();
    await editor.locator('[name=age]').fill('28');
    if (picnic) {
      await expect(live.locator('#candles')).toHaveText('28');
      await expect(live.locator('#cakeTitle')).toHaveText('Birthday cake');
    } else {
      await expect(live.locator('.greeting')).toContainText('Happy 28th birthday');
      await scene.selectOption('final');
      await expect(live.locator('#final h2')).toContainText('28th');
    }
    await next.click();
    await editor.locator('#inspect').click();
    await expect(editor.locator('.draft-label')).toBeVisible();
    await expect(play.locator(picnic ? '#cake' : '#photos')).toBeVisible();
    await editor.locator('#edit-again').click();
    const images = [40, 95, 150].map((red, i) => ({
      name: 'memory-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(red, 75, 130, 90, 48),
    }));
    await editor.locator('#photo-file').setInputFiles(images);
    await editor.locator('#album button').nth(1).click();
    const middle = editor.locator('[name=title1]');
    await middle.fill('A walk at sunset');
    const thumb = editor.locator('#album img').nth(1);
    const before = await thumb.getAttribute('src');
    await editor.locator('#crop-photo').click();
    await editor.locator('#crop input').fill('1.5');
    await editor.locator('#crop canvas').press('ArrowLeft');
    await editor.locator('#crop .main').click();
    await expect(thumb).not.toHaveAttribute('src', before!);
    await expect(middle).toHaveValue('A walk at sunset');
    await expect(editor.locator('[name=title0]')).toHaveValue('');
    await expect(editor.locator('[name=title2]')).toHaveValue('');
    await middle.focus();
    await expect(live.locator(front)).toHaveText('A walk at sunset');
    await editor.locator('#inspect').click();
    await expect(play.locator(front)).toHaveText('A walk at sunset');
    await expect(editor.locator('.draft-label')).not.toContainText('stamp');
    await editor.locator('#edit-again').click();
    await expect(middle).toBeFocused();
    if (picnic) {
      await scene.selectOption('envelope');
      await expect(live.locator('#envelope .postage img')).toHaveAttribute('src', await editor.locator('#album img').nth(1).getAttribute('src') as string);
      await scene.selectOption('print');
      await expect(live.locator('#souvenir .postage')).toBeVisible();
      await editor.locator('#pose-art').click();
      await editor.locator('.pose-options button').nth(2).click();
      await editor.locator('.pose-grid button').nth(1).click();
      await editor.locator('.pose-options button').filter({hasText:'Photo 2'}).click();
      await expect(live.locator('#souvenir img').first()).toHaveAttribute('src', (await thumb.getAttribute('src'))!);
      await editor.locator('#inspect').click();
      await expect(play.locator('#choices button')).toHaveCount(2);
      await expect(play.locator('#choices img').first()).toHaveAttribute('src', 'assets/pose-2.webp');
      await expect(play.locator('#lens img')).toHaveAttribute('src', (await thumb.getAttribute('src'))!);
      await editor.locator('#edit-again').click();
    } else {
      await expect(next).toContainText('Write next caption');
      await next.click();
      await expect(editor.locator('[name=title2]')).toBeFocused();
      await expect(live.locator(front)).toBeEmpty();
      await expect(editor.locator('[name=title2]')).toHaveValue('');
      await editor.locator('#album button').nth(1).click();
    }
    await editor.locator('#move-right').click();
    await expect(editor.locator('[name=title2]')).toHaveValue('A walk at sunset');
    await editor.locator('#replace-photo').click();
    await editor.locator('#photo-file').setInputFiles(images[0]);
    await expect(editor.locator('#photo-status')).toBeEmpty();
    await expect(live.locator(front)).toHaveText('A walk at sunset');
    if (picnic) {
      await expect(editor.locator('.pose-grid button').nth(1)).toHaveAttribute('aria-label', /Photo 3/);
      await next.click();
    } else await editor.locator('#skip-captions').click();
    await samples.check();
    if (picnic) {
      await expect(editor.locator('[data-page=letter] details, [name=sign], [name=ps], [name=caption], [name=ticket_title], [name=ticket_note]')).toHaveCount(0);
      await expect(editor.locator('[data-page=letter] .soundtrack')).toBeVisible();
      await expect(scene.locator('option')).toHaveText(['Letter', 'Final photo']);
    }
    await editor.locator('[name=letter]').fill('Always save me a slice.');
    await expect(live.locator(picnic ? '#bodyText' : '.message')).toHaveText('Always save me a slice.');
    if (picnic) {
      await scene.selectOption('print');
      await expect(live.locator('#souvenir')).toBeVisible();
      await expect(live.locator('#caption')).toBeHidden();
      await expect(live.locator('#ticket, #peek')).toHaveCount(0);
      await editor.locator('#inspect').click();
      await expect(play.locator('#souvenir')).toBeVisible();
      await expect(play.locator('#ticket, #peek')).toHaveCount(0);
      await editor.locator('#edit-again').click();
    }
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await page.reload();
    await expect(editor.locator('[name=age]')).toHaveValue('28');
    await editor.locator('nav [data-go=photos]').click();
    await expect(editor.locator('[name=title0]')).toHaveValue('');
    await expect(editor.locator('[name=title1]')).toHaveValue('');
    if (picnic) await expect(editor.locator('.pose-grid button').nth(1)).toHaveAttribute('aria-label', /Photo 3/);
    await editor.locator('#album button').nth(2).click();
    await expect(live.locator(front)).toHaveText('A walk at sunset');
    await editor.locator('#inspect').click();
    await expect(play.locator(front)).toHaveText('A walk at sunset');
    await editor.locator('#edit-again').click();
    if (!picnic) {
      await next.click();
      await editor.locator('[name=title0]').fill('First');
      await next.click();
      await editor.locator('[name=title1]').fill('Second');
      await expect(next).toContainText('Write a letter');
      await editor.locator('#inspect').click();
      await expect(play.locator('.print-caption')).toHaveText(['First', 'Second', 'A walk at sunset']);
      await editor.locator('#edit-again').click();
    }
    await next.click();
    await expect(editor.locator('[name=letter]')).toHaveValue('Always save me a slice.');
    if (picnic) await expect(editor.locator('[data-page=letter] details')).toHaveCount(0);
    await editor.locator('#preview').click();
    await expect(play.locator(picnic ? '#start' : '#openMail')).toBeVisible();
  });
}

for (const template of ['a-year-together', 'the-rose-i-kept'] as const) {
  test(storyTitles[template] + ' follows a middle story, restores focus and finds an unfinished item', async ({ page }) => {
    await setup(page, { template });
    const year = template === 'a-year-together';
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const still = editor.frameLocator('.still iframe');
    const player = editor.frameLocator('#review iframe');
    const input = (name: string) => editor.locator('[name="' + name + '"]');
    const samples = editor.locator('.page:visible .sample-option input');
    const next = editor.locator('#next');
    const choose = (number: number) => year ? input('stat_values' + (number - 1)) : editor.locator('.reasons button').nth(number - 1);
    const text = (number: number) => input((year ? 'stat_values' : 'reasons') + (number - 1));
    const result = year ? '[data-stat="2"] b' : '#reason';
    const line = year ? '37' : 'You saved me the last slice of mango.';
    const other = year ? '389' : 'We walked all the way home.';
    await input('to').fill('Mina');
    await input('from').fill('Ravi');
    if (year) {
      await input('year').fill('2024');
      await input('days').fill('106');
      await expect(editor.locator('[data-page=names] .soundtrack')).toHaveCount(0);
      await expect(input('track')).toBeHidden();
      await editor.locator('[data-go=song]').click();
      await expect(editor.locator('#placement')).toHaveValue('record');
      await input('track').fill('The last train');
      await input('plays').fill('01');
      await next.click();
      await expect(input('plays')).toBeFocused();
      await expect(editor.locator('#field-error')).toContainText('play count');
      await input('plays').fill('17');
      await expect(still.locator('.p6 h1')).toHaveText('The last train');
      await editor.locator('#inspect').click();
      await expect(player.locator('.p6 h1')).toHaveText('The last train');
      await expect(player.locator('.p6 .hint')).toContainText('17 times');
      await editor.locator('#edit-again').click();
      await expect(input('plays')).toBeFocused();
      await editor.locator('#placement').selectOption('card');
      await expect(still.locator('.summary')).toHaveAttribute('width', '1080');
      await editor.locator('[data-go=names]').first().click();
    } else {
      await input('date').fill('Our first Friday');
      await expect(still.locator('.gilded')).toContainText('Our first Friday');
    }
    await next.click();
    if (year) {
      await expect(editor.locator('[name=intro],[name=day_note],[name^=stat_labels],[name^=stat_notes],[name=closing]')).toHaveCount(0);
      await expect(editor.locator('[name^=stat_values]')).toHaveCount(6);
      await expect(editor.locator('#placement')).toHaveValue('tiles');
      await editor.locator('#placement').selectOption('calendar');
      await expect(still.locator('.p2 .verse')).toContainText('On the other 260 days');
      await editor.locator('#placement').selectOption('intro');
      await expect(still.locator('.p1 .verse')).toContainText('I was looking through our photos');
    }
    if (year) {
      await expect(editor.locator('[data-page=messages] details, [data-page=messages] .positions')).toHaveCount(0);
      await expect(editor.locator('[name^=stat_values]:visible')).toHaveCount(6);
      await expect(editor.locator('[name^=promises]:visible')).toHaveCount(4);
      await text(2).focus();
      await page.keyboard.press('Tab');
      await expect(text(3)).toBeFocused();
    } else await choose(3).press('Enter');
    await text(3).fill(line);
    if (year) await expect(editor.locator('#placement option:checked')).toHaveText('Dates together');
    await expect(still.locator(result)).toHaveText(line);
    await expect(editor.locator('#placement')).toHaveValue(year ? 'tiles' : 'petal');
    await editor.locator('#inspect').click();
    await expect(player.locator(result)).toHaveText(line);
    if (year) {
      await player.locator(result).click();
      await expect(player.locator('#sheet')).toContainText('37 dates together');
      await expect(player.locator('#sheet .verse')).toContainText('went for a walk');
    }
    await expect(editor.locator('.draft-label')).toContainText('Draft');
    await editor.locator('#edit-again').click();
    await expect(text(3)).toBeFocused();
    if (year) {
      await input('promises2').fill('I’ll always save you a window seat.');
      await expect(still.locator('[data-v="2"]')).toHaveText('I’ll always save you a window seat.');
      await expect(editor.locator('#placement option:checked')).toHaveText('Promise 3');
    } else await expect(choose(3)).toHaveAttribute('aria-pressed', 'true');
    await choose(4).click();
    await text(4).fill(other);
    await samples.check();
    await choose(3).click();
    await expect(text(3)).toHaveValue(line);
    await text(3).fill('');
    await choose(1).click();
    await next.click();
    await expect(text(3)).toBeFocused();
    await expect(text(3)).toHaveAttribute('aria-invalid', 'true');
    await text(3).fill(line);
    await editor.locator('#preview').click();
    await expect(player.locator(year ? '#parcel' : '#envelope')).toBeVisible();
    await editor.locator('#edit-again').click();
    await expect(text(3)).toBeFocused();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await page.reload();
    await expect(input('to')).toHaveValue('Mina');
    await editor.locator('[data-go=messages]').click();
    if (year) await expect(input('promises2')).toHaveValue('I’ll always save you a window seat.');
    await choose(4).click();
    await expect(text(4)).toHaveValue(other);
    await choose(3).click();
    await text(3).focus();
    await expect(still.locator(result)).toHaveText(line);
    await editor.locator('[data-go=letter]').click();
    await input('letter').fill('Here is to another year.');
    await editor.locator('#inspect').click();
    const paper = player.locator(year ? '.paper p' : '#letterpaper .prose');
    await expect(paper).toHaveText('Here is to another year.');
    await paper.click();
    await page.keyboard.press('Escape');
    await expect(editor.locator('#review')).toBeHidden();
    await expect(input('letter')).toBeFocused();
    if (year) {
      await expect(still.locator('.paper .signature')).toContainText('Always yours,Ravi');
    } else {
      await expect(still.locator('#letterpaper h2')).toHaveText('My dearest Mina,');
      await expect(still.locator('#letterpaper .sign')).toContainText('All my love,Ravi');
      await input('inscription').fill('A rose for our next chapter');
      await expect(still.locator('#bookmark .quote')).toHaveText('A rose for our next chapter');
      await expect(still.locator('#bookmark .markDate')).toHaveText('Our first Friday');
      await input('invitation').fill('Meet me at the station');
      await expect(still.locator('#invite .prose')).toHaveText('Meet me at the station');
    }
  });
}

for (const template of ['birthday-airmail', 'birthday-picnic', 'a-year-together'] as const) {
  test(storyTitles[template] + ' restores writing and previews the actual recipient scene', async ({ page, isMobile }) => {
    await setup(page, { template });
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const next = editor.locator('#next');
    const samples = editor.locator('.page:visible .sample-option input');
    const picnic = template === 'birthday-picnic';
    const year = template === 'a-year-together';
    const photos = year ? 6 : picnic ? 0 : 8;
    const name = editor.locator('[name=to]');
    await name.fill('Ada');
    await samples.check();
    await expect(name).toHaveValue('Ada');
    if (picnic) {
      await expect(editor.locator('[name=age]')).toHaveValue('');
      await editor.locator('[name=age]').fill('23');
    }
    if (isMobile) {
      await editor.locator('#fold').click();
      await expect(editor.locator('#fold')).toHaveAttribute('aria-expanded', 'false');
    }
    if (year) {
      await editor.locator('[name=year]').fill('2025');
      await editor.locator('[name=days]').fill('366');
      await next.click();
      await expect(editor.locator('#field-error')).toContainText('365');
      await editor.locator('[name=year]').fill('2024');
    }
    await next.click();
    if (!picnic) {
      await samples.check();
      await next.click();
    }
    if (photos) {
      await editor.locator('#photo-file').setInputFiles(Array.from({ length: photos + 1 }, (_, i) => ({
        name: 'memory-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(20 * i, 75, 130, 48, 48),
      })));
      await expect(editor.locator('#photo-status')).toContainText('Skipped 1');
      await editor.locator('#album button').first().click();
      await editor.locator('[name=title0]').fill('My first memory');
      if (year) {
        await expect(editor.locator('[name^=memory]')).toHaveCount(0);
        await editor.locator('[name=month0]').selectOption('January');
        const still = editor.frameLocator('.still iframe');
        await editor.locator('#placement').selectOption('print');
        await expect(still.locator('.polaroid')).toHaveText('January 2024');
        await editor.locator('#placement').selectOption('note');
        await expect(still.locator('#sheet h2')).toHaveText('January 2024');
        await expect(still.locator('#sheet .verse')).toHaveText('My first memory');
        await editor.locator('#placement').selectOption('front');
        await expect(still.locator('.p5 h1')).toHaveText('My favourite memory');
        await expect(still.locator('.front .script')).toHaveText('January 2024');
        await editor.locator('#placement').selectOption('back');
        await expect(still.locator('.rear .script')).toHaveText('My first memory');
      }
      await samples.check();
      await editor.locator('#move-right').click();
      await expect(editor.locator('[name=title1]')).toHaveValue('My first memory');
      if (year) {
        await expect(editor.locator('[name=month1]')).toHaveValue('January');
        await editor.locator('#album button').last().click();
        await editor.locator('[name=postscript]').fill('One more sunrise');
        await expect(editor.frameLocator('.still iframe').locator('#last em')).toHaveText('One more sunrise');
        await editor.locator('#placement').selectOption('card');
        await expect(editor.locator('.scene-status')).toContainText('Photos 1 and 6');
        await expect(editor.frameLocator('.still iframe').locator('.summary')).toHaveAttribute('width', '1080');
      }
      await next.click();
    } else if (picnic) await next.click();
    if (year) {
      await expect(editor.locator('[data-go=song]')).toHaveAttribute('aria-current', 'step');
      await expect(editor.locator('[name=track]')).toHaveValue('');
      await expect(editor.locator('[data-page=song] #listen')).toBeVisible();
      await editor.locator('#song-file').setInputFiles({ name: 'record.wav', mimeType: 'audio/wav', buffer: await musicTone('wav') });
      await expect(editor.locator('#song-name')).toHaveText('record.mp3');
      if (!isMobile) {
        const heading = editor.locator('[data-page=song] h1');
        await expect(heading).toBeVisible();
        const header = await editor.locator('.mast').boundingBox();
        expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
      }
      await editor.locator('#original-song').click();
      await expect(editor.locator('#song-name')).toHaveText('Original music');
      await next.click();
      await expect(editor.locator('[name=track]')).toBeFocused();
      await editor.locator('[name=track]').fill('Under the stars');
      await samples.check();
      await expect(editor.locator('[name=track]')).toHaveValue('Under the stars');
      await expect(editor.locator('[name=plays]')).toHaveValue('48');
      await editor.locator('#previous').click();
      await expect(next).toContainText('Choose your song');
      await next.click();
      await expect(next).toContainText('Write a letter');
      await next.click();
    }
    await editor.locator('[name=letter]').fill('A real letter');
    if (year || picnic) await expect(editor.locator('[data-page=letter] summary')).toHaveCount(0);
    else await editor.locator('[data-page=letter] summary').last().click();
    if (picnic) {
      await expect(editor.frameLocator('.still iframe').locator('#bodyText')).toHaveText('A real letter');
    } else if (year) {
      await expect(editor.frameLocator('.still iframe').locator('.paper p')).toHaveText('A real letter');
    } else await expect(editor.locator('#moment')).toContainText('A real letter');
    await next.click();
    await editor.locator('.pin-keys [value="7"]').click();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await expect.poll(async () => (await savedDraft(page, template))?.pin).toBe('');
    await page.reload();
    await expect(name).toHaveValue('Ada');
    await editor.locator('#preview').click();
    const frame = editor.locator('#review iframe');
    await expect(frame.contentFrame().locator(picnic ? '#start' : '#parcel')).toBeVisible();
    const scene = await frame.evaluate(el => (el as any).storyData);
    expect(scene.to || scene.recipientName).toBe('Ada');
    if (year) {
      expect(scene.days).toBe(366);
      expect(scene.track).toBe('Under the stars');
      expect(scene.plays).toBe(48);
      expect(scene.postscript).toBe('One more sunrise');
      expect(scene.memories[1]).toEqual(['January', 'My first memory']);
      expect(scene.photos).toHaveLength(6);
    } else if (picnic) {
      expect(scene.memories).toEqual([]);
      expect(scene.caption).toBe('');
      expect(scene.ticketTitle).toBe('');
      expect(scene.ticketNote).toBe('');
      expect(scene.voice).toBe('');
    } else {
      expect(scene.memories[1].text).toBe('My first memory');
      expect(scene.memories).toHaveLength(8);
      expect(scene.plans).toHaveLength(3);
    }
    await editor.locator('#continue').click();
    await expect(next).toContainText('Skip to delivery');
    await next.click();
    await expect(page.getByRole('group', { name: 'Delivery methods' })).toBeVisible();
  });
}

test('A Year Together keeps numbered memories separate from the optional letter photo', async ({ page }) => {
  await setup(page, { template: 'a-year-together' });
  const editor = page.frameLocator('iframe[title="Personalise A Year Together"]');
  const boxes = editor.locator('#album button');
  const add = async (slot: number) => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      editor.getByRole('button', { name: 'Add photo ' + slot, exact: true }).click(),
    ]);
    await chooser.setFiles({ name: 'day-' + slot + '.png', mimeType: 'image/png', buffer: tinyPng(slot * 40, 65, 120, 48, 48) });
    await expect(boxes.nth(slot - 1)).toHaveAttribute('aria-pressed', 'true');
  };
  await editor.locator('[data-go=photos]').click();
  await expect(boxes).toHaveCount(6);
  await add(6);
  await expect(editor.locator('#photo-count')).toContainText('0 of 5 memories');
  await editor.locator('[name=postscript]').fill('One last sunset');
  await add(4);
  await editor.locator('[name=month0]').selectOption('July');
  await editor.locator('[name=title0]').fill('Our picnic');
  await expect(editor.frameLocator('.still iframe').locator('#sheet .verse')).toHaveText('Our picnic');
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  await page.reload();
  await editor.locator('[data-go=photos]').click();
  await expect(boxes.nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(editor.locator('[name=month0]')).toHaveValue('July');
  await boxes.last().click();
  await expect(editor.locator('[name=postscript]')).toHaveValue('One last sunset');
  await expect(editor.locator('#move-left')).toBeDisabled();
  for (const slot of [1, 2, 3]) await add(slot);
  await editor.locator('#next').click();
  await expect(editor.locator('#field-error')).toContainText('Add all five memories');
  await add(5);
  await boxes.nth(3).click();
  await expect(editor.locator('[name=title3]')).toHaveValue('Our picnic');
  await expect(editor.locator('#pick')).toBeDisabled();
});

test('The Rose I Kept keeps empty boxes out of the gift and captions with their photos', async ({ page }) => {
  const template = 'the-rose-i-kept';
  await setup(page, { template });
  const editor = page.frameLocator('iframe[title="Personalise The Rose I Kept"]');
  const boxes = editor.locator('#album button');
  const caption = editor.locator('#photo-fields textarea:visible');
  const add = async (slot: number, text: string) => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      editor.getByRole('button', { name: 'Add photo ' + slot, exact: true }).click(),
    ]);
    expect(chooser.isMultiple()).toBe(false);
    await chooser.setFiles({ name: 'print-' + slot + '.png', mimeType: 'image/png', buffer: tinyPng(slot * 40, 65, 120, 48, 48) });
    await expect(boxes.nth(slot - 1)).toHaveAttribute('aria-pressed', 'true');
    await caption.fill(text);
  };
  await editor.locator('[data-go=photos]').click();
  await expect(boxes).toHaveCount(4);
  await expect(editor.locator('#photo-count')).toContainText('0 of 4 photos added');
  await add(3, 'A rainy day');
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  await page.reload();
  await editor.locator('[data-go=photos]').click();
  await expect(boxes.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(caption).toHaveValue('A rainy day');
  await add(1, 'Our first trip');
  await editor.locator('#move-right').click();
  await expect(boxes.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(caption).toHaveValue('Our first trip');
  await editor.locator('#preview').click();
  const frame = editor.locator('#review iframe');
  const notes = await frame.evaluate(el => (el as any).storyData.memories.map((m: { note: string }) => m.note));
  expect(notes).toEqual(['A rainy day', 'Our first trip']);
  await editor.locator('#edit-again').click();
  await editor.locator('#restore-photo').click();
  await expect(boxes.nth(2)).toHaveAccessibleName('Add photo 3');
  await expect(caption).toHaveValue('A rainy day');
});

for (const template of ['all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him'] as const) {
  test(storyTitles[template] + ' restores a keepsake draft and opens its own scene', async ({ page, isMobile }) => {
    await setup(page, { template });
    const editor = page.frameLocator('iframe[title="Personalise ' + storyTitles[template] + '"]');
    const next = editor.locator('#next');
    const samples = editor.locator('.page:visible .sample-option input');
    const album = template === 'all-our-sundays';
    const bundle = template === 'for-those-days';
    const rose = template === 'the-rose-i-kept';
    const name = editor.locator('[name=to]');
    await name.fill('Leela');
    await samples.check();
    await expect(name).toHaveValue('Leela');
    await expect(editor.locator('.soundtrack')).toBeVisible({ visible: !bundle && !rose });
    await expect(editor.locator('#track-tip')).toBeVisible({ visible: !bundle && !rose });
    if (isMobile) {
      await editor.locator('#fold').click();
      await expect(editor.locator('#fold')).toHaveAttribute('aria-expanded', 'false');
    }
    await next.click();
    const line = editor.locator('[data-page=messages] [name]').first();
    await line.fill('A line of my own');
    await samples.check();
    await expect(line).toHaveValue('A line of my own');
    if (bundle) {
      await editor.locator('[name=dates0]').fill('2099-01-01');
      await next.click();
      await expect(editor.locator('#field-error')).toContainText('hosting period');
      await editor.locator('[name=dates0]').fill('');
    }
    await next.click();
    if (album || rose) {
      const limit = album ? 12 : 4;
      const pictures = Array.from({ length: limit + 1 }, (_, i) => ({
        name: 'photo-' + i + '.png', mimeType: 'image/png', buffer: tinyPng(15 * i, 75, 130, 48, 48),
      }));
      const input = editor.locator('#photo-file');
      await input.setInputFiles(pictures.slice(0, 1));
      await editor.locator('[name=title0]').fill('First photo');
      if (rose) {
        await expect(editor.locator('[name^=memory]')).toHaveCount(0);
        await expect(editor.locator('#photo-fields [name]')).toHaveCount(1);
        const still = editor.frameLocator('.still iframe');
        await expect(still.locator('#memoryText')).toHaveText('First photo');
        await expect(still.locator('.print.front')).toHaveText('');
        await editor.locator('#placement').selectOption('zoom');
        await expect(still.locator('#full')).toHaveAttribute('alt', 'Photo 1 of 1');
        await expect(still.locator('#zoom')).toHaveText('');
      }
      await input.setInputFiles(pictures.slice(1));
      await expect(editor.locator('#photo-status')).toContainText('Skipped 1');
      await expect(editor.locator('#album button')).toHaveCount(limit);
      await samples.check();
      await editor.locator('#album button').first().click();
      await editor.locator('#move-right').click();
      await expect(editor.locator('[name=title1]')).toHaveValue('First photo');
      if (rose) {
        await expect(editor.locator('#photo-fields [name]')).toHaveCount(4);
        await editor.locator('#inspect').click();
        const player = editor.frameLocator('#review iframe');
        await expect(player.locator('#memoryText')).toHaveText('First photo');
        await player.getByRole('button', { name: 'Enlarge photo 2 of 4' }).click();
        await expect(player.locator('#full')).toBeVisible();
        await expect(player.locator('#full')).toHaveAttribute('alt', 'Photo 2 of 4');
        await expect(player.locator('#zoom')).toHaveText('');
        await player.locator('#closeZoom').click();
        await editor.locator('#edit-again').click();
        await expect(editor.locator('[name=title1]')).toHaveValue('First photo');
      }
      await next.click();
    }
    await samples.check();
    await editor.locator('[name=letter]').fill('My own words <3');
    await next.click();
    await editor.locator('.pin-keys [value="7"]').click();
    await expect(editor.locator('#saved')).toHaveText('Saved on this device');
    await expect.poll(async () => (await savedDraft(page, template))?.pin).toBe('');
    await page.reload();
    await expect(name).toHaveValue('Leela');
    await expect(line).toHaveValue('A line of my own');
    await editor.locator('#preview').click();
    const frame = editor.locator('#review iframe');
    const open = album ? '#open' : rose ? '#envelope' : bundle ? '#untie' : '#start';
    await expect(frame.contentFrame().locator(open)).toBeVisible();
    const scene = await frame.evaluate(el => (el as any).storyData);
    expect(scene.to || scene.recipient).toBe('Leela');
    expect(scene.letter || scene.closing || scene.dedication || scene.reflection).toBe('My own words <3');
    if (album) expect(scene.chapters[0].photos[1][1]).toBe('First photo');
    if (rose) {
      expect(scene.memories[1]).toMatchObject({ alt: 'Photo 2 of 4', note: 'First photo' });
      for (const memory of scene.memories) expect(memory).not.toHaveProperty('title');
    }
    if (bundle) expect(scene.letters).toHaveLength(5);
    if (template.startsWith('im-sorry')) expect(scene.messages.moods).toHaveLength(5);
    await editor.locator('#continue').click();
    await expect(next).toContainText('Skip to delivery');
    await next.click();
    await expect(page.getByRole('group', { name: 'Delivery methods' })).toBeVisible();
  });
}

test('For Those Days keeps fixed artwork and pairs each letter with its date through inspection and resume', async ({ page, isMobile }) => {
  await setup(page, {template:'for-those-days'});
  const editor = page.frameLocator('iframe[title="Personalise For Those Days"]');
  const live = editor.frameLocator('#moment iframe');
  const player = editor.frameLocator('#review iframe');
  const choose = (i: number) => editor.locator('.letter-tabs button').nth(i);
  const field = (name: string) => editor.locator('[name="' + name + '"]');
  const next = editor.locator('#next');
  const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0,10);
  await field('to').fill('Maya');
  await field('from').fill('Sam');
  await expect(live.locator('#addressee')).toHaveText('For Maya');
  await next.click();
  await expect(editor.locator('[name=intro],[name=sign],[name^=postscripts],.letter-tabs img')).toHaveCount(0);
  await expect(live.locator('#introduction')).toHaveText('I wrote these for the times I can’t be there with you. Open the one you need today.');
  await choose(2).click();
  await field('occasions2').fill('it rains');
  await editor.locator('.use-example:visible').click();
  await expect(field('occasions2')).toHaveValue('it rains');
  await expect(field('letters2')).not.toHaveValue('');
  await expect(field('letters1')).toHaveValue('');
  if (isMobile) {
    const size = page.viewportSize()!;
    const body = field('letters2');
    const long = 'Rain on the roof. '.repeat(140).slice(0, 2396) + 'End.';
    await body.fill(long);
    await page.setViewportSize({ width: size.width, height: 401 });
    await expect(editor.locator('body')).toHaveClass(/keyboard/);
    await expect(body).toBeFocused();
    await expect.poll(() => body.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1);
    await expect(live.locator('#message')).toHaveText(long);
    await page.setViewportSize(size);
    await expect(editor.locator('body')).not.toHaveClass(/keyboard/);
  }
  await field('letters2').fill('Two fish.\n\nOne pond.');
  await expect(live.locator('#message')).toHaveText('Two fish. One pond.');
  await expect(live.locator('#print button, .flip, .reverse')).toHaveCount(0);
  await field('dates2').fill(date);
  await expect(live.locator('#breakSeal')).toBeDisabled();
  await choose(4).click();
  await next.click();
  await expect(choose(0)).toHaveAttribute('aria-pressed','true');
  await expect(field('occasions0')).toBeFocused();
  await editor.locator('[data-page=messages] .sample-option input').check();
  await choose(2).click();
  await field('letters2').focus();
  await editor.locator('#inspect').click();
  await expect(player.locator('#subject')).toHaveText('it rains');
  await expect(player.locator('#print img')).toHaveAttribute('src','assets/pond.jpg');
  await expect(player.locator('#print button, .flip, .reverse')).toHaveCount(0);
  await expect(player.locator('#message')).toHaveText('Two fish. One pond.');
  await expect(editor.locator('.bundle-banner')).toContainText('opening date stays set');
  await player.locator('#fold').press('Escape');
  await expect(field('letters2')).toBeFocused();
  await expect(choose(2)).toHaveAttribute('aria-pressed','true');
  await expect(field('dates2')).toHaveValue(date);
  await choose(4).click();
  await field('letters4').fill('A lotus for you.');
  await next.click();
  await expect(live.locator('.closing-print')).toBeInViewport();
  await field('letter').fill('Right beside you.');
  await editor.locator('#inspect').click();
  await expect(player.locator('#endNote')).toHaveText('Right beside you.');
  await expect(player.locator('.closing-print')).toHaveAttribute('src','assets/beside-you.webp');
  await expect.poll(() => player.locator('.closing-print').evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await editor.locator('#edit-again').click();
  await expect(live.locator('#lastTitle')).toHaveText('For you, Maya');
  await expect(live.locator('#closing .autograph span')).toHaveText('With love,');
  await expect(editor.locator('#saved')).toHaveText('Saved on this device');
  await page.reload();
  await editor.locator('[data-go=messages]').click();
  await choose(2).click();
  await expect(field('dates2')).toHaveValue(date);
  await expect(field('letters2')).toHaveValue('Two fish.\n\nOne pond.');
  await expect(field('letters4')).toHaveValue('A lotus for you.');
  await editor.locator('#preview').click();
  await player.locator('#untie').click();
  await player.locator('.sleeve').nth(2).click();
  await expect(player.locator('#breakSeal')).toBeDisabled();
  await player.locator('#returnToStack').click();
  await player.locator('.sleeve').nth(4).click();
  await player.locator('#breakSeal').click();
  await expect(player.locator('#message')).toHaveText('A lotus for you.');
  await expect(player.locator('#reading .autograph span')).toHaveText('With love,');
  await editor.locator('#edit-again').click();
  await expect(choose(2)).toHaveAttribute('aria-pressed','true');
});
