import { expect, test, type Page } from '@playwright/test';
import type { BackendProduct } from '../app/lib/backend';

const host = 'https://wbmymigalgpaictdhxhq.supabase.co';
const now = '2026-11-11T10:00:00Z';
const user = { id: '97b21306-6955-419e-93d5-779970e3810a', email: 'admin@example.com', email_confirmed_at: now, is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: now };
type Image = { id: string; url: string; alt: string };
type Product = BackendProduct & { gallery: Image[] };
type Command = { action: string; payload: Record<string, unknown> };
type Upload = { id: string; filename: string; content_type: string; size_bytes: number; signed_url: string; attempts: number; body?: Buffer };
type Boundary = { calls: Command[]; products: Product[]; uploads: Upload[]; pendingDeletions: { product_id: string; id: string; filename: string }[]; cleaned: string[]; pageErrors: string[]; unsupported: string[]; failNextAction?: string };
const boundaries = new WeakMap<Page, Boundary>();
const imageUrl = (id: string) => `${host}/storage/v1/object/public/catalog-media/${id}.png`;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=', 'base64');
const file = (name = 'new-memories.png') => ({ name, mimeType: 'image/png', buffer: png });

/** Mock external Auth, Edge API and Storage only; exercise the real React UI. */
async function boundary(page: Page, { loseFirstUploadResponse = false, hideBeforeDeleteFailure = false } = {}) {
  const product = (id: string, title: string, slug: string, gallery: Image[]): Product => ({ id, title, slug, gallery, kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: slug, template_version: 2, hosting_months: 6, categories: ['Love'], tagline: `A thoughtful ${title} gift.`, feature_badges: [{ label: 'Photos', icon: 'Photos' }] });
  const state: Boundary = {
    calls: [], uploads: [], pendingDeletions: [], cleaned: [], pageErrors: [], unsupported: [],
    products: [
      product('xxx1', 'Valentine Edition', 'valentine-edition', [{ id: 'valentine-cover', url: imageUrl('valentine-cover'), alt: 'Valentine cover' }, { id: 'valentine-letter', url: imageUrl('valentine-letter'), alt: 'Valentine letter' }]),
      product('xxx2', 'Melody Secret', 'melody-secret', [{ id: 'melody-cover', url: imageUrl('melody-cover'), alt: 'Melody cover' }, { id: 'melody-song', url: imageUrl('melody-song'), alt: 'Melody song' }]),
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
      const upload = state.uploads.find(item => item.signed_url === request.url());
      if (!upload || request.method() !== 'PUT') return unsupported(`Unexpected signed upload: ${request.method()} ${url.pathname}`);
      upload.attempts += 1;
      upload.body = request.postDataBuffer() || undefined;
      if (request.headers()['content-type'] !== upload.content_type || upload.body?.length !== upload.size_bytes) return unsupported('Storage did not receive the prepared file bytes and content type.');
      if (loseFirstUploadResponse && upload.attempts === 1) return route.abort('failed');
      if (loseFirstUploadResponse && upload.attempts > 1) return json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, 400);
      return json({ Key: `catalog-media/${upload.id}.png` });
    }
    if (url.pathname.startsWith('/storage/v1/object/public/catalog-media/')) {
      const melody = url.pathname.includes('melody');
      return route.fulfill({ headers, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${melody ? '#f8dda9' : '#edbec8'}"/><circle cx="300" cy="235" r="115" fill="${melody ? '#507c6a' : '#bc4564'}"/><text x="300" y="430" text-anchor="middle" font-size="35" fill="#352c2c">${melody ? 'Our favourite song' : 'Our favourite memories'}</text></svg>` });
    }
    if (url.pathname !== '/functions/v1/foreverlink-api') return unsupported(`${request.method()} ${url.pathname}`);
    const command = request.postDataJSON() as Command;
    state.calls.push(command);
    const { action, payload } = command;
    if (state.failNextAction === action) {
      state.failNextAction = undefined;
      return json({ error: { code: 'DOMAIN_ERROR', message: 'The thumbnail change could not be saved. Please try again.' } }, 409);
    }
    if (action === 'admin.status') return data({ is_admin: true });
    if (action === 'catalog.list') return data({ products: state.products.filter(item => item.published), capabilities: { payments_enabled: false, guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: false } });
    if (action === 'admin.overview') return data({ products: state.products, orders: [], tickets: [], support_requests: [], jobs: [], payments: [], settings: { busy_period: false } });
    const current = state.products.find(item => item.id === payload.product_id);
    if (!current) return unsupported(`${action}: unknown product`);
    if (action === 'admin.catalog.media.pending') return data({ deletions: state.pendingDeletions.filter(item => item.product_id === current.id).map(({ id, filename }) => ({ id, filename })) });
    if (action === 'admin.catalog.media.prepare') {
      if (typeof payload.filename !== 'string' || typeof payload.content_type !== 'string' || typeof payload.size_bytes !== 'number') return unsupported('Invalid upload preparation metadata.');
      const id = `uploaded-${state.uploads.length + 1}`;
      const upload = { id, filename: payload.filename, content_type: payload.content_type, size_bytes: payload.size_bytes, signed_url: `${host}/storage/v1/object/upload/sign/catalog-media/${id}?token=fixture`, attempts: 0 };
      state.uploads.push(upload);
      return data({ upload });
    }
    if (action === 'admin.catalog.media.complete') {
      const upload = state.uploads.find(item => item.id === payload.upload_id);
      if (!upload?.body) return unsupported('Upload was completed before Storage received the file.');
      current.gallery.push({ id: upload.id, url: imageUrl(upload.id), alt: upload.filename });
      return data({ product: current });
    }
    if (action === 'admin.catalog.media.update') {
      const images = payload.images as { id: string; alt: string }[];
      if (!Array.isArray(images) || images.length !== current.gallery.length || new Set(images.map(image => image.id)).size !== images.length || images.some(image => !current.gallery.some(item => item.id === image.id) || typeof image.alt !== 'string')) return unsupported('Gallery update must contain every current image exactly once.');
      current.gallery = images.map(image => ({ ...current.gallery.find(item => item.id === image.id)!, alt: image.alt }));
      return data({ product: current });
    }
    if (action === 'admin.catalog.media.delete') {
      const pending = state.pendingDeletions.find(item => item.product_id === current.id && item.id === payload.upload_id);
      if (pending) {
        state.cleaned.push(pending.id);
        state.pendingDeletions = state.pendingDeletions.filter(item => item !== pending);
        return data({ product: current });
      }
      if (!current.gallery.some(item => item.id === payload.upload_id)) return unsupported('Removed an unknown thumbnail.');
      current.gallery = current.gallery.filter(item => item.id !== payload.upload_id);
      if (hideBeforeDeleteFailure) {
        hideBeforeDeleteFailure = false;
        state.pendingDeletions.push({ product_id: current.id, id: String(payload.upload_id), filename: `${payload.upload_id}.png` });
        return json({ error: { code: 'STORAGE_ERROR', message: 'The thumbnail is hidden, but stored cleanup failed. Please retry removal.' } }, 502);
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
  await expect(editor.getByRole('heading', { name: 'Product thumbnails', exact: true })).toBeVisible();
  return editor;
}

test.afterEach(async ({ page }) => {
  const state = boundaries.get(page);
  expect(state?.pageErrors, 'The gallery UI should have no uncaught errors').toEqual([]);
  expect(state?.unsupported, 'Only supported external boundary calls should be made').toEqual([]);
});

test('admin uploads, reorders, changes cover and removes thumbnails without losing unsaved product details', async ({ page, isMobile }) => {
  const state = await boundary(page);
  let editor = await openEditor(page);
  const title = editor.getByLabel('Gift title', { exact: true });
  await title.fill('Our Valentine draft');
  const input = editor.getByLabel('Upload thumbnails', { exact: true });
  await expect(input).toHaveAttribute('multiple', '');
  await expect(input).toHaveAttribute('accept', /image\/jpeg/);
  await expect(input).toHaveAttribute('accept', /image\/png/);
  await expect(input).toHaveAttribute('accept', /image\/webp/);
  await input.setInputFiles([file(), file('second-memory.png')]);
  await expect(editor.locator('img')).toHaveCount(4);
  expect(state.uploads).toHaveLength(2);
  expect(state.uploads.every(upload => upload.body?.equals(png))).toBe(true);
  expect(state.calls.filter(call => call.action === 'admin.catalog.media.prepare').map(call => call.payload)).toEqual([
    { product_id: 'xxx1', filename: 'new-memories.png', content_type: 'image/png', size_bytes: png.length },
    { product_id: 'xxx1', filename: 'second-memory.png', content_type: 'image/png', size_bytes: png.length },
  ]);
  await expect(title).toHaveValue('Our Valentine draft');
  await editor.getByRole('button', { name: 'Make thumbnail 3 cover', exact: true }).click();
  await expect(editor.locator('img').first()).toHaveAttribute('src', imageUrl('uploaded-1'));
  await editor.getByRole('button', { name: 'Move thumbnail 4 earlier', exact: true }).click();
  await expect(editor.locator('img').nth(2)).toHaveAttribute('src', imageUrl('uploaded-2'));
  await editor.getByRole('button', { name: 'Move thumbnail 2 later', exact: true }).click();
  await expect(editor.locator('img').nth(2)).toHaveAttribute('src', imageUrl('valentine-cover'));
  await editor.getByLabel('Thumbnail 1 description', { exact: true }).fill('Our new Valentine cover');
  await editor.getByRole('button', { name: 'Save description for thumbnail 1', exact: true }).click();
  await expect(editor.locator('img').first()).toHaveAttribute('alt', 'Our new Valentine cover');
  await editor.getByRole('button', { name: 'Remove thumbnail 4', exact: true }).click();
  await expect(editor.locator('img')).toHaveCount(3);
  await expect(title).toHaveValue('Our Valentine draft');
  expect(state.calls.filter(call => call.action === 'admin.catalog.update')).toEqual([]);
  expect(state.products[0].gallery.map(image => image.id)).toEqual(['uploaded-1', 'uploaded-2', 'valentine-cover']);
  await editor.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(page.getByLabel('Gift title', { exact: true })).toHaveValue('Our Valentine draft');
  await expect.poll(() => state.products[0].title).toBe('Our Valentine draft');
  await page.reload();
  await page.getByRole('button', { name: 'Edit gift Our Valentine draft', exact: true }).click();
  editor = page.getByRole('article', { name: 'Our Valentine draft', exact: true });
  await expect(editor.locator('img')).toHaveCount(3);
  await expect(editor.locator('img').first()).toHaveAttribute('src', imageUrl('uploaded-1'));
  await expect(editor.getByLabel('Thumbnail 1 description', { exact: true })).toHaveValue('Our new Valentine cover');
  expect(await editor.locator('img').evaluateAll(images => images.map(image => image.getAttribute('src')))).toEqual([imageUrl('uploaded-1'), imageUrl('uploaded-2'), imageUrl('valentine-cover')]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await editor.screenshot({ path: `/tmp/product-gallery-admin-${isMobile ? 'mobile' : 'desktop'}.png` });
});

test('admin rejects invalid uploads before API calls and preserves gallery after a failed action', async ({ page }) => {
  const state = await boundary(page);
  const editor = await openEditor(page);
  const input = editor.getByLabel('Upload thumbnails', { exact: true });
  const mediaCalls = () => state.calls.filter(call => call.action.startsWith('admin.catalog.media.') && call.action !== 'admin.catalog.media.pending');
  await input.setInputFiles({ name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(editor.getByRole('alert')).toBeVisible();
  expect(mediaCalls()).toHaveLength(0);
  await input.setInputFiles({ name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(editor.getByRole('alert')).toContainText(/5|size|large/i);
  expect(mediaCalls()).toHaveLength(0);
  await input.setInputFiles(Array.from({ length: 9 }, (_, index) => file(`memory-${index}.png`)));
  await expect(editor.getByRole('alert')).toContainText(/10|ten|maximum|limit/i);
  expect(mediaCalls()).toHaveLength(0);
  await expect(editor.locator('img')).toHaveCount(2);
  await editor.getByLabel('Gift title', { exact: true }).fill('Retain this title');
  state.failNextAction = 'admin.catalog.media.delete';
  await editor.getByRole('button', { name: 'Remove thumbnail 1', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('thumbnail change could not be saved');
  await expect(editor.locator('img')).toHaveCount(2);
  await expect(editor.locator('img').first()).toHaveAttribute('src', imageUrl('valentine-cover'));
  await expect(editor.getByLabel('Gift title', { exact: true })).toHaveValue('Retain this title');
  await expect(editor.getByRole('button', { name: 'Remove thumbnail 1', exact: true })).toBeEnabled();
  await editor.getByRole('button', { name: 'Remove thumbnail 1', exact: true }).click();
  await expect(editor.locator('img')).toHaveCount(1);
  await expect(editor.locator('img').first()).toHaveAttribute('src', imageUrl('valentine-letter'));
});

test('admin recovers a lost signed upload response when retry reports the existing file', async ({ page }) => {
  const state = await boundary(page, { loseFirstUploadResponse: true });
  const editor = await openEditor(page);
  await editor.getByLabel('Upload thumbnails', { exact: true }).setInputFiles(file());
  await expect(editor.getByRole('alert')).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Retry upload', exact: true })).toBeVisible();
  await expect(editor.locator('img')).toHaveCount(2);
  expect(state.uploads).toHaveLength(1);
  expect(state.uploads[0].body?.equals(png)).toBe(true);
  await editor.getByRole('button', { name: 'Retry upload', exact: true }).click();
  await expect(editor.locator('img')).toHaveCount(3);
  await expect(editor.getByRole('button', { name: 'Retry upload', exact: true })).toHaveCount(0);
  expect(state.uploads[0].attempts).toBe(2);
  expect(state.calls.filter(call => call.action === 'admin.catalog.media.prepare')).toHaveLength(1);
  expect(state.calls.filter(call => call.action === 'admin.catalog.media.complete')).toHaveLength(1);
  expect(state.products[0].gallery.filter(image => image.id === 'uploaded-1')).toHaveLength(1);
});

test('admin resumes hidden thumbnail removal after refresh and completes stored cleanup', async ({ page }) => {
  const state = await boundary(page, { hideBeforeDeleteFailure: true });
  let editor = await openEditor(page);
  await editor.getByRole('button', { name: 'Remove thumbnail 1', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('stored cleanup failed');
  expect(state.products[0].gallery.map(image => image.id)).toEqual(['valentine-letter']);
  await page.reload();
  await page.getByRole('button', { name: 'Edit gift Valentine Edition', exact: true }).click();
  editor = page.getByRole('article', { name: 'Valentine Edition', exact: true });
  await expect(editor.locator('img')).toHaveCount(1);
  const retry = editor.getByRole('button', { name: /Retry removal.*valentine-cover\.png/ });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(editor.locator('img')).toHaveCount(1);
  expect(state.pendingDeletions).toEqual([]);
  expect(state.cleaned).toEqual(['valentine-cover']);
  expect(state.calls.filter(call => call.action === 'admin.catalog.media.delete').map(call => call.payload)).toEqual([
    { product_id: 'xxx1', upload_id: 'valentine-cover' },
    { product_id: 'xxx1', upload_id: 'valentine-cover' },
  ]);
});

test('storefront cycles only each product gallery and renders an honest empty artwork state', async ({ page, isMobile }) => {
  await boundary(page);
  await page.goto('/gifts');
  await expect(page).toHaveTitle('Digital Gift Storefront — Forever Link');
  const store = page.getByRole('region', { name: 'Gifts for every feeling.' });
  await expect(store.getByRole('article')).toHaveCount(3);
  const valentine = store.locator('[data-gift="xxx1"]');
  const melody = store.locator('[data-gift="xxx2"]');
  const empty = store.locator('[data-gift="xxx3"]');
  const image = valentine.getByRole('link', { name: 'View Valentine Edition', exact: true }).locator('img');
  await expect(image).toHaveAttribute('src', imageUrl('valentine-cover'));
  await expect(image).toHaveAttribute('alt', 'Valentine cover');
  await expect(valentine.getByRole('button', { name: /^Show Valentine Edition artwork/ })).toHaveCount(2);
  await valentine.getByRole('button', { name: 'Show Valentine Edition artwork 2', exact: true }).click();
  await expect(image).toHaveAttribute('src', imageUrl('valentine-letter'));
  await expect(image).toHaveAttribute('alt', 'Valentine letter');
  await expect(valentine.getByRole('button', { name: 'Show Valentine Edition artwork 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(melody.locator('img')).toHaveAttribute('src', imageUrl('melody-cover'));
  await melody.getByRole('button', { name: 'Show Melody Secret artwork 2', exact: true }).click();
  await expect(melody.locator('img')).toHaveAttribute('src', imageUrl('melody-song'));
  await expect(image).toHaveAttribute('src', imageUrl('valentine-letter'));
  await valentine.getByRole('button', { name: 'Show Valentine Edition artwork 1', exact: true }).click();
  await expect(image).toHaveAttribute('src', imageUrl('valentine-cover'));
  const artwork = valentine.getByRole('link', { name: 'View Valentine Edition', exact: true });
  await artwork.focus();
  await artwork.press('ArrowRight');
  await expect(image).toHaveAttribute('src', imageUrl('valentine-letter'));
  await artwork.press('ArrowLeft');
  await expect(image).toHaveAttribute('src', imageUrl('valentine-cover'));
  await expect(page).toHaveURL('/gifts');
  if (isMobile) {
    await artwork.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const point = (fraction: number) => new Touch({ identifier: 1, target: element, clientX: bounds.left + bounds.width * fraction, clientY: bounds.top + bounds.height / 2 });
      const start = point(0.8), end = point(0.2);
      element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }));
      element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [end] }));
    });
    await expect(image).toHaveAttribute('src', imageUrl('valentine-letter'));
    await artwork.click();
    await expect(page).toHaveURL('/gifts');
  }
  await expect(empty.getByText('Artwork coming soon', { exact: true })).toBeVisible();
  await expect(empty.locator('img')).toHaveCount(0);
  await expect(empty.getByRole('button', { name: /artwork/i })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.screenshot({ path: `/tmp/product-gallery-${isMobile ? 'mobile' : 'desktop'}.png`, fullPage: true });
});
