import { expect, test, type Page } from '@playwright/test';
import { signInReturn } from '../app/auth/sign-in-return';

// The real app and Supabase SDK run here. Only the external provider boundary is
// intercepted; hosted PostgreSQL/RLS is verified separately with profiles.sql.
const backend = 'https://wbmymigalgpaictdhxhq.supabase.co';
const userId = '8e5095dd-6741-482e-a3e6-eaa15fa7fb6e';
const email = 'customer@example.com';
const createdAt = '2026-11-06T10:00:00.000Z';
const user = {
  id: userId,
  aud: 'authenticated',
  role: 'authenticated',
  email,
  email_confirmed_at: createdAt,
  phone: '',
  confirmation_sent_at: createdAt,
  confirmed_at: createdAt,
  last_sign_in_at: createdAt,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { email, email_verified: true, phone_verified: false, sub: userId },
  identities: [{
    identity_id: '53f8c821-06fe-48df-9acc-1267f271bbf1',
    id: userId,
    user_id: userId,
    provider: 'email',
    identity_data: { email, email_verified: true, phone_verified: false, sub: userId },
    last_sign_in_at: createdAt,
    created_at: createdAt,
    updated_at: createdAt,
  }],
  created_at: createdAt,
  updated_at: createdAt,
  is_anonymous: false,
};

function session(currentUser = user) {
  const expiry = Math.floor(Date.now() / 1000) + 3600;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const accessToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    iss: `${backend}/auth/v1`, sub: userId, aud: 'authenticated', exp: expiry,
    iat: expiry - 3600, email, role: 'authenticated', aal: 'aal1',
    session_id: '9a9663bd-7b17-42bf-ae05-4af7142c46d2', is_anonymous: false,
  })}.browser-test-signature`;
  return { access_token: accessToken, token_type: 'bearer', expires_in: 3600,
    expires_at: expiry, refresh_token: 'browser-test-refresh-token', user: currentUser };
}

async function interceptSupabase(page: Page, providerName?: string) {
  const currentUser = providerName ? { ...user, user_metadata: { ...user.user_metadata, full_name: providerName } } : user;
  const state = {
    profile: {
      id: userId,
      username: 'fl_45bbfe36295449168e4afe21a04117c0',
      display_name: null as string | null,
      whatsapp_number: null as string | null,
      whatsapp_verified_at: null,
      created_at: createdAt,
      updated_at: createdAt,
    },
    patches: [] as Record<string, unknown>[],
    sentEmails: [] as string[],
    denySave: false,
  };
  await page.route(`${backend}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({
      status, contentType: 'application/json', body: JSON.stringify(body),
      headers: { 'access-control-allow-origin': '*' },
    });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    } });
    if (url.pathname === '/auth/v1/otp' && method === 'POST') {
      const body = request.postDataJSON();
      state.sentEmails.push(body.email);
      return json({});
    }
    if (url.pathname === '/auth/v1/verify' && method === 'POST') {
      const body = request.postDataJSON();
      if (body.type !== 'email' || body.email !== email || body.token !== '123456') {
        return json({ code: 'otp_expired', error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403);
      }
      return json(session(currentUser));
    }
    if (url.pathname === '/auth/v1/user' && method === 'GET') return json(currentUser);
    if (url.pathname === '/auth/v1/token' && method === 'POST') return json(session(currentUser));
    if (url.pathname === '/auth/v1/logout' && method === 'POST') return route.fulfill({ status: 204 });
    if (url.pathname === '/functions/v1/foreverlink-api' && method === 'POST') {
      const { action } = request.postDataJSON();
      if (action === 'orders.list') return json({ data: { orders: [], payments: [], tickets: [] } });
      if (action === 'admin.status') return json({ data: { is_admin: false } });
      if (action === 'catalog.list') return json({ data: { products: [], capabilities: { payments_enabled: false, guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: false } } });
      return json({ error: { code: 'UNKNOWN_ACTION', message: 'Unexpected backend action in authentication test.' } }, 400);
    }
    if (url.pathname === '/rest/v1/profiles') {
      const single = request.headers().accept?.includes('application/vnd.pgrst.object+json');
      if (method === 'PATCH') {
        state.patches.push(request.postDataJSON());
        if (state.denySave) return json({ code: '42501', details: null, hint: null, message: 'permission denied for table profiles' }, 403);
        expect(url.searchParams.get('id')).toBe(`eq.${userId}`);
        Object.assign(state.profile, request.postDataJSON(), { updated_at: new Date().toISOString() });
      } else if (method !== 'GET') {
        return json({ message: `Unexpected profile request: ${method}` }, 500);
      }
      return json(single ? state.profile : [state.profile]);
    }
    if (url.pathname === '/auth/v1/authorize') {
      return route.fulfill({ contentType: 'text/html', body: '<p>External Google authentication boundary</p>' });
    }
    return json({ message: `Unexpected Supabase request: ${method} ${url.pathname}` }, 500);
  });
  return state;
}

test('signed-in profile shows the provider name and the saved name after editing', async ({ page }, testInfo) => {
  const state = await interceptSupabase(page, 'Jordan Lee');
  state.profile.username = 'jordan';
  await signIn(page);
  await page.getByRole('button', { name: 'Your account', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await expect(dialog.getByRole('heading', { name: 'Hi Jordan Lee' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: /My orders/ })).toHaveAttribute('href', '/account#orders');
  await expect(dialog.getByText('Your gifts. Your details. Your own little corner.')).toBeVisible();
  await page.screenshot({ path: `/tmp/foreverlink-profile-panel-${testInfo.project.name}.png` });
  await dialog.getByRole('link', { name: /Account settings/ }).click();
  await expect(page).toHaveURL(/\/account#account-settings$/);
  await page.getByLabel('Your name', { exact: false }).fill('Alex');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Your details have been saved.');
  await page.getByRole('button', { name: 'Your account', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Hi Alex' })).toBeVisible();
  await dialog.getByRole('link', { name: /My orders/ }).click();
  await expect(page).toHaveURL(/\/account#orders$/);
  await expect(page.getByRole('heading', { name: 'My orders', level: 1, exact: true })).toBeInViewport();
});

async function requestEmailCode(page: Page) {
  await page.goto('/account#account-settings');
  await expect(page).toHaveTitle('Your account — Forever Link');
  await page.getByRole('button', { name: 'Continue with email', exact: true }).click();
  await page.getByLabel('Your email address', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send sign-in code', exact: true }).click();
  await expect(page.getByLabel('Your email code', { exact: true })).toBeVisible();
}

async function signIn(page: Page) {
  await requestEmailCode(page);
  await page.getByLabel('Your email code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify and sign in', exact: true }).click();
  await expect(page.getByLabel('Your name', { exact: false })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
}

test('email code verification handles expired codes and signs out to the guest flow', async ({ page }) => {
  const state = await interceptSupabase(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await requestEmailCode(page);
  expect(state.sentEmails).toEqual([email]);
  await expect(page.getByRole('button', { name: /Resend code in/ })).toBeDisabled();
  await expect(page.getByText('Verified email', { exact: true })).toHaveCount(0);
  await page.getByLabel('Your email code', { exact: true }).fill('000000');
  await page.getByRole('button', { name: 'Verify and sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Your email code', { exact: true })).toBeVisible();
  await expect(page.getByText('Verified email', { exact: true })).toHaveCount(0);
  await page.getByLabel('Your email code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify and sign in', exact: true }).click();
  await expect(page.getByText('Verified email', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Your name', { exact: false })).toHaveValue('');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await expect(page.getByText('Verified email', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('profile updates normalize contacts and persist after reload while optional fields can be removed', async ({ page }, testInfo) => {
  const state = await interceptSupabase(page);
  state.profile.username = 'alex_gifts';
  await signIn(page);
  await page.getByLabel('Your name', { exact: false }).fill('  Alex  ');
  await page.getByLabel('WhatsApp number', { exact: false }).fill('98765 43210');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Your details have been saved.');
  expect(state.patches).toEqual([{ username: 'alex_gifts', display_name: 'Alex', whatsapp_number: '+919876543210' }]);
  await page.reload();
  await expect(page.getByLabel('Your name', { exact: false })).toHaveValue('Alex');
  await expect(page.getByLabel('WhatsApp number', { exact: false })).toHaveValue('9876543210');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `/tmp/foreverlink-auth-profile-${testInfo.project.name}.png`, fullPage: true });
  await page.getByLabel('Your name', { exact: false }).fill('');
  await page.getByLabel('WhatsApp number', { exact: false }).fill('');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Your details have been saved.');
  expect(state.patches.at(-1)).toEqual({ username: 'alex_gifts', display_name: null, whatsapp_number: null });
  await page.reload();
  await expect(page.getByLabel('Your name', { exact: false })).toHaveValue('');
  await expect(page.getByLabel('WhatsApp number', { exact: false })).toHaveValue('');
});

test('invalid numbers and rejected database writes cannot report a successful profile save', async ({ page }) => {
  const state = await interceptSupabase(page);
  state.profile.username = 'alex_gifts';
  await signIn(page);
  await page.getByLabel('WhatsApp number', { exact: false }).fill('987654321');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(state.patches).toEqual([]);
  await expect(page.getByText('Your details have been saved.', { exact: true })).toHaveCount(0);
  await page.getByLabel('WhatsApp number', { exact: false }).fill('+919876543210');
  state.denySave = true;
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('Your details have been saved.', { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('WhatsApp number', { exact: false })).toHaveValue('');
});

test('Google sign-in uses PKCE and a local callback while callback errors keep provider data out of the page', async ({ page }) => {
  await interceptSupabase(page);
  await page.goto('/gifts');
  await page.getByRole('navigation', { name: 'Footer navigation' }).getByRole('link', { name: 'My Account', exact: true }).click();
  await expect(page).toHaveURL('/account#account-settings');
  const authorize = page.waitForRequest(request => request.url().startsWith(`${backend}/auth/v1/authorize`));
  await page.getByRole('button', { name: 'Continue with Google', exact: true }).click();
  const url = new URL((await authorize).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toBe('http://127.0.0.1:5173/auth/callback');
  expect(url.searchParams.get('code_challenge_method')?.toLowerCase()).toBe('s256');
  expect(url.searchParams.get('code_challenge')).toBeTruthy();
  await page.goto('/auth/callback?error=access_denied&error_description=PRIVATE_PROVIDER_DETAIL');
  await expect(page.getByRole('alert')).toContainText('Google sign-in couldn’t be completed.');
  await expect(page).toHaveURL('http://127.0.0.1:5173/auth/callback');
  await expect(page.locator('body')).not.toContainText('PRIVATE_PROVIDER_DETAIL');
  await page.getByRole('link', { name: 'Return to sign in', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5173/account');
  await page.goto('/auth/callback');
  await expect(page.getByRole('alert')).toContainText('Google sign-in couldn’t be completed.');
});

test('Google sign-in from a custom request returns directly to its illustrated journey', async ({ page }) => {
  await interceptSupabase(page);
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Start a custom order', exact: true });
  await expect(dialog.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  const authorize = page.waitForURL(url => url.pathname === '/auth/v1/authorize');
  await dialog.getByRole('button', { name: 'Continue with Google', exact: true }).click();
  await authorize;
  await page.goto('/auth/callback?code=custom-journey-test-code');
  await expect(page).toHaveURL('/custom#request');
  await expect(dialog.getByRole('heading', { name: 'Your idea, brought to life.', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Continue with Google', exact: true })).toHaveCount(0);
});

test('blocked session storage does not prevent Google sign-in from starting', async ({ page }) => {
  await interceptSupabase(page);
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  await page.evaluate(() => Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('Storage denied', 'SecurityError'); } }));
  const authorize = page.waitForRequest(request => request.url().startsWith(`${backend}/auth/v1/authorize`));
  await page.getByRole('dialog', { name: 'Start a custom order', exact: true }).getByRole('button', { name: 'Continue with Google', exact: true }).click();
  expect(new URL((await authorize).url()).searchParams.get('provider')).toBe('google');
});

test('Your space remembers Account settings through an expired email code and retry', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
  const state = await interceptSupabase(page);
  state.profile.username = 'maya';
  await page.goto('/help');
  await page.getByRole('button', { name: 'Your account — sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: /Account settings/ }).click();
  await dialog.getByRole('button', { name: 'Continue with email' }).click();
  await dialog.getByLabel('Your email address').fill(email);
  await dialog.getByRole('button', { name: 'Send sign-in code' }).click();
  const code = dialog.getByLabel('Your email code');
  await code.fill('000000');
  await code.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('invalid or has expired');
  await expect(code).toBeFocused();
  await expect(page.getByLabel('Your username')).toHaveCount(0);
  await code.fill('123456');
  await code.press('Enter');
  await expect(page).toHaveURL('/account#account-settings');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel('Your username')).toHaveValue('maya');
  await page.getByLabel('Your name', { exact: false }).fill('Maya');
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByRole('status')).toContainText('Your details have been saved.');
  expect(state.sentEmails).toEqual([email]);
});

test('Google sign-in follows the chosen shortcut and keeps the signed-out order list private', async ({ page }) => {
  await interceptSupabase(page);
  await page.goto('/help');
  await page.getByRole('button', { name: 'Your account — sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: /My dashboard/ }).click();
  await expect(page.getByRole('navigation', { name: 'Account sections' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL(url => url.pathname === '/auth/v1/authorize');
  await page.goto('/auth/callback?code=dashboard-test');
  await expect(page).toHaveURL('/account#orders');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My orders');
});

test('workspace sign-in only keeps known local destinations and valid job identifiers', () => {
  const job = '97b21306-6955-419e-93d5-779970e3810a';
  expect(signInReturn('/account?email=private#reviews')).toBe('/account#reviews');
  expect(signInReturn('/admin?deliveryJob=unknown#operations')).toBe('/admin#operations');
  expect(signInReturn(`/admin?extra=ignored&deliveryJob=${job}#operations`)).toBe(`/admin?deliveryJob=${job}#operations`);
  expect(signInReturn(`/admin?deliveryJob=${job}&ignored=1#whatsapp`)).toBe(`/admin?deliveryJob=${job}#whatsapp`);
  expect(signInReturn('/admin?deliveryJob=bad#whatsapp')).toBe('/admin#whatsapp');
  expect(signInReturn('/account#unknown')).toBeNull();
  expect(signInReturn('/admin#other')).toBeNull();
  expect(signInReturn('//example.com/admin#orders')).toBeNull();
  expect(signInReturn('https://example.com/account#payments')).toBeNull();
});

test('a direct admin link returns through Google to the access check with no extra parameters', async ({ page }) => {
  await interceptSupabase(page);
  await page.goto('/admin?unrelated=ignored#support');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL(url => url.pathname === '/auth/v1/authorize');
  await page.goto('/auth/callback?code=admin-test');
  await expect(page).toHaveURL('/admin#support');
  await expect(page.getByText('Your account does not have administration access.')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Administration sections' })).toHaveCount(0);
});

test('All sections reveals the account links and restores the selected link after rotation', async ({ page }) => {
  await interceptSupabase(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Account sections' });
  const toggle = page.getByRole('button', { name: 'All sections' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  for (const link of await nav.getByRole('link').all()) await expect(link).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await nav.getByRole('link', { name: 'My orders' }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { name: 'My orders', level: 1 })).toBeFocused();
  await toggle.click();
  const settings = nav.getByRole('link', { name: 'Account settings' });
  await settings.click();
  await expect(settings).toHaveAttribute('aria-current', 'page');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(settings).toBeInViewport({ ratio: 1 });
});
