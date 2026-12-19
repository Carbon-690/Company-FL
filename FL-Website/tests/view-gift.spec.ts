import { expect, test, type Page } from '@playwright/test';
import { renderGiftEmail } from '../supabase/functions/foreverlink-api/email/templates';

const short = 'A7bC2d';
const long = 'a0'.repeat(32);
const evening = 'https://our-evening.foreverlink.online/#gift=' + short;

async function followEmail(page: Page, origin: string, link: string, qrTemplate?: string) {
  const message = renderGiftEmail({
    url: link, reference: '100042', title: 'Our evening', recipient: 'Alex', sender: 'Sam',
    hasQrCard: Boolean(qrTemplate), qrTemplate,
  });
  await page.route('https://foreverlink.online/**', route => route.abort());
  await page.setContent(message.html.replaceAll('https://foreverlink.online/view-gift#', origin + '/view-gift#'));
  await page.getByRole('link', { name: 'View your gift' }).click();
  await expect(page.getByRole('link', { name: 'Open your gift' })).toHaveAttribute('href', link.replace('/v2/', '/'));
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
}

test('email opens the buyer page and both open and copy use the exact recipient link', async ({ page, baseURL, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  const requests: string[] = [];
  page.on('request', req => requests.push(req.url() + (req.postData() || '')));
  await followEmail(page, baseURL!, evening, 'evening');
  await expect(page.getByRole('heading')).toHaveText('Our evening');
  const open = page.getByRole('link', { name: 'Open your gift' });
  await page.keyboard.press('Tab');
  await expect(open).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(evening);
  expect(requests.some(url => url.includes(short))).toBeFalsy();
  await page.route('https://our-evening.foreverlink.online/**', route =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Recipient fixture</h1>' }));
  await open.click();
  await expect(page).toHaveURL(evening);
  expect(await page.evaluate(() => document.referrer)).toBe('');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Copy gift link' })).toBeVisible();
});

test('an older email shares a clean link even without clipboard permission or sign-in', async ({ page, baseURL }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  const link = 'https://hold-me-close.foreverlink.online/v2/#gift=' + long;
  await followEmail(page, baseURL!, link);
  await expect(page.getByRole('button', { name: 'Download QR code' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy gift link' }).click();
  const field = page.getByLabel('Copy this link manually');
  const clean = 'https://hold-me-close.foreverlink.online/#gift=' + long;
  await expect(field).toHaveValue(clean);
  await expect(field).toBeFocused();
  expect(await field.evaluate((input: HTMLInputElement) => input.selectionEnd)).toBe(clean.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test('missing or altered destinations cannot navigate or be copied', async ({ page }) => {
  for (const link of ['', 'https://example.org/v2/#gift=' + short, evening + '&pin=1111', evening.replace('/#', '/other/#'),
    evening.replace('/#', '/v3/#'), evening.replace('/#', '/v2/../#'), evening.replace('/#', '/?track=1#'),
    evening.replace('.online/', '.online.example/'), evening.replace('.online/', '.online@other.example/'), evening.slice(0, -1)]) {
    await page.goto('/view-gift#link=' + encodeURIComponent(link));
    await expect(page.getByRole('heading')).toHaveText('We couldn’t find this gift');
    await expect(page.getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('link')).toHaveText('Contact support');
  }
  await page.goto('/view-gift#link=' + encodeURIComponent(evening) + '&qr=vinyl');
  await expect(page.getByRole('heading')).toHaveText('Our evening');
  await expect(page.getByRole('button', { name: 'Download QR code' })).toHaveCount(0);
});

test('QR error, copying, and retry report the latest outcome', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-write'], { origin: baseURL });
  await followEmail(page, baseURL!, evening, 'evening');
  await page.route('**/qr-blanks/evening.png', route => route.abort(), { times: 1 });
  const download = page.getByRole('button', { name: 'Download QR code' });
  await download.click();
  await expect(page.getByRole('status')).toContainText('Try again');
  await page.getByRole('button', { name: 'Copy gift link' }).click();
  await expect(page.getByRole('status')).toContainText('Gift link copied');
  const pending = page.waitForEvent('download');
  await download.click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('our-evening-qr.png');
  expect(await file.failure()).toBeNull();
  await expect(page.getByRole('status')).toContainText('Download started');
});

test('all seven older buyer links open their own version 2 renderer at the clean address', async ({ page }) => {
  const { readProductFiles } = await import(new URL('../scripts/package-product-artifact.mjs', import.meta.url).href);
  const { default: demos } = await import('../app/data/store-demos.json', { with: { type: 'json' } });
  const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/gift/open';
  for (const [key, root] of Object.entries(demos)) {
    const { files } = await readProductFiles(key);
    const origin = new URL(root).origin;
    const opens: unknown[] = [];
    await page.route('https://**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.url() === api) {
        const headers = { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        opens.push(request.postDataJSON());
        return route.fulfill({ headers, json: { data: { pin_required: true } } });
      }
      if (url.origin !== origin) return route.abort();
      const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      if (!files.has(name)) return route.fulfill({ status: 404 });
      const contentType = name.endsWith('.js') ? 'text/javascript' : name.endsWith('.html') ? 'text/html'
        : name.endsWith('.css') ? 'text/css' : 'application/octet-stream';
      return route.fulfill({ body: files.get(name), contentType });
    });
    const link = origin + '/#gift=' + short;
    await page.goto('/view-gift#link=' + encodeURIComponent(origin + '/v2/#gift=' + short));
    const open = page.getByRole('link', { name: 'Open your gift' });
    await expect(open).toHaveAttribute('href', link);
    expect(opens).toEqual([]);
    await open.click();
    await expect(page).toHaveURL(link);
    await expect(page.locator('#gift-pin')).toBeVisible();
    await expect(page.locator('#demo-label')).toBeHidden();
    expect(opens).toEqual([{ token: short, template_key: key, template_version: 2 }]);
    await page.unroute('https://**/*');
  }
});
