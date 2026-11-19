import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { tinyPng } from './helpers/photo-fixtures';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const photoIds = ['1a2463c7-2134-4bfa-b479-d9fc3487bb41', '2a2463c7-2134-4bfa-b479-d9fc3487bb42', '3a2463c7-2134-4bfa-b479-d9fc3487bb43'];
const musicId = '4a2463c7-2134-4bfa-b479-d9fc3487bb44';
const replacementId = '5a2463c7-2134-4bfa-b479-d9fc3487bb45';
const now = '2026-11-09T10:00:00.000Z';
const shareUrl = 'https://hold-me-close.example/#gift=private-share-token';
const previewUrl = 'https://hold-me-close.example/#preview=private-owner-session';

async function selectOrder(page: Page) {
  const card = page.getByRole('article').filter({ hasText: 'FL-O-HOLD123' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /^View (order|draft) / }).click();
  const resume = page.getByRole('button', { name: 'Continue personalising', exact: true });
  if (await resume.isVisible()) await resume.click();
  await expect(page.getByRole('button', { name: 'Back to my orders', exact: true })).toBeVisible();
  return card;
}

async function setup(page: Page, options: { version?: number; locked?: boolean; released?: boolean; role?: string; failPrepare?: boolean; releaseOnPrepare?: boolean; privateGrace?: boolean; dispatchPending?: boolean } = {}) {
  await setupBackendBoundary(page, { signedIn: true });
  const version = options.version ?? 2;
  const order = { id: orderId, reference: 'FL-O-HOLD123', product_id: 'xxx3', product_title: 'Hold Me Close', template_key: 'hold-me-close', template_version: version, kind: 'paid', status: options.released ? 'RELEASED' : 'ACCEPTED', fulfilment_status: options.released ? 'released' : options.locked ? 'submitted' : 'draft', role: options.role ?? 'purchaser_owner', amount_minor: 6900, currency: 'INR', created_at: now, paid_at: options.released ? now : null, ready_at: null, delivered_at: null, expires_at: options.released ? '2099-11-09T10:00:00.000Z' : null, released_at: options.released ? now : null, hosting_active: Boolean(options.released), artifact_available: Boolean(options.released) && !options.dispatchPending };
  if (options.privateGrace) Object.assign(order, { expires_at: '2026-11-01T10:00:00.000Z', retention_until: '2099-11-09T10:00:00.000Z', hosting_active: false, artifact_available: false });
  let locked = Boolean(options.locked);
  let data: Record<string, unknown> = { recipient: 'Alex', sender: 'Sam', message: 'A letter just for you.', photos: [...photoIds], music: musicId };
  let uploads = [...photoIds.map((id, index) => ({ id, filename: `memory-${index + 1}.jpg`, content_type: 'image/jpeg', size_bytes: 1024, status: 'ready' })), { id: musicId, filename: 'our-song.mp3', content_type: 'audio/mpeg', size_bytes: 2048, status: 'ready' }];
  const commands: { action: string; payload: Record<string, unknown> }[] = [];
  await page.route(api, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const command = route.request().postDataJSON();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const json = (result: unknown, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(result) });
    commands.push(command);
    if (command.action === 'orders.list') return json({ data: { orders: [order], tickets: [], payments: [] } });
    if (command.action === 'personalizations.get') return json({ data: { template_key: 'hold-me-close', template_version: version, personalization: { schema_version: version, data, locked_at: locked ? now : null, submitted_at: locked ? now : null }, uploads } });
    if (command.action === 'personalizations.update') { data = command.payload.data; return json({ data: { saved: true } }); }
    if (command.action === 'personalizations.lock') { locked = true; order.fulfilment_status = 'submitted'; return json({ data: { locked: true } }); }
    if (command.action === 'uploads.delete') { uploads = uploads.filter(upload => upload.id !== command.payload.upload_id); return json({ data: { deleted: true } }); }
    if (command.action === 'uploads.prepare') return json({ data: { upload: { id: replacementId, filename: command.payload.filename, content_type: command.payload.content_type, signed_url: 'https://upload.example/private-file' } } });
    if (command.action === 'uploads.complete') { uploads.push({ id: replacementId, filename: 'replacement.webp', content_type: 'image/webp', size_bytes: 1024, status: 'ready' }); return json({ data: { ready: true } }); }
    if (command.action === 'gifts.prepare') {
      if (options.releaseOnPrepare) { order.released_at = now; order.hosting_active = true; order.artifact_available = true; }
      return options.failPrepare ? json({ error: { message: 'Your gift could not be prepared. Try again.' } }, 503) : json({ data: { prepared: true, released: Boolean(order.released_at), viewable: order.artifact_available } });
    }
    if (command.action === 'gifts.preview') return json({ data: { url: previewUrl, preview: true, expires_at: '2099-11-09T10:00:00.000Z' } });
    if (command.action === 'gifts.link') return order.released_at && order.artifact_available ? json({ data: { url: shareUrl } }) : json({ error: { message: 'This gift is not available to share yet.' } }, 409);
    if (command.action === 'personalizations.pin') return json({ data: { updated: true } });
    if (command.action === 'reviews.eligibility') return json({ data: { reviews: [], orders: [] } });
    return route.fallback();
  });
  await page.route('https://upload.example/**', route => route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'PUT, OPTIONS' } }));
  await page.goto('/account#orders');
  const card = await selectOrder(page);
  return { card, commands };
}

test('Hold schema 2 saves the letter, optional finale and exactly three ordered photo slots', async ({ page }, testInfo) => {
  const { card, commands } = await setup(page);
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Preview private gift', exact: true })).toHaveCount(0);
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  await expect(card.getByLabel('Your letter', { exact: true })).toHaveAttribute('maxlength', '10000');
  await card.getByLabel('Final message (optional)', { exact: true }).fill('One more hug, whenever you need it.');
  await expect(card.getByLabel('Final message (optional)', { exact: true })).toHaveAttribute('maxlength', '1000');
  await expect(card.getByRole('group', { name: /^Photo [123]$/ })).toHaveCount(3);
  await expect(card.locator('input[type=file]')).toHaveCount(4);
  await expect(card.locator('input[type=file][accept*="video"]')).toHaveCount(0);
  const first = card.getByRole('group', { name: 'Photo 1', exact: true });
  const second = card.getByRole('group', { name: 'Photo 2', exact: true });
  const third = card.getByRole('group', { name: 'Photo 3', exact: true });
  await second.getByRole('button', { name: 'Remove photo 2', exact: true }).click();
  await expect(third).toContainText('memory-3.jpg');
  await card.getByRole('checkbox').check();
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  await second.getByLabel('Upload photo 2', { exact: true }).setInputFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: tinyPng() });
  await expect(second).toContainText('replacement.webp');
  await third.getByRole('button', { name: 'Move photo 3 earlier', exact: true }).click();
  await expect(second).toContainText('memory-3.jpg');
  await card.getByText('Unused private uploads (1)', { exact: true }).click();
  await card.getByRole('button', { name: 'Delete unused memory-2.jpg', exact: true }).click();
  await expect(card.getByText('Unused private uploads (1)', { exact: true })).toHaveCount(0);
  expect(commands.filter(command => command.action === 'uploads.delete').map(command => command.payload.upload_id)).toEqual([photoIds[1]]);
  await expect(second).toContainText('memory-3.jpg');
  await card.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload).toMatchObject({ schema_version: 2, data: { photos: [photoIds[0], photoIds[2], replacementId], music: musicId, final_message: 'One more hug, whenever you need it.' } });
  await page.screenshot({ path: testInfo.outputPath('hold-personalization.png'), fullPage: true });
  await second.screenshot({ path: testInfo.outputPath('hold-photo-slot.png') });
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card).toContainText('Your reviewed content is locked.');
  expect(commands.some(command => command.action === 'gifts.prepare')).toBe(false);
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toHaveCount(0);
  await expect(first).toContainText('memory-1.jpg');
});

test('previous purchasers cannot access the current owner gift controls', async ({ page }) => {
  const { card, commands } = await setup(page, { locked: true, released: true, role: 'purchaser' });
  await expect(card.getByRole('button', { name: 'Open gift', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  await expect(card.getByLabel('New gift PIN', { exact: true })).toHaveCount(0);
  expect(commands.some(command => command.action.startsWith('gifts.'))).toBe(false);
});

test('schema 1 keeps its existing editor and broad private-file upload', async ({ page }) => {
  const { card } = await setup(page, { version: 1 });
  await card.getByText('Edit personalization', { exact: true }).click();
  await expect(card.getByLabel('Your message', { exact: true })).toBeVisible();
  await expect(card.getByLabel('Add a file', { exact: true })).toHaveAttribute('accept', /video\/mp4,application\/pdf/);
  await expect(card.getByLabel('Final message (optional)', { exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toHaveCount(0);
});

test('private preparation and preview never imply payment, release or a public share link', async ({ page }) => {
  const { card, commands } = await setup(page, { locked: true });
  await expect(card.getByRole('button', { name: 'Preview private gift', exact: true })).toBeDisabled();
  await card.getByRole('button', { name: 'Prepare gift', exact: true }).click();
  await expect(card).toContainText('Gift prepared privately. Hosting has not started.');
  await card.getByRole('button', { name: 'Preview private gift', exact: true }).click();
  await expect(card.getByRole('link', { name: 'Open private preview', exact: true })).toHaveAttribute('href', previewUrl);
  await expect(card).toContainText('Private preview does not start hosting.');
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  expect(commands.some(command => command.action === 'gifts.link')).toBe(false);
});

test('reopened submitted orders can prepare without a separate lock timestamp in the order response', async ({ page }) => {
  const { card } = await setup(page, { locked: true });
  await page.reload();
  await selectOrder(page);
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toBeEnabled();
  await card.getByRole('button', { name: 'Prepare gift', exact: true }).click();
  await card.getByRole('button', { name: 'Preview private gift', exact: true }).click();
  await expect(card.getByRole('link', { name: 'Open private preview', exact: true })).toHaveAttribute('href', previewUrl);
});

test('reopened released orders can preview immediately while public sharing awaits dispatch', async ({ page }) => {
  const { card, commands } = await setup(page, { locked: true, released: true, dispatchPending: true });
  await page.reload();
  await selectOrder(page);
  await expect(card.getByRole('button', { name: 'Preview private gift', exact: true })).toBeEnabled();
  await card.getByRole('button', { name: 'Preview private gift', exact: true }).click();
  await expect(card.getByRole('link', { name: 'Open private preview', exact: true })).toHaveAttribute('href', previewUrl);
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  expect(commands.some(command => command.action === 'gifts.prepare' || command.action === 'gifts.link')).toBe(false);
  await page.screenshot({ path: `/tmp/hold-preview-reopened-${test.info().project.name}.png`, fullPage: false });
});

test('released current owners retrieve the stable share link and can change or remove the PIN', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (value: string) => { (window as unknown as { copiedShare: string }).copiedShare = value; } }, configurable: true }); });
  const { card, commands } = await setup(page, { locked: true, released: true });
  await card.getByRole('button', { name: 'Open gift', exact: true }).click();
  await expect(card.getByRole('link', { name: 'Open gift', exact: true })).toHaveAttribute('href', shareUrl);
  await card.getByRole('button', { name: 'Copy share link', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { copiedShare: string }).copiedShare)).toBe(shareUrl);
  await card.getByLabel('New gift PIN', { exact: true }).fill('123456');
  await card.getByRole('button', { name: 'Save gift PIN', exact: true }).click();
  expect(commands.filter(command => command.action === 'personalizations.pin').at(-1)?.payload).toEqual({ order_id: orderId, pin: '123456' });
  await card.getByRole('button', { name: 'Remove gift PIN', exact: true }).click();
  expect(commands.filter(command => command.action === 'personalizations.pin').at(-1)?.payload).toEqual({ order_id: orderId, pin: null });
  await expect(card).toContainText('The gift link stays the same.');
});

test('failed preparation stays retryable and does not unlock preview', async ({ page }) => {
  const { card } = await setup(page, { locked: true, failPrepare: true });
  await card.getByRole('button', { name: 'Prepare gift', exact: true }).click();
  await expect(card.getByRole('alert')).toContainText('could not be prepared');
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toBeEnabled();
  await expect(card.getByRole('button', { name: 'Preview private gift', exact: true })).toBeDisabled();
});

test('a server-confirmed release during preparation refreshes hosting and share availability', async ({ page }) => {
  const { card } = await setup(page, { locked: true, releaseOnPrepare: true });
  await card.getByRole('button', { name: 'Prepare gift', exact: true }).click();
  await expect(card).toContainText('Gift prepared and released. Hosting has started.');
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toBeVisible();
});

test('released owners can manage the PIN during private grace while viewing and sharing stay closed', async ({ page }) => {
  const { card, commands } = await setup(page, { locked: true, released: true, privateGrace: true });
  await card.getByLabel('New gift PIN', { exact: true }).fill('654321');
  await card.getByRole('button', { name: 'Save gift PIN', exact: true }).click();
  expect(commands.filter(command => command.action === 'personalizations.pin').at(-1)?.payload).toEqual({ order_id: orderId, pin: '654321' });
  await expect(card.getByRole('button', { name: 'Remove gift PIN', exact: true })).toBeVisible();
  await expect(card).toContainText('Your gift is in private grace. PIN changes do not reopen viewing or sharing.');
  await expect(card.getByRole('button', { name: 'Open gift', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Preview private gift', exact: true })).toBeDisabled();
});

test('released owners awaiting gift-ready dispatch can manage the PIN while public gift access stays closed', async ({ page }) => {
  const { card, commands } = await setup(page, { locked: true, released: true, dispatchPending: true });
  await expect(card.getByRole('button', { name: 'Open gift', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Copy share link', exact: true })).toHaveCount(0);
  await expect(card.getByLabel('New gift PIN', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Remove gift PIN', exact: true })).toBeVisible();
  await expect(card).not.toContainText('Your gift is in private grace.');
  expect(commands.some(command => command.action === 'gifts.link')).toBe(false);
});
