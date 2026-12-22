import { expect, test } from '@playwright/test';
import { tinyPng } from './helpers/photo-fixtures';
import { setupBackendBoundary } from './helpers/backend-fixtures';

const gifts = [
  ['hold-me-close', 'Hold Me Close', 3],
  ['melody-secret', 'Melody Secret', 0],
  ['night-sky-love', 'Constellation Love', 1],
  ['valentine-edition', 'Valentine Edition', 5],
  ['promises-i-made', 'Promises I made', 5],
  ['warm-of-kiss', 'Warm of Kiss', 5],
] as const;

for (const [key, title, count] of gifts) test(`${title} previews a private draft in place`, async ({ page, isMobile }, info) => {
  const slug = key === 'night-sky-love' ? 'constellation-love' : key;
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  // Observe the handoff before the child hydrates, without replacing the real scene.
  await page.addInitScript(() => {
    document.addEventListener('load', event => {
      const frame = event.target;
      if (!(frame instanceof HTMLIFrameElement) || !frame.dataset.draftPreview) return;
      const child = frame.contentWindow as Window & { playDraft: (data: unknown) => void };
      const play = child.playDraft;
      child.playDraft = data => {
        frame.dataset.testSnapshot = JSON.stringify(data);
        play(data);
      };
    }, true);
  });
  const { commands } = await setupBackendBoundary(page);
  await page.route('**/functions/v1/foreverlink-api', route => {
    if (route.request().method() !== 'POST' || route.request().postDataJSON().action !== 'catalog.list') return route.fallback();
    return route.fulfill({ json: { data: { products: [{
      id: key, title, slug, template_key: key, template_version: 2, published: true,
      kind: 'paid', currency: 'INR', price_minor: 6900,
    }], capabilities: { artifacts_enabled: true, delivery_channels: { email: true } } } } });
  });
  await page.goto('/personalise/' + slug);
  const live = page.getByRole('region', { name: 'Selected gift' });
  await expect(live).toContainText(title);
  await expect(page.getByText('Draft saved on this device', { exact: false }).first()).toBeVisible();
  if (isMobile) await page.screenshot({ path: info.outputPath('initial.png') });
  if (isMobile) await live.getByRole('button', { name: 'Live preview' }).click();
  await expect(live.locator('.draft-picture')).toBeVisible();
  await page.screenshot({ path: info.outputPath('editor.png') });
  const play = live.getByRole('button', { name: 'Play gift' });
  if (key === 'hold-me-close') {
    await play.click();
    await expect(page.locator('#sender')).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  if (key !== 'warm-of-kiss') {
    await page.locator('#recipient').fill('Anika');
    await expect(live).toContainText('For Anika');
  }
  if (key === 'hold-me-close' || key === 'valentine-edition') await page.locator('#sender').fill('Dev');
  if (key === 'night-sky-love') await page.locator('#story').fill('We always look for the same star.');
  if (key === 'melody-secret') await page.getByPlaceholder('reply.username').fill('private.reply');
  if (key === 'hold-me-close' || key === 'valentine-edition' || key === 'melody-secret') {
    await page.locator('#message').fill('Here is to all our walks home.');
    await expect(live).toContainText('Here is to all our walks home.');
  }
  if (key === 'valentine-edition') {
    for (const label of ['First meeting', 'First date', 'Proposal day']) await page.getByLabel(label, { exact: true }).fill('2024-12-01');
    await page.getByLabel('Message under the scratch card', { exact: true }).fill('Always tea for two.');
    await page.getByLabel('Item 1', { exact: true }).fill('A slow weekend.');
  }
  if (isMobile && key !== 'hold-me-close') await live.getByRole('button', { name: 'Live preview' }).click();
  for (let i = 1; i <= count; i++) {
    if (key === 'promises-i-made') {
      await page.getByLabel('Promise ' + i, { exact: true }).fill('I will make time for you ' + i);
      await expect(live).toContainText('I will make time for you ' + i);
    }
    await page.getByLabel('Choose photo ' + i, { exact: true }).setInputFiles({
      name: i + '.png', mimeType: 'image/png', buffer: tinyPng(i * 40, 80, 80),
    });
    await expect(page.locator('.photo-frame img')).toHaveCount(i);
  }
  await page.locator('#journey-form input[type=password]').fill('6183');
  await play.click();
  const modal = page.getByRole('dialog', { name: 'Your gift preview' });
  await expect(modal).toBeVisible();
  const preview = modal.frameLocator('iframe');
  await expect(preview.locator('#gift-content')).toBeVisible({ timeout: 10000 });
  const snapshot = JSON.parse((await modal.locator('iframe').getAttribute('data-test-snapshot'))!);
  expect(snapshot.content).not.toHaveProperty('pin');
  expect(snapshot.content).not.toHaveProperty('instagram');
  expect(snapshot.content).not.toHaveProperty('delivery');
  expect(Object.values(snapshot.media)).toHaveLength(count);
  for (const url of Object.values(snapshot.media)) expect(url).toMatch(/^blob:/);
  if (key === 'hold-me-close') await expect(preview.locator('#waiting-text')).toContainText('Dev is waiting to hold you, Anika');
  if (key === 'valentine-edition') await expect.poll(() =>
    preview.locator('#music-icon').evaluate(node => getComputedStyle(node, '::before').content)).toContain('♫');
  await expect(modal).toHaveCSS('opacity', '1');
  await expect(modal).toBeInViewport({ ratio: 0.99 });
  await expect(modal.getByRole('button', { name: 'Back to editing' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('playback.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(play).toBeFocused();
  await expect(page.locator('#journey-form input[type=password]')).toHaveValue('6183');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(commands.filter(item => /^(orders|payments|uploads)\./.test(item.action))).toEqual([]);
  expect(errors).toEqual([]);
});
