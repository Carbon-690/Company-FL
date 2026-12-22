import { expect, test, type Page } from '@playwright/test';
import type { BackendProduct } from '../app/lib/backend';
import evening from '../app/data/our-evening.json' with { type: 'json' };
import demos from '../app/data/store-demos.json' with { type: 'json' };
import { tinyPng } from './helpers/photo-fixtures';

const host = 'https://wbmymigalgpaictdhxhq.supabase.co';
const now = '2026-11-11T10:00:00Z';
const user = { id: '97b21306-6955-419e-93d5-779970e3810a', email: 'admin@example.com', email_confirmed_at: now, is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: now };
type Image = NonNullable<BackendProduct['cover_image']>;
type Product = BackendProduct;
type Command = { action: string; payload: Record<string, unknown> };
type Upload = { id: string; filename: string; content_type: string; size_bytes: number; signed_url: string; width: number; thumbnail?: Upload; attempts: number; finished?: boolean; body?: Buffer };
type Boundary = { calls: Command[]; products: Product[]; uploads: Upload[]; pendingDeletions: { product_id: string; id: string; filename: string; retired_at?: string }[]; cleaned: string[]; pageErrors: string[]; unsupported: string[]; failNextAction?: string };
const boundaries = new WeakMap<Page, Boundary>();
const imageUrl = (id: string) => `${host}/storage/v1/object/public/catalog-media/${id}.${id.startsWith('uploaded-') ? 'webp' : 'png'}`;
const file = (wide = false) => ({ name: 'new-memories.png', mimeType: 'image/png', buffer: wide ? tinyPng(255, 60, 80, 1200, 800) : tinyPng() });

/** Mock external Auth, Edge API and Storage only; exercise the real React UI. */
async function boundary(page: Page, { loseFirstUploadResponse = false, hideBeforeDeleteFailure = false, failFirstThumbnail = false, email = true, whatsapp = true } = {}) {
  const product = (id: string, title: string, slug: string, images: Image[]): Product => ({ id, title, slug, cover_image: images[0] || null, image_url: images[0]?.url || '', image_alt: images[0]?.alt || '', demo_url: `https://${slug}.foreverlink.online/`, personalization_description: 'Your memories, photos and a personal letter.', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: slug, template_version: 2, hosting_months: 6, categories: ['Love'], tagline: `A thoughtful ${title} gift.`, feature_badges: [{ label: 'Photos', icon: 'Photos' }] });
  const state: Boundary = {
    calls: [], uploads: [], pendingDeletions: [], cleaned: [], pageErrors: [], unsupported: [],
    products: [
      product('xxx1', 'Valentine Edition', 'valentine-edition', [{ id: 'valentine-cover', url: imageUrl('valentine-cover'), alt: 'Valentine cover' }]),
      product('xxx2', 'Melody Secret', 'melody-secret', [{ id: 'melody-cover', url: imageUrl('melody-cover'), alt: 'Melody cover' }]),
      product('xxx3', 'Hold Me Close', 'hold-me-close', []),
    ],
  };
  boundaries.set(page, state);
  page.on('pageerror', error => state.pageErrors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ user, host }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp, iss: `${host}/auth/v1` })}.external-provider-fixture`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token', JSON.stringify({ access_token, token_type: 'bearer', refresh_token: 'fixture-refresh', expires_in: 3600, expires_at: exp, user }));
  }, { user, host });
  await page.route(`${host}/**`, async route => {
    const request = route.request(), url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS' };
    const json = (body: unknown, status = 200) => route.fulfill({ headers, status, contentType: 'application/json', body: JSON.stringify(body) });
    const data = (value: unknown) => json({ data: value });
    const unsupported = (detail: string) => {
      state.unsupported.push(detail);
      return json({ error: { code: 'UNEXPECTED_FIXTURE_CALL', message: detail } }, 400);
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
    if (url.pathname === '/auth/v1/user') return json(user);
    if (url.pathname === '/rest/v1/profiles') return json({ id: user.id, username: 'fl_admin', display_name: 'Admin', whatsapp_number: null });
    if (url.pathname.startsWith('/storage/v1/object/upload/sign/catalog-media/')) {
      const upload = state.uploads.flatMap(item => item.thumbnail ? [item, item.thumbnail] : [item]).find(item => item.signed_url === request.url());
      if (!upload || request.method() !== 'PUT') return unsupported(`Unexpected signed upload: ${request.method()} ${url.pathname}`);
      upload.attempts += 1;
      upload.body = request.postDataBuffer() || undefined;
      if (request.headers()['content-type'] !== 'image/webp' || upload.body?.length !== upload.size_bytes || upload.body?.toString('ascii', 8, 12) !== 'WEBP') return unsupported('Storage did not receive the prepared WebP bytes.');
      if (failFirstThumbnail && upload.id.endsWith('-thumb') && upload.attempts === 1) return json({ error: 'Connection lost' }, 503);
      if (loseFirstUploadResponse && upload.attempts === 1) return route.abort('failed');
      if (loseFirstUploadResponse && upload.attempts > 1) return json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, 400);
      return json({ Key: `catalog-media/${upload.id}.webp` });
    }
    if (url.pathname.startsWith('/storage/v1/object/public/foreverlink-catalog/')) {
      return route.fulfill({ headers, contentType: 'image/png', body: tinyPng() });
    }
    if (url.pathname.startsWith('/storage/v1/object/public/catalog-media/')) {
      const stored = state.uploads.flatMap(item => item.thumbnail ? [item, item.thumbnail] : [item])
        .find(item => imageUrl(item.id) === request.url());
      if (stored?.body && !url.pathname.endsWith('.png')) return route.fulfill({ headers, contentType: 'image/webp', body: stored.body });
      const melody = url.pathname.includes('melody');
      return route.fulfill({ headers, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${melody ? '#f8dda9' : '#edbec8'}"/><circle cx="300" cy="235" r="115" fill="${melody ? '#507c6a' : '#bc4564'}"/><text x="300" y="430" text-anchor="middle" font-size="35" fill="#352c2c">${melody ? 'Our favourite song' : 'Our favourite memories'}</text></svg>` });
    }
    if (url.pathname !== '/functions/v1/foreverlink-api') return unsupported(`${request.method()} ${url.pathname}`);
    const command = request.postDataJSON() as Command;
    state.calls.push(command);
    const { action, payload } = command;
    if (state.failNextAction === action) {
      state.failNextAction = undefined;
      return json({ error: { code: 'DOMAIN_ERROR', message: 'The cover image change could not be saved. Please try again.' } }, 409);
    }
    if (action === 'reviews.list') return data({ reviews: [] });
    if (action === 'admin.delivery.whatsapp_queue') return data({ pending: [], sent: [], sent_today: 0, paid_today: 0, pending_count: 0, server_now: now });
    if (action === 'admin.status') return data({ is_admin: true });
    if (action === 'catalog.list') return data({ products: state.products.filter(item => item.published), capabilities: { payments_enabled: false, guest_checkout_enabled: false, free_claims_enabled: true, artifacts_enabled: true, delivery_channels: { email, whatsapp } } });
    if (action === 'admin.overview') return data({ products: state.products, orders: [], tickets: [], support_requests: [], jobs: [], payments: [], settings: { busy_period: false } });
    const current = state.products.find(item => item.id === payload.product_id);
    if (!current) return unsupported(`${action}: unknown product`);
    if (action === 'admin.catalog.media.pending') return data({ deletions: state.pendingDeletions.filter(item => item.product_id === current.id), pending_upload: state.uploads.find(item => !item.finished) || null });
    if (action === 'admin.catalog.media.prepare') {
      if (typeof payload.filename !== 'string' || payload.content_type !== 'image/webp' || typeof payload.size_bytes !== 'number' || typeof payload.width !== 'number') return unsupported('Invalid WebP preparation metadata.');
      const id = `uploaded-${state.uploads.length + 1}`;
      const upload: Upload = { id, filename: payload.filename, content_type: payload.content_type, size_bytes: payload.size_bytes, width: payload.width, signed_url: `${host}/storage/v1/object/upload/sign/catalog-media/${id}?token=fixture`, attempts: 0 };
      const thumbnail = payload.thumbnail as { width: number; size_bytes: number } | undefined;
      if (thumbnail) upload.thumbnail = { ...upload, ...thumbnail, id: `${id}-thumb`, signed_url: upload.signed_url.replace(id, `${id}-thumb`) };
      state.uploads.push(upload);
      return data({ upload, thumbnail: upload.thumbnail });
    }
    if (action === 'admin.catalog.media.complete') {
      const upload = state.uploads.find(item => item.id === payload.upload_id);
      if (!upload?.body || (upload.thumbnail && !upload.thumbnail.body)) return unsupported('Upload was completed before Storage received the files.');
      upload.finished = true;
      if (current.cover_image) state.pendingDeletions.push({ product_id: current.id, id: current.cover_image.id, filename: 'old-cover.png', retired_at: now });
      current.cover_image = { id: upload.id, url: imageUrl(upload.id), alt: upload.filename, width: upload.width,
        ...(upload.thumbnail ? { thumbnail: { url: imageUrl(upload.thumbnail.id), width: upload.thumbnail.width } } : {}) };
      current.image_url = current.cover_image.url; current.image_alt = current.cover_image.alt;
      return data({ product: current });
    }
    if (action === 'admin.catalog.media.update') {
      const images = payload.images as { id: string; alt: string }[];
      if (!Array.isArray(images) || images.length !== 1 || images[0].id !== current.cover_image?.id) return unsupported('Choose the current cover.');
      current.cover_image.alt = images[0].alt; current.image_alt = images[0].alt;
      return data({ product: current });
    }
    if (action === 'admin.catalog.media.delete') {
      const unfinished = state.uploads.find(item => item.id === payload.upload_id && !item.finished);
      if (unfinished) { unfinished.finished = true; return data({ product: current }); }
      const pending = state.pendingDeletions.find(item => item.product_id === current.id && item.id === payload.upload_id);
      if (pending) {
        state.cleaned.push(pending.id);
        state.pendingDeletions = state.pendingDeletions.filter(item => item !== pending);
        return data({ product: current });
      }
      if (current.cover_image?.id !== payload.upload_id) return unsupported('Removed an unknown cover.');
      current.cover_image = null; current.image_url = ''; current.image_alt = '';
      if (hideBeforeDeleteFailure) {
        hideBeforeDeleteFailure = false;
        state.pendingDeletions.push({ product_id: current.id, id: String(payload.upload_id), filename: `${payload.upload_id}.png` });
        return json({ error: { code: 'STORAGE_ERROR', message: 'The cover is hidden, but stored cleanup failed. Please retry removal.' } }, 502);
      }
      return data({ product: current });
    }
    if (action === 'admin.catalog.update') {
      const { product_id: _productId, ...patch } = payload;
      Object.assign(current, patch);
      return data({ product: current });
    }
    return unsupported(action);
  });
  return state;
}

async function openEditor(page: Page, title = 'Valentine Edition') {
  await page.goto('/admin#catalogue');
  await expect(page.getByRole('heading', { name: 'Gift Catalogue', exact: true, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: `Edit gift ${title}`, exact: true }).click();
  const editor = page.getByRole('article', { name: title, exact: true });
  await expect(editor.getByRole('heading', { name: 'Product cover image', exact: true })).toBeVisible();
  return editor;
}

test.afterEach(async ({ page }) => {
  const state = boundaries.get(page);
  expect(state?.pageErrors, 'The gallery UI should have no uncaught errors').toEqual([]);
  expect(state?.unsupported, 'Only supported external boundary calls should be made').toEqual([]);
});

test('admin replaces one cover and edits its description without losing unsaved product details', async ({ page, isMobile }) => {
  const state = await boundary(page);
  const editor = await openEditor(page);
  await expect(editor.getByLabel('Page introduction', { exact: true })).toHaveCount(0);
  await expect(editor.getByLabel('Full description', { exact: true })).toHaveCount(1);
  const title = editor.getByLabel('Gift title', { exact: true });
  await title.fill('Our Valentine draft');
  const input = editor.getByLabel('Replace cover image', { exact: true });
  await expect(input).not.toHaveAttribute('multiple');
  await expect(editor.locator('img')).toHaveCount(1);
  await input.setInputFiles(file(true));
  await expect(editor.locator('img')).toHaveCount(1);
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('uploaded-1-thumb'));
  expect(state.pendingDeletions.map(item => item.id)).toEqual(['valentine-cover']);
  expect(state.cleaned).toEqual([]);
  expect(state.uploads[0].width).toBe(960);
  expect(state.uploads[0].thumbnail?.width).toBe(480);
  expect(state.uploads[0].filename).toBe('new-memories.webp');
  await editor.getByLabel('Cover image description', { exact: true }).fill('Our new Valentine cover');
  await editor.getByRole('button', { name: 'Save description', exact: true }).click();
  await expect(editor.locator('img')).toHaveAttribute('alt', 'Our new Valentine cover');
  await expect(title).toHaveValue('Our Valentine draft');
  expect(state.calls.filter(call => call.action === 'admin.catalog.update')).toEqual([]);
  await editor.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect.poll(() => state.products[0].title).toBe('Our Valentine draft');
  await page.reload();
  await page.getByRole('button', { name: 'Edit gift Our Valentine draft', exact: true }).click();
  const saved = page.getByRole('article', { name: 'Our Valentine draft', exact: true });
  await expect(saved.locator('img')).toHaveCount(1);
  await expect(saved.getByLabel('Cover image description', { exact: true })).toHaveValue('Our new Valentine cover');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await saved.screenshot({ path: `/tmp/product-cover-admin-${isMobile ? 'mobile' : 'desktop'}.png` });
  await page.goto('/gifts');
  const card = page.getByRole('link', { name: 'View Our Valentine draft', exact: true });
  await expect.poll(() => card.locator('img').evaluate((image: HTMLImageElement) => image.currentSrc)).toBe(imageUrl('uploaded-1-thumb'));
  await card.click();
  const cover = page.getByRole('region', { name: 'Our Valentine draft preview' }).getByRole('img', { name: 'Our new Valentine cover' });
  await expect(cover).toHaveAttribute('srcset', `${imageUrl('uploaded-1-thumb')} 480w, ${imageUrl('uploaded-1')} 960w`);
  await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.currentSrc)).toBe(imageUrl('uploaded-1'));
});

test('invalid uploads and failed removal preserve the current cover', async ({ page }) => {
  const state = await boundary(page);
  const editor = await openEditor(page);
  const input = editor.getByLabel('Replace cover image', { exact: true });
  await input.setInputFiles({ name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(editor.getByRole('alert')).toBeVisible();
  await input.setInputFiles({ name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(editor.getByRole('alert')).toContainText('5 MB');
  expect(state.uploads).toHaveLength(0);
  state.failNextAction = 'admin.catalog.media.delete';
  await editor.getByRole('button', { name: 'Remove cover image', exact: true }).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
  await editor.getByRole('button', { name: 'Remove cover image', exact: true }).click();
  await expect(editor.locator('img')).toHaveCount(0);
  await expect(editor.getByLabel('Upload cover image', { exact: true })).toBeEnabled();
});

test('lost upload responses can be retried without creating a second cover', async ({ page }) => {
  const state = await boundary(page, { loseFirstUploadResponse: true });
  const editor = await openEditor(page);
  await editor.getByLabel('Replace cover image', { exact: true }).setInputFiles(file());
  await expect(editor.getByRole('alert')).toBeVisible();
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
  await editor.getByRole('button', { name: 'Retry upload', exact: true }).click();
  await expect(editor.locator('img')).toHaveCount(1);
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('uploaded-1'));
  expect(state.uploads).toHaveLength(1);
  expect(state.uploads[0].attempts).toBe(2);
});

test('a failed storefront thumbnail upload leaves the old cover visible and retries only the missing file', async ({ page }) => {
  const state = await boundary(page, { failFirstThumbnail: true });
  const editor = await openEditor(page);
  await editor.getByLabel('Replace cover image', { exact: true }).setInputFiles(file(true));
  await expect(editor.getByRole('alert')).toBeVisible();
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
  expect(state.calls.some(call => call.action === 'admin.catalog.media.complete')).toBe(false);
  await editor.getByRole('button', { name: 'Retry upload', exact: true }).click();
  await expect(editor.locator('img')).toHaveAttribute('src', imageUrl('uploaded-1-thumb'));
  expect(state.uploads[0].attempts).toBe(1);
  expect(state.uploads[0].thumbnail?.attempts).toBe(2);
});

test('stored-file cleanup can be resumed after refresh', async ({ page }) => {
  const state = await boundary(page, { hideBeforeDeleteFailure: true });
  const editor = await openEditor(page);
  await editor.getByRole('button', { name: 'Remove cover image', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('stored cleanup failed');
  await page.reload();
  await page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  const retry = page.getByRole('button', { name: /Retry removal.*valentine-cover/ });
  await retry.click();
  await expect(retry).toHaveCount(0);
  expect(state.pendingDeletions).toEqual([]);
  expect(state.cleaned).toEqual(['valentine-cover']);
});

test('storefront keeps one cover and a buyer can check the gift details without losing the artwork', async ({ page, isMobile }) => {
  const state = await boundary(page);
  state.products[0].head_description = 'This page introduction should no longer appear.';
  state.products[0].sub_description = 'Your full gift description, with all the details that help you make it personal.';
  await page.goto('/gifts');
  await expect(page).toHaveTitle('Personalized Digital Gift Store | Forever Link');
  const card = page.locator('[data-gift="xxx1"]');
  const artwork = card.getByRole('link', { name: 'View Valentine Edition', exact: true });
  await expect(artwork.locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
  await expect(card.getByRole('button', { name: /artwork/ })).toHaveCount(0);
  await artwork.focus(); await artwork.press('ArrowRight');
  await expect(artwork.locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
  const empty = page.locator('[data-gift="xxx3"]');
  await expect(empty.getByText('Artwork coming soon', { exact: true })).toBeVisible();
  await expect(empty.locator('img')).toHaveCount(0);
  await artwork.click();
  await expect(page).toHaveURL('/gifts/valentine-edition');
  await expect(page.getByText(state.products[0].head_description, { exact: true })).toHaveCount(0);
  await expect(page.getByText(state.products[0].sub_description, { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Valentine Edition', exact: true }).getByRole('button', { name: 'Read more' })).toHaveCount(0);
  const preview = page.getByRole('region', { name: 'Valentine Edition preview', exact: true });
  const cover = preview.getByRole('img', { name: 'Valentine cover' });
  await expect(cover).toHaveAttribute('src', imageUrl('valentine-cover'));
  const summary = page.getByRole('region', { name: 'Valentine Edition', exact: true });
  const personalize = summary.getByRole('link', { name: 'Personalise this gift', exact: true });
  await expect(personalize).toHaveAttribute('href', '/personalise/valentine-edition');
  const demo = summary.getByRole('link', { name: /Open live preview/ });
  await expect(demo).toHaveAttribute('href', 'https://valentine-edition.foreverlink.online/');
  await expect(demo).not.toHaveAttribute('target', '_blank');
  await expect(demo).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(summary).toContainText('₹69');
  await expect(summary).toContainText('Gift link and QR code via WhatsApp or email');
  await expect(summary).toContainText('Usually ready within 15 minutes of confirmed payment');
  const personal = summary.getByText('Your memories, photos and a personal letter.', { exact: true });
  await expect(personal).toBeHidden();
  const details = summary.getByText('What you can add', { exact: true });
  await details.press('Enter');
  await expect(personal).toBeVisible();
  await expect(personal).toHaveCount(1);
  await details.press('Tab');
  const delivery = summary.getByText('How delivery works', { exact: true });
  await expect(delivery).toBeFocused();
  await delivery.press('Space');
  await expect(summary.locator('ol li')).toHaveCount(4);
  await expect(summary.locator('ol')).toContainText('6 months');
  await expect(cover).toBeVisible();
  await expect(demo).toBeVisible();
  await expect(personalize).toBeVisible();
  await expect(page.getByText(/A small link\.|A little glimpse of their next favourite feeling/)).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Product thumbnails' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: `/tmp/product-cover-detail-${isMobile ? 'mobile' : 'desktop'}.png`, fullPage: true });
});

test('product live preview opens in place and returns to the same gift on Close or Back', async ({ page, context, isMobile }) => {
  const state = await boundary(page);
  state.products[1].demo_url = 'https://melody-secret.foreverlink.online/v2/';
  const path = '/gifts/melody-secret?source=store';
  await page.goto(path);
  const preview = page.getByRole('link', { name: 'Open live preview', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Melody Secret preview' });
  await expect(page.getByRole('img', { name: 'Melody cover' })).toBeVisible();
  await expect(page.locator('iframe[title="Melody Secret"]')).toHaveCount(0);
  await expect(preview).toHaveAttribute('href', 'https://melody-secret.foreverlink.online/');
  await preview.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  if (isMobile) await preview.tap();
  else await preview.click();
  await expect(dialog.frameLocator('iframe').getByText('Tap to Open')).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Close preview' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(path);
  await expect(preview).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll);

  await preview.press('Enter');
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(path);
  await expect(preview).toBeFocused();
  expect(context.pages()).toHaveLength(1);
});

test('the description uses a 100-character limit even without sentence breaks', async ({ page }) => {
  const state = await boundary(page);
  const gift = state.products[1];
  const excerpt = 'A song for you '.repeat(6).trimEnd();
  gift.sub_description = excerpt + ' accompanied by a handwritten note and your favourite photos';
  await page.goto('/gifts/melody-secret');
  const summary = page.getByRole('region', { name: gift.title, exact: true });
  const description = summary.locator('p').filter({ has: page.locator('#description-tail') });
  const more = description.getByRole('button', { name: 'Read more' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(description).toHaveText(excerpt + ' Read more', { useInnerText: true });
  await more.click();
  await expect(description).toHaveText(gift.sub_description + ' Read less', { useInnerText: true });
  const less = description.getByRole('button', { name: 'Read less' });
  await expect(less).toHaveAttribute('aria-expanded', 'true');
  await less.click();
  await expect(description).toHaveText(excerpt + ' Read more', { useInnerText: true });

  gift.sub_description = '1234567890'.repeat(10);
  await page.reload();
  await expect(summary.getByText(gift.sub_description, { exact: true })).toBeVisible();
  await expect(more).toHaveCount(0);
});

test('small phones show the price and both actions before a long description', async ({ page }) => {
  const state = await boundary(page, { email: false });
  const gift = state.products[1];
  const first = 'Some things are easier to say with a song.';
  const rest = 'They open a music player and read your proposal while the music plays. Then the scene changes and your final confession appears.';
  gift.sub_description = first + ' ' + rest;
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/gifts/melody-secret');
  const summary = page.getByRole('region', { name: gift.title, exact: true });
  await expect(summary.getByText('Gift link and QR code via WhatsApp', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(summary.getByText('₹69', { exact: true })).toBeInViewport({ ratio: 1 });
  const primary = summary.getByRole('link', { name: 'Personalise this gift' });
  const preview = summary.getByRole('link', { name: /Open live preview/ });
  await expect(primary).toBeInViewport({ ratio: 1 });
  await expect(preview).toBeInViewport({ ratio: 1 });
  await primary.press('Tab');
  await expect(preview).toBeFocused();
  await preview.press('Tab');
  const more = summary.getByRole('button', { name: 'Read more' });
  await expect(more).toBeFocused();
  const tail = summary.locator('#description-tail');
  await expect(tail).toBeHidden();
  await more.press('Enter');
  await expect(tail).toBeVisible();
  await expect(tail.locator('..')).toHaveText(gift.sub_description + ' Read less', { useInnerText: true });
  await summary.getByRole('button', { name: 'Read less' }).click();
  await expect(tail).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('free gifts use only the available channel and omit missing preview options', async ({ page }) => {
  const state = await boundary(page, { whatsapp: true });
  Object.assign(state.products[2], {
    kind: 'free', price_minor: 0, demo_url: '', personalization_description: '',
  });
  await page.goto('/gifts/hold-me-close');
  const summary = page.getByRole('region', { name: 'Hold Me Close', exact: true });
  await expect(summary.getByText('Free', { exact: true })).toBeVisible();
  await expect(summary).toContainText('24 hours of hosting included');
  await expect(summary).toContainText('Sign in to confirm');
  await expect(summary).toContainText('Gift link via email');
  await expect(summary).not.toContainText(/QR code|WhatsApp|15 minutes/);
  await expect(summary.getByRole('link', { name: /Open live preview/ })).toHaveCount(0);
  await expect(summary.getByText('Live preview coming soon')).toBeVisible();
  await expect(summary.getByText('What you can add')).toHaveCount(0);
  await expect(summary.getByRole('link', { name: 'Personalise this gift' })).toHaveAttribute('href', '/personalise/hold-me-close');
  await expect(page.getByText('Artwork coming soon', { exact: true })).toBeVisible();
});

test('an unavailable delivery service does not promise a delivery time or channel', async ({ page }) => {
  await boundary(page, { email: false, whatsapp: false });
  await page.goto('/gifts/melody-secret');
  const summary = page.getByRole('region', { name: 'Melody Secret', exact: true });
  await expect(summary).toContainText('Gift delivery is temporarily unavailable.');
  await expect(summary).not.toContainText(/15 minutes|How delivery works|via WhatsApp|via email/);
  await expect(page.getByText('Gift delivery is currently unavailable.', { exact: true })).toBeVisible();
});

test('a product reload keeps the server cover until the updated catalogue is ready', async ({ page }) => {
  await boundary(page);
  let releaseCatalog!: () => void;
  const catalogGate = new Promise<void>(resolve => { releaseCatalog = resolve; });
  const oldCoverRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/assets/store/gift-2-ivory-v2.webp')) oldCoverRequests.push(request.url());
  });
  await page.route(`${host}/functions/v1/foreverlink-api`, async route => {
    if (route.request().method() === 'POST' && route.request().postDataJSON().action === 'catalog.list') await catalogGate;
    await route.fallback();
  });
  const response = await page.goto('/gifts/melody-secret');
  const preview = page.getByRole('region', { name: 'Melody Secret preview', exact: true });
  try {
    const initialSrc = await page.evaluate(html => new DOMParser().parseFromString(html, 'text/html')
      .querySelector('section[aria-label="Melody Secret preview"] img')?.getAttribute('src'), await response!.text());
    expect(initialSrc).toBeTruthy();
    await expect(preview.locator('img')).toHaveAttribute('src', initialSrc!);
    await expect(page.getByRole('link', { name: 'Personalise this gift' })).toBeVisible();
  } finally {
    releaseCatalog();
  }
  await expect(preview.locator('img')).toHaveAttribute('src', imageUrl('melody-cover'));
  await expect(preview.locator('img')).toHaveCount(1);
  await page.reload();
  await expect(preview.locator('img')).toHaveAttribute('src', imageUrl('melody-cover'));
  expect(oldCoverRequests).toEqual([]);
});

test('an unfinished upload can be discarded after the editor reloads', async ({ page }) => {
  await boundary(page, { loseFirstUploadResponse: true });
  const editor = await openEditor(page);
  await editor.getByLabel('Replace cover image', { exact: true }).setInputFiles(file());
  await expect(editor.getByRole('alert')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  await page.getByRole('button', { name: 'Discard unfinished upload: new-memories.webp', exact: true }).click();
  await expect(page.getByLabel('Replace cover image', { exact: true })).toBeEnabled();
  await expect(page.getByRole('article', { name: 'Valentine Edition', exact: true }).locator('img')).toHaveAttribute('src', imageUrl('valentine-cover'));
});

test('Our evening shows the required photos, plays the public sample and honours an edited cover', async ({ page, isMobile }) => {
  const state = await boundary(page);
  const cover = { id: '1873a7b7-d84d-4258-94f5-9256332e2768', url: '/assets/store/our-evening.webp', alt: 'A hug' };
  const gift: Product = {
    ...evening, id: 'evening', template_key: 'our-evening', template_version: 2, kind: 'paid',
    currency: 'INR', published: true, catalog_label: 'New', demo_url: demos['our-evening'],
    image_url: cover.url, image_alt: cover.alt, cover_image: cover,
  };
  state.products.push(gift);
  await page.goto('/gifts');
  const card = page.locator('[data-gift="evening"]');
  await expect(card).toContainText('₹69');
  await page.locator('#store-search').fill('long-distance');
  await expect(page.locator('[data-gift]')).toHaveCount(1);
  await expect(card.locator('img')).toHaveAttribute('src', '/assets/store/tickets/our-evening.webp');
  await expect(card).not.toContainText('3 photos of your own');
  await card.getByRole('button', { name: 'Preview Our evening' }).click();
  const frame = page.frameLocator('iframe[title="Our evening"]');
  await expect(frame.locator('#demo-label')).toBeVisible();
  await expect(frame.locator('#intro')).toContainText('Aditi');
  await frame.locator('#intro .main').click();
  await expect(frame.locator('#texts')).toBeVisible();
  if (!isMobile) await page.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(frame.locator('#texts')).toBeVisible();
  await page.getByRole('button', { name: 'Close preview' }).click();
  await expect(page.locator('#store-search')).toHaveValue('long-distance');
  await card.getByRole('link', { name: 'View gift details for Our evening' }).click();
  await expect(page).toHaveURL('/gifts/our-evening');
  await expect(page.getByAltText('A hug')).toHaveAttribute('src', cover.url);
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    await expect(page.locator(selector)).toHaveAttribute('content', 'https://foreverlink.online/assets/store/social/our-evening.png');
  }
  const start = page.getByRole('link', { name: 'Personalise this gift' });
  await expect(start).toHaveAttribute('href', '/personalise/our-evening');
  await expect(start).toHaveAccessibleDescription(/3 photos of your own/);
  await expect(page.getByText('6 months of hosting included')).toBeVisible();
  if (!isMobile) await page.setViewportSize({ width: 820, height: 1024 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  gift.tagline = 'Edited in Admin';
  gift.image_url = '/assets/store/gift-1.webp';
  gift.cover_image = { id: 'replacement', url: gift.image_url, alt: 'Updated cover' };
  await page.goto('/gifts');
  await expect(card.locator('img')).toHaveAttribute('src', gift.image_url);
  await expect(card).toContainText('Edited in Admin');
});
