import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { authTemplates, localAuthTemplate, renderAuthEmail } from './render-auth-email-templates.ts';
import { sendNotification } from '../supabase/functions/foreverlink-api/notifications.ts';
import { escapeHtml } from '../supabase/functions/foreverlink-api/email/components.ts';

type Message = {
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: string }[];
};

type Preview = Message & { id: string; name: string; group: 'Customer' | 'Operations' | 'Auth'; whatsappDraft?: string };

const giftLink = `https://gift.example.invalid/v2/#gift=${'a'.repeat(64)}`;
const sampleCode = '582417';
const fileAssets = new Map<string, string>();

async function deliveryPreviews(): Promise<Preview[]> {
  const base = {
    channel: 'email', destination: 'buyer@example.invalid', purpose: 'notification.gift_ready',
    order_reference: '100042', gift_url: giftLink, gift_title: 'Hold Me Close',
    sender_name: 'Sam', recipient_name: 'Alex', message_template: { version: 'gift-link-v1' },
  };
  const paid = { gift_title: 'Melody Secret', message_template: { version: 'gift-link-v1', qr_template: 'vinyl' } };
  const manual = {
    destination: 'mail-admin@foreverlink.online', whatsapp_destination: '+12025550123', delivery_revision: 2,
    message_template: { version: 'manual-whatsapp-v1' },
  };
  const account = { gift_url: undefined, message_template: { version: 'account-v1' } };
  const fixtures = [
    { id: 'gift-delivery', name: 'Gift handoff to the purchaser', group: 'Customer', delivery: base },
    { id: 'gift-delivery-qr', name: 'Gift handoff with QR card', group: 'Customer', delivery: {...base, ...paid} },
    { id: 'payment-confirmed', name: 'Payment confirmation', group: 'Customer', delivery: {...base, ...account, purpose: 'notification.payment_confirmed'} },
    { id: 'custom-gift-release', name: 'Custom gift release', group: 'Customer', delivery: {...base, ...account, purpose: 'notification.custom_release'} },
    { id: 'whatsapp-operator', name: 'WhatsApp delivery request', group: 'Operations', delivery: {...base, ...manual} },
    { id: 'whatsapp-operator-qr', name: 'WhatsApp delivery request with QR card', group: 'Operations',
      delivery: {...base, ...paid, ...manual, message_template: { version: 'manual-whatsapp-v1', qr_template: 'vinyl' }} },
  ] as const;

  const previews: Preview[] = [];
  for (const { id, name, group, delivery } of fixtures) {
    let message: Message | undefined;
    await sendNotification({
      FL_PUBLIC_SITE_URL: 'https://shop.example.invalid', FL_EMAIL_FROM: 'Forever Link <gifts@example.invalid>',
      RESEND_API_KEY: 'preview-only',
    }, async (url, request) => {
      assert.equal(url, 'https://api.resend.com/emails');
      message = JSON.parse(String(request?.body));
      return Response.json({ id: 'preview-only' });
    }, { idempotency_key: `preview-${id}`, delivery }, async () => {});
    assert.ok(message, name);
    const chatLink = message.text.split('\n').find(line => line.startsWith('https://wa.me/'));
    const whatsappDraft = chatLink ? new URL(chatLink).searchParams.get('text') ?? undefined : undefined;
    previews.push({ ...message, id, name, group, whatsappDraft });
  }
  return previews;
}

function authPreviews(): Preview[] {
  const mockConfirmation = 'https://auth.example.invalid/verify?token=sample&amp;type=email';
  const fill = (value: string, html: boolean) => value
    .replaceAll('{{ .Token }}', sampleCode)
    .replaceAll('{{ .NewEmail }}', 'alex.new@example.invalid')
    .replaceAll('{{ .ConfirmationURL }}', html ? mockConfirmation : mockConfirmation.replaceAll('&amp;', '&'));

  return [...authTemplates, localAuthTemplate].map(template => {
    const { subject, html, text } = renderAuthEmail(template);
    const preview = { id: template.file, name: template.name, group: 'Auth' as const,
      subject: fill(subject, false), html: fill(html, true), text: fill(text, false) };
    assert.doesNotMatch(`${preview.subject}${preview.html}${preview.text}`, /\{\{\s*\./, template.name);
    return preview;
  });
}

// Bundle the public artwork and fonts into the local previews for offline review.
// The production files retain their normal HTTPS asset URLs.
async function embedAssets(html: string) {
  const pattern = /https:\/\/foreverlink\.online(\/assets\/[a-z0-9./-]+\.(?:woff2|jpg))/g;
  for (const [, path] of html.matchAll(pattern)) {
    if (fileAssets.has(path)) continue;
    const content = await readFile(new URL(`../public${path}`, import.meta.url));
    const mime = path.endsWith('.woff2') ? 'font/woff2' : 'image/jpeg';
    fileAssets.set(path, `data:${mime};base64,${content.toString('base64')}`);
  }
  return html.replace(pattern, (_match, path: string) => fileAssets.get(path)!);
}

async function verifyLayout(page: Page, label: string, expectedWidth: number) {
  const dimensions = await page.evaluate(() => ({
    viewport: innerWidth,
    page: document.documentElement.scrollWidth,
    frame: document.querySelector('.email-paper')?.getBoundingClientRect().width ?? 0,
    cta: document.querySelector('.email-button-link')?.getBoundingClientRect().height,
  }));
  assert.equal(dimensions.viewport, expectedWidth, `${label} preview viewport`);
  assert.ok(dimensions.page <= expectedWidth && dimensions.frame <= 584 && dimensions.frame >= 290, `${label} fits its viewport`);
  if (dimensions.cta !== undefined) assert.ok(dimensions.cta >= 44, `${label} primary button is at least 44px high`);
  assert.ok(await page.getByRole('heading', { level: 1 }).isVisible(), `${label} headline is visible`);
}

async function verifyContrast(page: Page, label: string) {
  const pairs = await page.evaluate(() => {
    function color(selector: string, property: 'color' | 'backgroundColor') {
      const element = document.querySelector(selector);
      return element && getComputedStyle(element)[property];
    }
    return [
      [color('.email-title', 'color'), color('.email-hero', 'backgroundColor')],
      [color('.email-title .email-accent', 'color'), color('.email-hero', 'backgroundColor')],
      [color('.email-hero .email-ink', 'color'), color('.email-hero', 'backgroundColor')],
      [color('.email-button-link', 'color'), color('.email-button', 'backgroundColor')],
      [color('.email-code', 'color'), color('.email-code-cell', 'backgroundColor')],
      [color('.email-header .email-brand', 'color'), color('.email-header', 'backgroundColor')],
      [color('.email-footer .email-link', 'color'), color('.email-footer', 'backgroundColor')],
    ].filter(([ink, surface]) => ink && surface) as [string, string][];
  });
  function luminance(css: string) {
    const [red, green, blue] = css.match(/\d+/g)!.slice(0, 3).map(value => {
      const channel = Number(value) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  for (const pair of pairs) {
    const [light, dark] = pair.map(luminance).sort((a, b) => b - a);
    assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, `${label} has readable contrast`);
  }
}

function indexPage(previews: Preview[]) {
  const cards = previews.map(({ id, name, subject, attachments, whatsappDraft }) => `
    <article id="${id}">
      <h2>${escapeHtml(name)}</h2>
      <p>${escapeHtml(subject)}</p>
      <nav aria-label="${escapeHtml(name)} files">
        <a href="messages/${id}.html">HTML email</a>
        <a href="messages/${id}.txt">Plain text</a>
        ${whatsappDraft ? `<a href="messages/${id}-draft.txt">WhatsApp draft to purchaser</a>` : ''}
        ${attachments?.length ? `<a href="messages/${id}-qr.png">Sample QR attachment</a>` : ''}
      </nav>
      <div class="previews">
        <figure><figcaption>Desktop</figcaption><a href="screenshots/${id}-desktop.png"><img src="screenshots/${id}-desktop.png" alt="${escapeHtml(name)} on desktop" width="780" loading="lazy"></a></figure>
        <figure><figcaption>Mobile</figcaption><a href="screenshots/${id}-mobile.png"><img src="screenshots/${id}-mobile.png" alt="${escapeHtml(name)} on mobile" width="390" loading="lazy"></a></figure>
      </div>
    </article>`);
  const groups = (['Customer', 'Operations', 'Auth'] as const).map(group => `
    <section aria-labelledby="${group}"><h2 id="${group}" class="group">${group === 'Auth' ? 'Accounts and sign-in' : group}</h2>
    ${cards.filter((_card, index) => previews[index].group === group).join('')}</section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Forever Link email previews</title>
    <style>
      *{box-sizing:border-box}body{margin:0;background:#f9f8f4;color:#382735;font:16px/1.6 "DM Sans",Arial,sans-serif}
      header{background:#fbefec;padding:38px clamp(20px,5vw,64px);border-bottom:1px solid #e7d2c5}
      h1,h2{font-family:Georgia,serif;font-weight:400;line-height:1.2;margin:0}h1{font-size:clamp(32px,5vw,49px)}h1 span{color:#bd1631}h2{font-size:28px}
      header p{margin:8px 0 13px}nav{display:flex;flex-wrap:wrap;gap:8px 22px}a{color:#8a1531;text-underline-offset:3px}
      main{max-width:1220px;padding:0 clamp(12px,4vw,40px) 42px;margin:auto}
      .group{margin:34px 0 11px;font:700 13px/1.4 Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase}
      article{padding:20px;margin-bottom:22px;background:#fffaf4;border:1px solid #e7d2c5;border-radius:16px}
      article p{margin:5px 0}article nav{font-size:14px}
      .previews{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;margin-top:15px}
      figure{min-width:0;margin:0}figcaption{font-size:13px;margin-bottom:6px}
      img{display:block;width:100%;height:auto;border:1px solid #e7d2c5;border-radius:9px}
      @media(max-width:640px){.previews{grid-template-columns:1fr}figure:nth-child(2){max-width:390px}}
    </style></head><body>
      <header><h1>Forever Link<span>.</span> Email previews</h1><p>Desktop and mobile renders using sample data.</p>
        <nav aria-label="Email groups"><a href="#Customer">Customer</a><a href="#Operations">Operations</a><a href="#Auth">Accounts and sign-in</a></nav>
      </header><main>${groups}</main></body></html>`;
}

async function main() {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node scripts/preview-emails.ts <output-directory>');
  const root = resolve(output);
  const messages = join(root, 'messages');
  const screenshots = join(root, 'screenshots');
  await Promise.all([mkdir(messages, { recursive: true }), mkdir(screenshots, { recursive: true })]);
  const previews = [...await deliveryPreviews(), ...authPreviews()];
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  try {
    const page = await browser.newPage({ viewport: { width: 780, height: 650 }, deviceScaleFactor: 1 });
    await page.route(/^https?:/, route => route.abort());
    for (const preview of previews) {
      const html = await embedAssets(preview.html);
      for (const [name, width, height] of [['desktop', 780, 530], ['mobile', 390, 530]] as const) {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: 'light' });
        await page.setContent(html);
        await verifyLayout(page, `${preview.id} ${name}`, width);
        await verifyContrast(page, `${preview.id} ${name} light colors`);
        await page.screenshot({ fullPage: true, path: join(screenshots, `${preview.id}-${name}.png`) });
      }
      await page.emulateMedia({ colorScheme: 'dark' });
      assert.equal(await page.locator('body').evaluate(element => getComputedStyle(element).backgroundColor), 'rgb(33, 25, 31)');
      await verifyLayout(page, `${preview.id} dark mode`, 390);
      await verifyContrast(page, `${preview.id} dark colors`);
      await page.setViewportSize({ width: 320, height: 530 });
      await page.setContent(html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/src="data:image\/jpeg;[^"]+"/g, 'src="about:blank"').replaceAll(sampleCode, '5824173091'));
      await verifyLayout(page, `${preview.id} inline only, images blocked`, 320);
      await Promise.all([
        writeFile(join(messages, `${preview.id}.html`), html),
        writeFile(join(messages, `${preview.id}.txt`), preview.text),
        ...(preview.whatsappDraft ? [writeFile(join(messages, `${preview.id}-draft.txt`), preview.whatsappDraft)] : []),
        ...preview.attachments?.map(({ content }) => writeFile(join(messages, `${preview.id}-qr.png`), Buffer.from(content, 'base64'))) ?? [],
      ]);
    }
    await writeFile(join(root, 'index.html'), indexPage(previews));
  } finally {
    await browser.close();
  }
  console.log(`Rendered ${previews.length} emails on desktop and mobile in ${root}`);
}

await main();
