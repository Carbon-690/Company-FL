import { expect, test, type Locator, type Page } from '@playwright/test';
import { setupBackendBoundary, ticketReference, username } from './helpers/backend-fixtures';

const message = `Hi Forever Link! I’d like to discuss a custom gift.\nRequest: ${ticketReference}\nUsername: @${username}`;
const requestDialog = (page: Page) => page.getByRole('dialog', { name: 'Start a custom order', exact: true });
const cta = (dialog: Locator) => dialog.getByRole('button', { name: 'Continue on WhatsApp', exact: true });
const confirmation = (dialog: Locator) => dialog.getByRole('heading', { name: 'Ready to chat with us.', exact: true });

async function openRequest(page: Page) {
  await page.goto('/custom');
  await expect(page).toHaveTitle('Custom Personalized Digital Gifts | Forever Link');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  return requestDialog(page);
}
async function interceptWhatsApp(page: Page) {
  const navigations: { url: string; at: number }[] = [];
  await page.route('https://wa.me/**', async route => {
    navigations.push({ url: route.request().url(), at: Date.now() });
    await route.abort('aborted');
  });
  return navigations;
}
async function startRequest(dialog: Locator) {
  await dialog.getByRole('checkbox').check();
  await cta(dialog).click();
}
async function savedRequest(page: Page) {
  const navigations = await interceptWhatsApp(page), dialog = await openRequest(page);
  await startRequest(dialog);
  await expect(confirmation(dialog)).toBeVisible({ timeout: 10_000 });
  return { dialog, navigations };
}
async function holdSave(page: Page) {
  let release!: () => void, started = false;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/functions/v1/foreverlink-api', async route => {
    if (route.request().method() === 'POST' && route.request().postDataJSON().action === 'custom.create') {
      started = true;
      await pending;
    }
    return route.fallback();
  });
  return { release, started: () => started };
}

test.beforeEach(async ({ page }) => {
  // Reduced motion removes movement, while retaining the four-second save choreography.
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('guests sign in before the illustrated process and dismiss back to their trigger', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page);
  const now = '2026-11-16T10:00:00.000Z';
  const user = { id: '97b21306-6955-419e-93d5-779970e3810a', aud: 'authenticated', role: 'authenticated', email: 'buyer@example.com', email_confirmed_at: now, created_at: now, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, is_anonymous: false };
  await page.route('**/auth/v1/otp', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}', headers: { 'access-control-allow-origin': '*' } }));
  await page.route('**/auth/v1/verify', route => {
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aud: 'authenticated', exp: expires })}.fixture-signature`, token_type: 'bearer', expires_in: 3600, expires_at: expires, refresh_token: 'fixture-refresh', user }) });
  });
  const dialog = await openRequest(page);
  await expect(dialog.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await expect(dialog.getByRole('list', { name: 'How your custom gift is made' })).toHaveCount(0);
  await expect(cta(dialog)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Continue with email', exact: true }).click();
  await dialog.getByLabel('Your email address', { exact: true }).fill(user.email);
  await dialog.getByRole('button', { name: 'Send sign-in code', exact: true }).click();
  await dialog.getByLabel('Your email code', { exact: true }).fill('123456');
  await dialog.getByRole('button', { name: 'Verify and sign in', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Your idea, brought to life.', exact: true })).toBeVisible();
  expect(commands.filter(call => call.action === 'custom.create')).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Start a custom order', exact: true }).first()).toBeFocused();
});

test('signed-in users see the illustrated process and terms gate without account or brief steps', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { signedIn: true }), dialog = await openRequest(page);
  await expect(dialog.getByRole('heading', { name: 'Your idea, brought to life.', exact: true })).toBeVisible();
  await expect(dialog.getByRole('list', { name: 'Request progress' }).getByRole('listitem')).toHaveCount(3);
  await expect(dialog.getByRole('list', { name: 'How your custom gift is made' }).getByRole('listitem')).toHaveCount(4);
  for (const name of ['Share your idea.', 'Agree the details.', 'Create and review.', 'Receive and share.']) await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(dialog.getByRole('link', { name: /manage.*account/i })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expect(dialog.getByRole('checkbox')).not.toBeChecked();
  await expect(cta(dialog)).toBeDisabled();
  const trigger = dialog.getByRole('button', { name: 'Terms and Conditions', exact: true });
  await trigger.click();
  const terms = page.getByRole('dialog', { name: 'Terms and Conditions', exact: true });
  await expect(terms).toBeVisible();
  await expect(terms.getByRole('link', { name: 'Read full Terms and Conditions', exact: true })).toHaveAttribute('href', '/terms-and-conditions.html');
  await terms.getByRole('button', { name: 'Close terms', exact: true }).click();
  await expect(trigger).toBeFocused();
  await expect(dialog.getByRole('checkbox')).not.toBeChecked();
  await trigger.click();
  await terms.getByRole('button', { name: 'Agree & Close', exact: true }).click();
  await expect(dialog.getByRole('checkbox')).toBeChecked();
  await expect(cta(dialog)).toBeEnabled();
  await dialog.getByRole('checkbox').uncheck();
  await expect(cta(dialog)).toBeDisabled();
  expect(commands.filter(call => call.action === 'custom.create')).toHaveLength(0);
});

test('saving starts once and a real reference precedes the four-second WhatsApp handoff', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  const { commands } = await setupBackendBoundary(page, { signedIn: true }), navigations = await interceptWhatsApp(page), dialog = await openRequest(page);
  await dialog.getByRole('checkbox').check();
  const started = Date.now();
  await cta(dialog).click({ clickCount: 2 });
  await expect.poll(() => commands.filter(call => call.action === 'custom.create').length).toBe(1);
  await expect(dialog.getByRole('heading', { name: 'Creating your request ticket…', exact: true })).toBeVisible();
  expect(navigations).toHaveLength(0);
  await expect(dialog.getByText(ticketReference, { exact: true })).toHaveCount(0);
  await expect(dialog.getByText(ticketReference, { exact: true }).first()).toBeVisible({ timeout: 6_000 });
  expect(Date.now() - started).toBeGreaterThanOrEqual(2_850);
  await expect(confirmation(dialog)).toBeVisible({ timeout: 6_000 });
  expect(Date.now() - started).toBeGreaterThanOrEqual(3_850);
  const saves = commands.filter(call => call.action === 'custom.create'); expect(saves).toHaveLength(1);
  expect(saves[0].payload).toMatchObject({ accepted: true, terms_version: '2026-11-16' });
  expect(saves[0].payload.request_key).toEqual(expect.any(String)); expect(saves[0].payload.brief).toEqual(expect.any(String));
  const whatsapp = dialog.getByRole('link', { name: 'Open WhatsApp', exact: true });
  if (await whatsapp.count()) {
    const target = new URL((await whatsapp.getAttribute('href'))!);
    expect(target.origin).toBe('https://wa.me'); expect(target.pathname).toMatch(/^\/[1-9]\d{6,14}$/); expect(target.searchParams.get('text')).toBe(message);
    await expect.poll(() => navigations.length).toBe(1);
    expect(navigations[0].at - started).toBeGreaterThanOrEqual(3_850); expect(navigations[0].url).toBe(target.href);
  } else {
    expect(navigations).toHaveLength(0); await expect(dialog.getByText(/WhatsApp contact is being configured/)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('slow saves never reveal a reference or open WhatsApp before persistence', async ({ page }) => {
  await setupBackendBoundary(page, { signedIn: true });
  const save = await holdSave(page), navigations = await interceptWhatsApp(page), dialog = await openRequest(page);
  await startRequest(dialog); await expect.poll(save.started).toBe(true);
  await page.waitForTimeout(4_200);
  await expect(confirmation(dialog)).toHaveCount(0); await expect(dialog.getByText(ticketReference, { exact: true })).toHaveCount(0); expect(navigations).toHaveLength(0);
  save.release(); await expect(confirmation(dialog)).toBeVisible({ timeout: 6_000 });
  await expect(dialog.getByText(ticketReference, { exact: true }).first()).toBeVisible();
});

test('save failure prevents handoff and retry reuses the original request key', async ({ page }) => {
  await setupBackendBoundary(page, { signedIn: true });
  const attempts: Record<string, unknown>[] = [];
  await page.route('**/functions/v1/foreverlink-api', async route => {
    if (route.request().method() === 'POST') {
      const command = route.request().postDataJSON();
      if (command.action === 'custom.create') {
        attempts.push(command.payload);
        if (attempts.length === 1) return route.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: { code: 'SAVE_FAILED', message: 'Your request could not be saved. Please try again.' } }) });
      }
    }
    return route.fallback();
  });
  const navigations = await interceptWhatsApp(page), dialog = await openRequest(page);
  await startRequest(dialog);
  await expect(dialog.getByRole('heading', { name: 'Ticket creation paused', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Try Again', exact: true })).toBeVisible();
  await expect(dialog.getByText(ticketReference, { exact: true })).toHaveCount(0); expect(navigations).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(confirmation(dialog)).toBeVisible({ timeout: 10_000 });
  expect(attempts).toHaveLength(2); expect(attempts[0].request_key).toBe(attempts[1].request_key);
});

test('closing during saving cancels automatic handoff and a completed save is recoverable', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { signedIn: true });
  const save = await holdSave(page), navigations = await interceptWhatsApp(page), dialog = await openRequest(page);
  await startRequest(dialog); await expect.poll(save.started).toBe(true);
  await dialog.getByRole('button', { name: 'Close custom order request', exact: true }).click(); await expect(dialog).toBeHidden();
  save.release(); await expect.poll(() => commands.filter(call => call.action === 'custom.create').length).toBe(1);
  await page.waitForTimeout(4_200); expect(navigations).toHaveLength(0);
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  await expect(confirmation(dialog)).toBeVisible(); expect(commands.filter(call => call.action === 'custom.create')).toHaveLength(1); expect(navigations).toHaveLength(0);
});

test('reopening and reloading retain the saved ticket without another save or automatic handoff', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page, { signedIn: true });
  const { dialog, navigations } = await savedRequest(page), firstHandoffs = navigations.length;
  await dialog.getByRole('button', { name: 'Close custom order request', exact: true }).click();
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click(); await expect(confirmation(dialog)).toBeVisible();
  await page.reload(); await expect(confirmation(dialog)).toBeVisible();
  expect(commands.filter(call => call.action === 'custom.create')).toHaveLength(1); expect(navigations).toHaveLength(firstHandoffs);
  await dialog.getByRole('link', { name: 'View my requests', exact: true }).click(); await expect(page).toHaveURL(/\/account#custom-requests$/);
  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'Custom requests', exact: true }).click();
  await expect(page.getByText(ticketReference, { exact: true })).toBeVisible();
});

test('copy success writes only the saved reference to the clipboard', async ({ page, context }) => {
  await setupBackendBoundary(page, { signedIn: true }); await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { dialog } = await savedRequest(page);
  await page.evaluate(() => navigator.clipboard.writeText('previous clipboard content'));
  const copy = dialog.getByRole('button', { name: 'Copy ticket reference', exact: true }); await copy.click(); await expect(copy).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ticketReference);
});

test('clipboard failure offers the actual selectable reference without claiming success', async ({ page }) => {
  await setupBackendBoundary(page, { signedIn: true }); const { dialog } = await savedRequest(page);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('Clipboard denied', 'NotAllowedError')) } }));
  const copy = dialog.getByRole('button', { name: 'Copy ticket reference', exact: true }); await copy.click(); await expect(copy).not.toContainText('Copied');
  const reference = dialog.getByRole('textbox', { name: 'Saved reference', exact: true }); await expect(reference).toHaveValue(ticketReference); await expect(reference).toBeFocused();
  expect(await reference.evaluate((element: HTMLInputElement) => (element.selectionEnd ?? 0) - (element.selectionStart ?? 0))).toBe(ticketReference.length);
});

test('modal and terms keyboard focus stay contained and narrow widths do not overflow', async ({ page }) => {
  await setupBackendBoundary(page, { signedIn: true }); await page.goto('/custom');
  const trigger = page.getByRole('button', { name: 'Start a custom order', exact: true }).last(); await trigger.click();
  const dialog = requestDialog(page); await expect(cta(dialog)).toBeDisabled();
  const close = dialog.getByRole('button', { name: 'Close custom order request', exact: true }), termsTrigger = dialog.getByRole('button', { name: 'Terms and Conditions', exact: true });
  await close.focus(); await page.keyboard.press('Shift+Tab'); await expect(termsTrigger).toBeFocused(); await page.keyboard.press('Tab'); await expect(close).toBeFocused();
  await termsTrigger.click(); const terms = page.getByRole('dialog', { name: 'Terms and Conditions', exact: true });
  await terms.getByRole('button', { name: 'Close terms', exact: true }).focus(); await page.keyboard.press('Shift+Tab'); expect(await terms.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape'); await expect(terms).toBeHidden(); await expect(dialog).toBeVisible(); await expect(termsTrigger).toBeFocused();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const box = await dialog.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth, width: element.getBoundingClientRect().width }));
    expect(box.scroll, `dialog overflow at ${width}px`).toBeLessThanOrEqual(box.client + 1); expect(box.width).toBeLessThanOrEqual(width); await expect(cta(dialog)).toBeVisible();
  }
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden'); await page.keyboard.press('Escape'); await expect(dialog).toBeHidden(); await expect(trigger).toBeFocused(); expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
});
