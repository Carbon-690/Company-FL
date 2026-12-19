import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { musicTone, musicWithLargeTag, startsWithMp3Frame } from './helpers/music-fixtures';
import { tinyPng } from './helpers/photo-fixtures';

const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api';
const orderId = '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8';
const photoIds = [1, 2, 3, 4, 5].map(number => `${number}a2463c7-2134-4bfa-b479-d9fc3487bb4${number}`);
const musicIds = ['6a2463c7-2134-4bfa-b479-d9fc3487bb46', '7a2463c7-2134-4bfa-b479-d9fc3487bb47'];
const replacementId = '8a2463c7-2134-4bfa-b479-d9fc3487bb48';
const now = '2026-11-10T10:00:00.000Z';
const reviewConfirmation = 'I have checked my words and files. Lock this content for my order.';
type Product = 'promises-i-made' | 'warm-of-kiss' | 'melody-secret' | 'valentine-edition';
const titles: Record<Product, string> = { 'promises-i-made': 'Promises I made', 'warm-of-kiss': 'Warm of Kiss', 'melody-secret': 'Melody Secret', 'valentine-edition': 'Valentine Edition' };

async function setup(page: Page, template: Product, initial: Record<string, unknown>, options: { version?: number; locked?: boolean } = {}) {
  await setupBackendBoundary(page, { signedIn: true });
  const version = options.version ?? 2;
  const order = { id: orderId, reference: 'FL-O-PRODUCTS', product_id: 'product', product_title: titles[template], template_key: template, template_version: version, kind: 'paid', status: 'ACCEPTED', fulfilment_status: options.locked ? 'submitted' : 'draft', role: 'purchaser_owner', amount_minor: 6900, currency: 'INR', created_at: now, paid_at: options.locked ? now : null, ready_at: null, delivered_at: null, expires_at: null };
  let locked = Boolean(options.locked), data = initial;
  let uploads = [...photoIds.map((id, index) => ({ id, filename: `memory-${index + 1}.jpg`, content_type: 'image/jpeg', size_bytes: 1024, status: 'ready' })), ...musicIds.map((id, index) => ({ id, filename: `song-${index + 1}.mp3`, content_type: 'audio/mpeg', size_bytes: 2048, status: 'ready' }))];
  let prepared: { id: string; filename: string; content_type: string; size_bytes: number; status: string };
  const commands: { action: string; payload: Record<string, unknown> }[] = [];
  const uploadedFiles: { type: string; bytes: Buffer }[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(api, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const command = route.request().postDataJSON();
    const json = (result: unknown) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify({ data: result }) });
    commands.push(command);
    if (command.action === 'orders.list') return json({ orders: [order], tickets: [], payments: [] });
    if (command.action === 'personalizations.get') return json({ template_key: template, template_version: version, personalization: { schema_version: version, data, locked_at: locked ? now : null, submitted_at: locked ? now : null }, uploads });
    if (command.action === 'personalizations.update') { data = command.payload.data; return json({ saved: true }); }
    if (command.action === 'personalizations.lock') { locked = true; return json({ locked: true }); }
    if (command.action === 'uploads.prepare') { prepared = { id: replacementId, filename: command.payload.filename, content_type: command.payload.content_type, size_bytes: command.payload.size_bytes, status: 'ready' }; return json({ upload: { ...prepared, signed_url: 'https://upload.example/product-file' } }); }
    if (command.action === 'uploads.complete') { uploads.push(prepared); return json({ ready: true }); }
    if (command.action === 'uploads.delete') { uploads = uploads.filter(file => file.id !== command.payload.upload_id); return json({ deleted: true }); }
    if (command.action === 'reviews.eligibility') return json({ reviews: [], orders: [] });
    return route.fallback();
  });
  await page.route('https://upload.example/**', route => {
    const request = route.request();
    if (request.method() === 'PUT') uploadedFiles.push({ type: request.headers()['content-type'], bytes: request.postDataBuffer()! });
    return route.fulfill({ status: request.method() === 'OPTIONS' ? 204 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'PUT, OPTIONS' } });
  });
  await page.goto('/account#orders');
  const card = page.getByRole('article').filter({ hasText: 'FL-O-PRODUCTS' });
  async function openEditor() {
    await expect(card).toBeVisible();
    if (!await card.getByRole('region', { name: 'Order summary' }).isVisible()) {
      await card.getByRole('button', { name: /^View draft / }).click();
      await page.getByRole('button', { name: 'Continue personalising', exact: true }).click();
    }
    await expect(page.getByRole('button', { name: 'Back to my orders', exact: true })).toBeVisible();
    await card.getByRole('button', { name: 'Edit details', exact: true }).click();
    await expect(card.getByRole('button', { name: 'Save draft', exact: true })).toBeVisible();
  }
  if (options.locked) await card.getByRole('button', { name: /^View order / }).click();
  else await openEditor();
  return { card, commands, errors, uploadedFiles, openEditor };
}

test('Promises pairs five bounded promises with five ordered private photos and preserves replacements', async ({ page }) => {
  const { card, commands, errors } = await setup(page, 'promises-i-made', { recipient: 'Alex', promises: ['One', 'Two', 'Three', 'Four', 'Five'], photos: [...photoIds] });
  await expect(card.getByRole('group', { name: /^Photo [1-5]$/ })).toHaveCount(5);
  await expect(card.getByLabel('Your name', { exact: true })).toHaveCount(0);
  await expect(card.getByLabel('Your message', { exact: true })).toHaveCount(0);
  await expect(card.getByLabel('Upload music', { exact: true })).toHaveCount(0);
  for (let number = 1; number <= 5; number++) await expect(card.getByLabel(`Promise ${number}`, { exact: true })).toHaveAttribute('maxlength', '1000');
  await card.getByLabel('Promise 5', { exact: true }).fill('I will always make time for us.');
  await card.getByRole('checkbox').check();
  await card.getByRole('button', { name: 'Remove photo 3', exact: true }).click();
  await expect(card.getByRole('group', { name: 'Photo 4', exact: true })).toContainText('memory-4.jpg');
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  await card.getByLabel('Upload photo 3', { exact: true }).setInputFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: tinyPng() });
  await expect(card.getByRole('group', { name: 'Photo 3', exact: true })).toContainText('replacement.webp');
  await card.getByRole('button', { name: 'Move photo 5 earlier', exact: true }).click();
  await expect(card.getByRole('group', { name: 'Photo 4', exact: true })).toContainText('memory-5.jpg');
  await expect(card.getByLabel('Choose photo 2', { exact: true }).locator(`option[value="${photoIds[0]}"]`)).toHaveCount(0);
  await card.locator('summary').filter({ hasText: /^Unused private uploads/ }).click();
  await card.getByRole('button', { name: 'Delete unused memory-3.jpg', exact: true }).click();
  await card.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload).toMatchObject({ schema_version: 2, data: { recipient: 'Alex', promises: ['One', 'Two', 'Three', 'Four', 'I will always make time for us.'], photos: [photoIds[0], photoIds[1], replacementId, photoIds[4], photoIds[3]] } });
  expect(commands.filter(command => command.action === 'uploads.delete').map(command => command.payload.upload_id)).toEqual([photoIds[2]]);
  await page.screenshot({ path: `/tmp/promises-form-${test.info().project.name}.png`, fullPage: true });
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card).toContainText('Your reviewed content is locked.');
  await expect(card.getByRole('region', { name: 'Saved personalisation' })).toContainText('I will always make time for us.');
  await expect(card.getByLabel('Promise 1', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Warm uses photos only, saves an empty draft, and locks only five distinct ready photos', async ({ page }) => {
  const { card, commands, errors } = await setup(page, 'warm-of-kiss', {});
  await expect(card.getByRole('group', { name: /^Photo [1-5]$/ })).toHaveCount(5);
  await expect(card.getByLabel('Their name', { exact: true })).toHaveCount(0);
  await expect(card.getByLabel('Your name', { exact: true })).toHaveCount(0);
  await expect(card.locator('textarea')).toHaveCount(0);
  await expect(card.locator('input[type=file]')).toHaveCount(5);
  await card.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload.data).toEqual({});
  await card.getByRole('checkbox').check();
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  for (let index = 0; index < photoIds.length; index++) {
    await card.getByLabel(`Choose photo ${index + 1}`, { exact: true }).selectOption(photoIds[index]);
    await expect(card.getByRole('group', { name: `Photo ${index + 1}`, exact: true })).toContainText(`memory-${index + 1}.jpg`);
  }
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeEnabled();
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card).toContainText('Your reviewed content is locked.');
  expect(errors).toEqual([]);
});

test('Melody validates the optional username and preserves two optional ordered music slots', async ({ page }) => {
  const { card, commands, errors, uploadedFiles } = await setup(page, 'melody-secret', { recipient: 'Alex', message: 'This song is for you.', music: [...musicIds] });
  const existingSongs = card.getByRole('checkbox', { name: 'Use existing songs', exact: true });
  await expect(existingSongs).not.toBeChecked();
  await expect(card.getByRole('group', { name: /^Music [12]$/ })).toHaveCount(2);
  await expect(card.getByRole('group', { name: /^Photo/ })).toHaveCount(0);
  await expect(card.getByLabel('Your name', { exact: true })).toHaveCount(0);
  await expect(card.getByLabel('Your message', { exact: true })).toHaveAttribute('maxlength', '10000');
  const username = card.getByLabel('Instagram reply username (optional)', { exact: true });
  await expect(username).toHaveAttribute('maxlength', '30');
  await username.fill('https://instagram.com/alex');
  await card.getByRole('checkbox', { name: reviewConfirmation, exact: true }).check();
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  await username.fill('alex.music_1');
  await card.getByRole('button', { name: 'Move music 2 earlier', exact: true }).click();
  await expect(card.getByRole('group', { name: 'Music 1', exact: true })).toContainText('song-2.mp3');
  await expect(card.getByLabel('Choose music 2', { exact: true }).locator(`option[value="${musicIds[1]}"]`)).toHaveCount(0);
  await existingSongs.check();
  const largeSong = await musicWithLargeTag();
  await card.getByLabel('Upload music 2', { exact: true }).setInputFiles({ name: 'replacement.mp3', mimeType: 'audio/mpeg', buffer: largeSong });
  await expect(card.getByRole('group', { name: 'Music 2', exact: true })).toContainText('replacement.mp3');
  await expect(existingSongs).not.toBeChecked();
  expect(uploadedFiles).toHaveLength(1);
  expect(uploadedFiles[0].bytes.length).toBeLessThanOrEqual(largeSong.length * 0.8);
  expect(commands.find(command => command.action === 'uploads.prepare')?.payload).toMatchObject({ filename: 'replacement.mp3', content_type: uploadedFiles[0].type, size_bytes: uploadedFiles[0].bytes.length });
  await card.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload).toMatchObject({ schema_version: 2, data: { instagram: 'alex.music_1', music: [musicIds[1], replacementId] } });
  await card.getByRole('button', { name: 'Remove music 1', exact: true }).click();
  await expect(card.getByRole('group', { name: 'Music 2', exact: true })).toContainText('replacement.mp3');
  await card.getByRole('button', { name: 'Remove music 2', exact: true }).click();
  await expect(existingSongs).toBeChecked();
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeEnabled();
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card).toContainText('Your reviewed content is locked.');
  expect(commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload.data).toMatchObject({ music: [] });
  expect(errors).toEqual([]);
});

test('Melody saves the existing songs choice and restores both custom songs in order', async ({ page }) => {
  const { card, commands, openEditor } = await setup(page, 'melody-secret', { recipient: 'Alex', message: 'This song is for you.' });
  const existingSongs = card.getByRole('checkbox', { name: 'Use existing songs', exact: true });
  const saveDraft = card.getByRole('button', { name: 'Save draft', exact: true });
  const lock = card.getByRole('button', { name: 'Lock reviewed content' });
  const lastSaved = () => commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload.data;
  await expect(existingSongs).toBeChecked();
  await card.getByRole('checkbox', { name: reviewConfirmation, exact: true }).check();
  await expect(lock).toBeEnabled();
  await existingSongs.uncheck();
  await expect(lock).toBeDisabled();
  await expect(card.getByText('Add at least one song, or use the existing songs.')).toBeVisible();

  await existingSongs.check();
  await card.getByLabel('Choose music 1', { exact: true }).selectOption(musicIds[1]);
  await expect(existingSongs).not.toBeChecked();
  await card.getByLabel('Choose music 2', { exact: true }).selectOption(musicIds[0]);
  await existingSongs.check();
  await saveDraft.click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(lastSaved()).toMatchObject({ use_existing_songs: true, music: [musicIds[1], musicIds[0]] });

  await page.reload();
  await openEditor();
  await expect(existingSongs).toBeChecked();
  await expect(card.getByRole('group', { name: 'Music 1', exact: true })).toContainText('song-2.mp3');
  await expect(card.getByRole('group', { name: 'Music 2', exact: true })).toContainText('song-1.mp3');
  await existingSongs.uncheck();
  await saveDraft.click();
  await expect(card.getByRole('status')).toContainText('draft saved');
  expect(lastSaved()).toMatchObject({ music: [musicIds[1], musicIds[0]] });
  expect(lastSaved()).not.toHaveProperty('use_existing_songs');
});

for (const [extension, mimeType] of [
  ['m4a', 'audio/x-m4a'],
  ['aac', 'audio/aac'],
  ['ogg', 'audio/ogg'],
  ['opus', 'application/octet-stream'],
] as const) {
  test(`Melody uploads .${extension} as MP3 from the account editor`, async ({ page }) => {
    if (extension === 'ogg' || extension === 'opus') {
      await page.addInitScript(() => {
        const decode = OfflineAudioContext.prototype.decodeAudioData;
        OfflineAudioContext.prototype.decodeAudioData = function (audioData, success, error) {
          if (audioData.byteLength >= 4 && new DataView(audioData).getUint32(0) === 0x4f676753) {
            return Promise.reject(new DOMException('Ogg decoding is unavailable.', 'EncodingError'));
          }
          return decode.call(this, audioData, success, error);
        };
      });
    }
    const { card, commands, errors, uploadedFiles } = await setup(page, 'melody-secret', { recipient: 'Alex', message: 'This song is for you.', music: [...musicIds] });
    const picker = card.getByLabel('Upload music 2', { exact: true });
    await expect(picker).toHaveAttribute('accept', new RegExp(`[.]${extension}(?:,|$)`));
    await picker.setInputFiles({ name: `export.${extension}`, mimeType, buffer: await musicTone(extension) });
    await expect(card.getByRole('group', { name: 'Music 2', exact: true })).toContainText('export.mp3');
    expect(uploadedFiles).toHaveLength(1);
    expect(uploadedFiles[0].type).toBe('audio/mpeg');
    expect(startsWithMp3Frame(uploadedFiles[0].bytes)).toBe(true);
    expect(commands.filter(command => command.action === 'uploads.prepare').map(command => command.payload)).toMatchObject([
      { filename: 'export.mp3', content_type: 'audio/mpeg', size_bytes: uploadedFiles[0].bytes.length },
    ]);
    expect(errors).toEqual([]);
  });
}

test('Valentine requires real calendar dates, promise and bucket list, and keeps PIN outside content', async ({ page }) => {
  const { card, commands, errors } = await setup(page, 'valentine-edition', { recipient: 'Alex', sender: 'Sam', message: 'Our story.', photos: [...photoIds], first_meeting: '2025-02-30', first_date: '2025-03-01', proposal_date: '2025-04-01', promise: 'Always us.', bucket_list: 'See the sea together.' });
  await expect(card.getByRole('group', { name: /^Photo [1-5]$/ })).toHaveCount(5);
  await expect(card.getByLabel('Message under the scratch card', { exact: true })).toHaveAttribute('maxlength', '1000');
  await expect(card.getByLabel('Item 1', { exact: true })).toHaveAttribute('maxlength', '2000');
  await expect(card.getByLabel('Message after they tap Yes (optional)', { exact: true })).toHaveAttribute('maxlength', '1000');
  await card.getByRole('checkbox').check();
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  await card.getByLabel('First meeting', { exact: true }).fill('2024-02-29');
  await card.getByLabel('Item 1', { exact: true }).fill('');
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeDisabled();
  await card.getByLabel('Item 1', { exact: true }).fill('See the sea together.');
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeEnabled();
  await card.getByText('Add a note (optional)', { exact: true }).first().click();
  await card.getByLabel(/First meeting note/).fill('We met at the station.');
  await card.getByText('Add more items (optional)', { exact: true }).click();
  await card.getByLabel(/Item 3/).fill('Make a playlist.');
  await card.getByLabel('Message after they tap Yes (optional)', { exact: true }).fill('Every day, I choose you.');
  await card.getByLabel('Optional gift PIN', { exact: true }).fill('0123');
  await expect(card.getByRole('button', { name: 'Lock reviewed content' })).toBeEnabled();
  await page.screenshot({ path: `/tmp/valentine-form-${test.info().project.name}.png`, fullPage: true });
  await card.getByRole('button', { name: 'Lock reviewed content' }).click();
  await expect(card).toContainText('Your reviewed content is locked.');
  const update = commands.filter(command => command.action === 'personalizations.update').at(-1)?.payload;
  expect(update).toMatchObject({ schema_version: 2, pin: '0123', data: {
    first_meeting: '2024-02-29', first_date: '2025-03-01', proposal_date: '2025-04-01',
    first_meeting_note: 'We met at the station.', bucket_list: 'See the sea together.',
    bucket_list_extra: ['Make a playlist.'], final_message: 'Every day, I choose you.',
  } });
  expect(update?.data).not.toHaveProperty('pin');
  expect(errors).toEqual([]);
});

test('historical schema 1 product orders keep their broad existing editor', async ({ page }) => {
  const { card } = await setup(page, 'promises-i-made', { recipient: 'Alex', sender: 'Sam', message: 'Earlier content.' }, { version: 1 });
  await expect(card.getByLabel('Your name', { exact: true })).toHaveValue('Sam');
  await expect(card.getByLabel('Your message', { exact: true })).toHaveValue('Earlier content.');
  await expect(card.getByLabel('Add a file', { exact: true })).toHaveAttribute('accept', /video\/mp4,application\/pdf/);
  await expect(card.getByLabel('Promise 1', { exact: true })).toHaveCount(0);
});

for (const template of Object.keys(titles) as Product[]) test(`${template} exposes the private gift controls from its persisted version`, async ({ page }) => {
  const { card } = await setup(page, template, {}, { locked: true });
  await card.getByRole('button', { name: 'Review options' }).click();
  await expect(card.getByRole('dialog', { name: 'Gift preparation' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Prepare gift', exact: true })).toBeVisible();
});
