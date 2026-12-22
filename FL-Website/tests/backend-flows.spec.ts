import { expect, test, type Page } from '@playwright/test';

const host = 'https://wbmymigalgpaictdhxhq.supabase.co';
const uid = '97b21306-6955-419e-93d5-779970e3810a';
const now = '2026-11-07T10:00:00.000Z';
const customer = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'buyer@example.com', email_confirmed_at: now, confirmed_at: now, created_at: now, updated_at: now, phone: '', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [], is_anonymous: false };
const ticket = { id: '34764286-ccba-45e3-ac0e-99ae9ab51f98', reference: 'FL-C-REAL123', status: 'REQUESTED', created_at: now, scope: null, revision_terms: null, amount_minor: null, currency: null, order_id: null, design_started_at: null, approval_recorded_at: null, released_at: null, cancellation_requested_at: null, refund_entitlement: null };

async function setup(page: Page, options: { signedIn?: boolean; failTicket?: boolean; existingOrder?: boolean } = {}) {
  const actions: string[] = [];
  const product = { id: 'xxx2', title: 'Melody Secret', slug: 'melody-secret', kind: 'paid',
    price_minor: 6900, currency: 'INR', published: true, template_key: 'melody-secret', template_version: 2, hosting_months: 6 };
  const savedOrder = options.existingOrder ? {
    id: '9ec568f1-1971-4eba-8ae1-e1ea4b2501f8', reference: 'FL-O-REAL123',
    product_id: product.id, product_title: product.title, template_key: product.template_key, template_version: 2,
    source: 'standard', payment_mode: 'live', kind: 'paid', role: 'purchaser', status: 'submitted',
    fulfilment_status: 'submitted', personalization_locked_at: now, amount_minor: 6900, currency: 'INR',
    created_at: now, paid_at: null, ready_at: null, released_at: null, delivered_at: null, expires_at: null,
  } : null;
  if (options.signedIn) await page.addInitScript(({ customer, host }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value: object) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: customer.id, aud: 'authenticated', role: 'authenticated', exp, iat: exp - 3600, iss: `${host}/auth/v1` })}.external-provider-test`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token', JSON.stringify({ access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'test-refresh', user: customer }));
  }, { customer, host });
  await page.route(`${host}/**`, async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS' };
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/user') return json(customer);
    if (url.pathname === '/rest/v1/profiles') {
      const profile = { id: uid, username: 'fl_97b213066955419e93d5779970e3810a', display_name: 'Buyer', whatsapp_number: null, whatsapp_verified_at: null, created_at: now, updated_at: now };
      return json(req.headers().accept?.includes('object+json') ? profile : [profile]);
    }
    if (url.pathname === '/functions/v1/foreverlink-api') {
      const { action } = req.postDataJSON();
      actions.push(action);
      if (action === 'catalog.list') return json({ data: { products: [product], capabilities: { payments_enabled: false, delivery_channels: { email: true, whatsapp: false }, guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: false } } });
      if (action === 'custom.create') return options.failTicket ? json({ error: { code: 'unavailable', message: 'Your request could not be saved. Please try again.' } }, 503) : json({ data: { ticket, username: 'fl_97b213066955419e93d5779970e3810a' } });
      if (action === 'orders.list') return json({ data: { orders: savedOrder ? [savedOrder] : [], payments: [], tickets: [ticket] } });
      if (action === 'admin.status') return json({ data: { is_admin: false } });
      if (action === 'support.create') return json({ data: { reference: 'FL-S-REAL123' } });
      return json({ error: { code: 'forbidden', message: 'This action is not available.' } }, 403);
    }
    return json({ message: 'Unhandled external boundary' }, 404);
  });
  return actions;
}

test('custom requests require sign-in instead of issuing an example ticket', async ({ page }) => {
  await setup(page);
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Start a custom order' });
  await expect(dialog.getByRole('button', { name: 'Continue on WhatsApp' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(dialog).not.toContainText('DEMO-CUSTOM');
});

test('an accepted authenticated custom request displays the persisted ticket and dashboard entry', async ({ page }) => {
  await setup(page, { signedIn: true });
  await page.route('https://wa.me/**', route => route.abort('aborted'));
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Start a custom order' });
  await expect(dialog.getByRole('button', { name: 'Continue on WhatsApp' })).toBeDisabled();
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Continue on WhatsApp' }).click();
  await expect(dialog.getByRole('heading', { name: 'Ready to chat with us.' })).toBeVisible({ timeout: 10_000 });
  await expect(dialog.getByText('FL-C-REAL123', { exact: true }).first()).toBeVisible();
  const handoff = dialog.getByRole('link', { name: 'Open WhatsApp' });
  if (await handoff.count()) await expect(handoff).toHaveAttribute('href', /FL-C-REAL123/);
  else await expect(dialog.getByText(/WhatsApp contact is being configured/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/account#custom-requests');
  await expect(page.getByRole('heading', { name: 'Custom requests', level: 1, exact: true })).toBeVisible();
  await expect(page.getByText('FL-C-REAL123', { exact: true })).toBeVisible();
});

test('a failed custom save remains retryable and never displays a ticket success', async ({ page }) => {
  await setup(page, { signedIn: true, failTicket: true });
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Start a custom order', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Start a custom order' });
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Continue on WhatsApp' }).click();
  await expect(dialog.getByRole('alert')).toContainText('could not be saved');
  await expect(dialog.getByText(/FL-C-••/)).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Try Again' })).toBeEnabled();
  await expect(dialog).not.toContainText('FL-C-REAL123');
});

test('support submission returns its saved reference after review', async ({ page }) => {
  await setup(page, { signedIn: true });
  await page.goto('/help');
  await page.getByRole('button', { name: 'Submit an Issue', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Your email', { exact: true }).fill('buyer@example.com');
  await dialog.getByLabel('Subject', { exact: true }).fill('A gift link question');
  await dialog.getByLabel('Describe the issue', { exact: true }).fill('The page shows a connection error on my phone.');
  await dialog.getByRole('button', { name: 'Review request' }).click();
  await dialog.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('FL-S-REAL123');
});

test('admin access is denied to a signed-in customer without the server role', async ({ page }) => {
  await setup(page, { signedIn: true });
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Admin access required' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save product' })).toHaveCount(0);
});

test('disabled payments leave a reviewed gift in My orders as a resumable device draft', async ({ page }) => {
  const actions = await setup(page, { signedIn: true });
  await page.goto('/gifts/melody-secret');
  await page.getByRole('link', { name: 'Personalise this gift', exact: true }).click();
  await page.getByLabel('Their name', { exact: true }).fill('Alex');
  await page.getByLabel('Proposal message', { exact: true }).fill('A little memory to keep.');
  await page.getByRole('button', { name: 'Continue to delivery', exact: true }).click();
  await page.getByRole('checkbox', { name: /^Email/ }).check();
  await page.getByLabel('Your delivery email', { exact: true }).fill('buyer@example.com');
  await page.getByRole('button', { name: 'Continue to payment', exact: true }).click();
  await page.getByRole('button', { name: /^Pay .* securely$/ }).click();
  await expect(page.getByText('Payments are temporarily unavailable. Your draft is saved.')).toBeVisible();
  await page.goto('/account#orders');
  await page.getByRole('button', { name: /^View draft/ }).click();
  await page.getByRole('link', { name: 'Continue personalising' }).click();
  await expect(page.getByLabel('Their name', { exact: true })).toHaveValue('Alex');
  await expect(page.getByLabel('Proposal message', { exact: true })).toHaveValue('A little memory to keep.');
  expect(actions.filter(action => /^(orders.draft|checkout.create|payments[.])/.test(action))).toEqual([]);
});

test('a returned locked order shows its saved reference and cannot start a disabled checkout', async ({ page }) => {
  const actions = await setup(page, { signedIn: true, existingOrder: true });
  await page.goto('/account#orders');
  await page.getByRole('button', { name: 'View order FL-O-REAL123' }).click();
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText('FL-O-REAL123');
  const checkout = page.getByRole('region', { name: 'Review and payment' });
  await expect(checkout).toContainText('Checkout is currently unavailable. Your locked content is saved to this order.');
  await expect(checkout.getByRole('button')).toHaveCount(0);
  expect(actions.some(action => action.startsWith('payments.'))).toBe(false);
});
