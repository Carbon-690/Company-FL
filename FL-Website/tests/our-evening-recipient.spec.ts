import { test, expect, type Page } from '@playwright/test';
import { extname } from 'node:path';
import { tinyPng } from './helpers/photo-fixtures';

const gift = 'https://evening.test/';
const api = 'https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/gift';
const session = 'c'.repeat(64);
const songId = '11111111-1111-4111-8111-111111111114';
const song = { id: songId, url: api + '/media/' + songId + '?session=' + session };
const payload = {
  recipient: 'Ari', sender: 'Lee', messages: ['One','Two','Three','Four','Five'],
  times: ['00:00','09:45','12:20','13:00','23:59'], promises: ['A','B','C'],
  message: 'Here is a letter.\n\n<b>This stays plain text</b>', final_message: 'Until tomorrow.',
  captions: ['Sea','Boat','Sky'], notes: ['First','Second','Third'],
  photos: [3,1,2].map(index => {
    const id = `11111111-1111-4111-8111-11111111111${index}`;
    return { id, url: `${api}/media/${id}?session=${session}` };
  }),
};

async function serve(page: Page) {
  const { readProductFiles } = await import(new URL('../scripts/package-product-artifact.mjs', import.meta.url).href);
  const { files } = await readProductFiles('our-evening');
  const csp = /^  Content-Security-Policy: (.+)$/m.exec(files.get('_headers').toString())![1];
  const types: Record<string, string> = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp',
    '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
  };
  const requests: string[] = [];
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('playing', () => {
        if (this instanceof HTMLAudioElement) document.body.dataset.playingTrack = this.currentSrc;
      }, { once: true });
      return play.call(this);
    };
  });
  await page.route('**/*', async route => {
    const request = route.request(), url = request.url();
    if (url.startsWith(gift)) {
      const name = url.slice(gift.length).replace(/^v2\//, '').split('#')[0] || 'index.html';
      if (!files.has(name)) return route.fulfill({ status: 404 });
      return route.fulfill({ body: files.get(name), contentType: types[extname(name)],
        headers: { 'content-security-policy': csp, 'referrer-policy': 'no-referrer', 'x-frame-options': 'SAMEORIGIN' } });
    }
    if (!url.startsWith(api + '/')) return route.abort();
    requests.push(url);
    const headers = { 'access-control-allow-origin': 'https://evening.test', 'access-control-allow-headers': 'content-type' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url === song.url) return route.fulfill({ body: files.get('assets/Pichola.mp3'), contentType: 'audio/mpeg', headers });
    if (payload.photos.some(file => url === file.url)) return route.fulfill({ body: tinyPng(), contentType: 'image/png' });
    if (url !== api + '/open') return route.fulfill({ status: 403, headers });
    const { token, pin, template_key, template_version } = request.postDataJSON();
    expect([template_key, template_version]).toEqual(['our-evening', 2]);
    if (token === 'ab12cd' && !pin) return route.fulfill({ headers, json: { data: { pin_required: true } } });
    if (token === 'ab12cd' && pin !== '0420') return route.fulfill({ headers, status: 403, json: { error: { code: 'PIN_INVALID' } } });
    const expires_at = new Date(Date.now() + (token === 'ef34gh' ? -1 : 300000)).toISOString();
    const content = token === 'ij56kl' ? { ...payload, photos: payload.photos.slice(1) }
      : token === 'ab12cd' ? { ...payload, music: [song] } : payload;
    return route.fulfill({ headers, json: { data: {
      template_key: 'our-evening', template_version: 2, preview: false, session, expires_at, payload: content,
    } } });
  });
  return requests;
}

test('Our evening opens its labelled public demo offline and fails closed on bad, expired or incomplete gifts', async ({ page }) => {
  const requests = await serve(page);
  await page.goto(gift);
  await expect(page.locator('#demo-label')).toBeVisible();
  await expect(page.frameLocator('iframe').locator('#intro [data-key=to]')).toHaveText('Aditi');
  expect(requests).toEqual([]);
  for (const fragment of ['#', '#gift=', '#unrelated', '#gift=broken', '#gift=ef34gh', '#gift=ij56kl']) {
    await page.goto(gift + fragment);
    await expect(page.locator('#access-heading')).toHaveText('Gift unavailable');
    await expect(page.locator('#demo-label')).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
  }
  expect(requests.every(url => url === api + '/open')).toBe(true);
});

for (const entry of [gift, gift + 'v2/']) test(`Our evening at ${entry} authorises the PIN before loading private photos and renders ordered personal content`, async ({ page }) => {
  const requests = await serve(page);
  await page.goto(entry + '#gift=ab12cd');
  await expect(page).toHaveURL(entry + '#gift=ab12cd');
  await page.locator('#gift-pin').fill('1234');
  await page.locator('#unlock-btn').click();
  await expect(page.locator('#gift-pin')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requests.some(url => url.includes('/media/'))).toBe(false);
  await page.locator('#gift-pin').fill('0420');
  await page.locator('#unlock-btn').click();
  const scene = page.frameLocator('#gift-content iframe');
  await expect(scene.locator('#intro [data-key=to]')).toHaveText(payload.recipient);
  await expect(scene.locator('#post [data-key=from]')).toHaveText(payload.sender);
  await expect(scene.locator('#messages span')).toHaveText(payload.messages);
  await expect(scene.locator('#messages small')).toHaveText(['12:00 am','9:45 am','12:20 pm','1:00 pm','11:59 pm']);
  await expect(scene.locator('#stack b')).toHaveText(payload.captions);
  await expect(scene.locator('#stack .reverse span')).toHaveText(payload.notes);
  await expect(scene.locator('#letter p')).toHaveText(payload.message.split('\n\n'));
  await expect(scene.locator('#letter b')).toHaveCount(0);
  await expect(scene.locator('#promises p')).toHaveText(payload.promises);
  await expect(scene.locator('[data-key=closing]')).toHaveText(payload.final_message);
  const images = scene.locator('#stack img');
  expect(await images.evaluateAll(els => els.map(img => img.getAttribute('src')))).toEqual(payload.photos.map(file => file.url));
  await images.evaluateAll(els => Promise.all(els.map(img => (img as HTMLImageElement).decode())));
  await scene.locator('#intro button.main').click();
  await expect(scene.locator('body')).toHaveAttribute('data-playing-track', song.url);
  await page.goto(entry + '#gift=bad');
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('#demo-label')).toBeHidden();
});
