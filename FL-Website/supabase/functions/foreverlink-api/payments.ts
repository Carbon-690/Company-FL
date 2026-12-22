import { ApiError, fail, type Payload } from './validation.ts';

type Env = Record<string, string | undefined>;
type Rpc = (action: string, actor: string | null, payload: Payload) => Promise<any>;
type Deps = { env: Env; rpc: Rpc; fetcher?: typeof fetch };
type PaymentMode = 'test' | 'live';
export type PaymentSummary = {
  id: string; order_id: string; purpose: 'purchase'; status: string;
  amount_minor: number; currency: 'INR'; provider_mode: PaymentMode;
  setup_state: 'creating' | 'ready' | 'unknown' | 'failed';
  provider_order_id: string | null; provider_payment_id?: string | null;
  paid_at?: string | null; captured_at?: string | null; created_at?: string; updated_at?: string;
};
type Facts = { provider_order_id: string; provider_payment_id: string; amount_minor: number; currency: 'INR'; status: 'captured' | 'authorized' | 'failed' };
const encoder = new TextEncoder();
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const providerOrderId = /^order_[A-Za-z0-9]{1,80}$/;
const providerPaymentId = /^pay_[A-Za-z0-9]{1,80}$/;
const record = (value: unknown): Record<string, any> | null => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : null;
const providerInvalid = (): never => fail(502, 'PAYMENT_PROVIDER_MISMATCH', 'The payment provider response could not be confirmed.');
const ledgerInvalid = (): never => fail(409, 'PAYMENT_STATE_MISMATCH', 'This payment does not match the current checkout. Start a fresh order when changing payment mode.');
export class ProviderFailure extends ApiError {
  ambiguous: boolean;
  responseStatus?: number;
  constructor(ambiguous: boolean, responseStatus?: number) {
    super(502, 'PAYMENT_PROVIDER_UNAVAILABLE', 'The payment provider could not be reached. Please check payment status before trying again.');
    this.ambiguous = ambiguous;
    this.responseStatus = responseStatus;
  }
}
async function bytes(stream: ReadableStream<Uint8Array> | null, max = 262144): Promise<Uint8Array> {
  if (!stream) return new Uint8Array();
  const reader = stream.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); fail(413, 'REQUEST_TOO_LARGE', 'The payment message is too large.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}
async function signatureValid(secret: string, body: Uint8Array, signature: unknown): Promise<boolean> {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const digest = Uint8Array.from(signature.match(/../g)!, byte => parseInt(byte, 16));
  return crypto.subtle.verify('HMAC', key, digest, body as BufferSource);
}

/** Mode-bound provider boundary. The private ledger owns admission, leases and monotonic event recording. */
export function paymentService({ env, rpc, fetcher = fetch }: Deps) {
  const mode: PaymentMode = env.RAZORPAY_MODE === 'live' ? 'live' : 'test';
  const prefix = `RAZORPAY_${mode.toUpperCase()}_`;
  // Legacy credentials are retained for the mode their public key identifies.
  // Never mix a new key with a legacy key secret or webhook signing secret.
  const explicit = env[`${prefix}KEY_ID`] !== undefined;
  const legacy = env.RAZORPAY_KEY_ID?.startsWith(`rzp_${mode}_`) === true;
  const value = (name: string) => explicit ? env[`${prefix}${name}`] ?? '' : legacy ? env[`RAZORPAY_${name}`] ?? '' : '';
  const keyId = value('KEY_ID'), keySecret = value('KEY_SECRET');
  const account = value('ACCOUNT_ID'), webhookSecret = value('WEBHOOK_SECRET');
  const credentialsReady = ['test', 'live'].includes(env.RAZORPAY_MODE ?? '')
    && new RegExp(`^rzp_${mode}_[A-Za-z0-9]{1,120}$`).test(keyId) && /^[\x21-\x7e]{1,512}$/.test(keySecret)
    && /^acc_[A-Za-z0-9]{1,120}$/.test(account) && webhookSecret.trim().length > 0;
  const enabled = env.FL_PAYMENTS_ENABLED === 'true' && credentialsReady;
  const binding = { _mode: mode, _key_id: keyId, _account_id: account };
  const configured = (receipt = false) => { if (!(receipt ? credentialsReady : enabled)) fail(503, 'PAYMENTS_DISABLED', 'Payments are not configured.'); };
  const call = (action: string, actor: string | null, payload: Payload) => rpc(action, actor, { ...payload, ...binding });
  function input(actor: string | null, payload: Payload, verification = false): string {
    configured();
    const p = record(payload);
    const allowed = verification ? ['order_id', 'purpose', 'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature', '_guest_hash'] : ['order_id', 'purpose', '_guest_hash'];
    if (!(actor && uuid.test(actor)) && !(actor === null && typeof p?._guest_hash === 'string' && /^[a-f0-9]{64}$/.test(p._guest_hash))) fail(401, 'AUTH_REQUIRED', 'A saved order session is required to continue to payment.');
    if (!p || Object.keys(p).some(key => !allowed.includes(key)) || typeof p.order_id !== 'string' || !uuid.test(p.order_id) || p.purpose !== undefined && p.purpose !== 'purchase') {
      return fail(400, 'INVALID_PAYMENT_REQUEST', 'A standard order is required for checkout.');
    }
    if (verification && (!providerOrderId.test(String(p.razorpay_order_id)) || !providerPaymentId.test(String(p.razorpay_payment_id)) || typeof p.razorpay_signature !== 'string' || !/^[a-f0-9]{64}$/i.test(p.razorpay_signature))) {
      fail(400, 'INVALID_PAYMENT_REQUEST', 'The checkout confirmation is incomplete.');
    }
    return p.order_id;
  }
  function summary(value: unknown, expectedOrder?: string): PaymentSummary {
    const p = record(value);
    if (!p || typeof p.id !== 'string' || !uuid.test(p.id) || typeof p.order_id !== 'string' || !uuid.test(p.order_id)
      || expectedOrder !== undefined && p.order_id !== expectedOrder || p.purpose !== 'purchase'
      || p.provider_mode !== mode || p.currency !== 'INR' || !Number.isSafeInteger(p.amount_minor) || p.amount_minor < 1
      || !['creating', 'ready', 'unknown', 'failed'].includes(p.setup_state)
      || !['pending', 'created', 'authorized', 'failed', 'captured'].includes(p.status)
      || p.provider_order_id != null && (typeof p.provider_order_id !== 'string' || !providerOrderId.test(p.provider_order_id))
      || p.setup_state === 'ready' && !p.provider_order_id) return ledgerInvalid();
    const safe: PaymentSummary = { id: p.id, order_id: p.order_id, purpose: 'purchase', status: p.status, amount_minor: p.amount_minor, currency: 'INR', provider_mode: mode, setup_state: p.setup_state, provider_order_id: p.provider_order_id ?? null };
    if (p.provider_payment_id != null && (typeof p.provider_payment_id !== 'string' || !providerPaymentId.test(p.provider_payment_id))) return ledgerInvalid();
    if (p.provider_payment_id !== undefined) safe.provider_payment_id = p.provider_payment_id;
    for (const key of ['paid_at', 'captured_at', 'created_at', 'updated_at'] as const) {
      if (p[key] === null) { if (key === 'paid_at' || key === 'captured_at') safe[key] = null; }
      else if (typeof p[key] === 'string' && p[key].length <= 64 && Number.isFinite(Date.parse(p[key]))) safe[key] = p[key];
    }
    return safe;
  }
  async function provider(path: string, body?: Payload): Promise<Record<string, any>> {
    try {
      const response = await fetcher(`https://api.razorpay.com/v1/${path}`, {
        method: body ? 'POST' : 'GET', redirect: 'error',
        headers: { authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, 'content-type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new ProviderFailure(![400, 401, 403, 404, 422].includes(response.status), response.status);
      }
      const raw = await bytes(response.body);
      const result = record(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)));
      if (!result) throw new ProviderFailure(true);
      return result;
    } catch (error) { if (error instanceof ProviderFailure) throw error; throw new ProviderFailure(true); }
  }
  function orderFacts(value: Record<string, any>, payment: PaymentSummary) {
    if (value.entity !== 'order' || typeof value.id !== 'string' || !providerOrderId.test(value.id)
      || payment.provider_order_id && value.id !== payment.provider_order_id
      || value.amount !== payment.amount_minor || value.currency !== payment.currency || value.receipt !== `fl_${payment.id}`
      || value.partial_payment === true) providerInvalid();
  }
  function paymentFacts(value: unknown, payment: PaymentSummary, expectedId?: string): Facts | null {
    const p = record(value);
    if (!p || p.entity !== 'payment' || typeof p.id !== 'string' || !providerPaymentId.test(p.id)
      || expectedId !== undefined && p.id !== expectedId || p.order_id !== payment.provider_order_id
      || p.amount !== payment.amount_minor || p.currency !== payment.currency
      || !['captured', 'authorized', 'failed', 'created'].includes(p.status)
      || p.captured !== (p.status === 'captured') || p.amount_refunded != null && p.amount_refunded !== 0) return providerInvalid();
    if (p.status === 'created') return null;
    return { provider_order_id: p.order_id, provider_payment_id: p.id, amount_minor: p.amount, currency: 'INR', status: p.status };
  }
  async function paymentList(payment: PaymentSummary) {
    const result = await provider(`orders/${payment.provider_order_id}/payments`);
    if (result.entity !== 'collection' || !Array.isArray(result.items) || result.items.length > 100
      || !Number.isSafeInteger(result.count) || result.count !== result.items.length) return providerInvalid();
    // Validate the whole bounded response before writing; capture is processed last.
    const facts = result.items.map(item => paymentFacts(item, payment)).filter((item): item is Facts => item !== null);
    if (facts.filter(item => item.status === 'captured').length > 1) return providerInvalid();
    return { count: result.count, facts: facts.sort((a, b) => ({ failed: 0, authorized: 1, captured: 2 }[a.status] - { failed: 0, authorized: 1, captured: 2 }[b.status])) };
  }
  // Only receipt handling can see a retired binding. Never return it from
  // begin/read as the current purchase or treat a late event as settlement.
  function receiptSummary(value: unknown, expectedOrder?: string) {
    const row = record(value);
    return summary(row?.purpose === 'superseded_purchase' ? { ...row, purpose: 'purchase' } : row, expectedOrder);
  }
  async function recordEvent(payment: PaymentSummary, facts: Facts, eventId: string) {
    const result = await call('payment.event', null, { provider_event_id: eventId, ...facts });
    // A switch can win the order lock between a customer read and its event.
    // Keep the verified evidence but don't return the retired row as payable.
    if (result?.payment?.purpose === 'superseded_purchase' && !eventId.startsWith('webhook:')) {
      fail(409, 'CHECKOUT_CHANGED', 'Checkout changed. Reopen your saved order to check its status.');
    }
    return receiptSummary(result?.payment, payment.order_id);
  }
  async function checkCouponSwitch(value: unknown, orderId: string, amount: unknown) {
    configured();
    const payment = summary(value, orderId);
    if (payment.amount_minor !== amount || !['created', 'failed'].includes(payment.status)
      || payment.paid_at || payment.captured_at) return ledgerInvalid();
    if (payment.setup_state === 'failed' && !payment.provider_order_id) return;
    if (payment.setup_state !== 'ready' || !payment.provider_order_id) return ledgerInvalid();
    const { count, facts } = await paymentList(payment);
    const activePayment = facts.findLast(fact => fact.status !== 'failed');
    if (activePayment) await recordEvent(payment, activePayment, `status:${activePayment.provider_payment_id}:${activePayment.status}`);
    const pending = () => fail(409, 'PAYMENT_IN_PROGRESS', 'Check your earlier payment before continuing. Your gift is saved.');
    // A created payment is still in flight, unlike a created order with no payments.
    if (activePayment || count !== facts.length) return pending();
    const order = await provider(`orders/${payment.provider_order_id}`);
    orderFacts(order, payment);
    if (order.status !== (count ? 'attempted' : 'created') || order.attempts !== count
      || order.amount_paid !== 0 || order.amount_due !== payment.amount_minor) return pending();
  }
  const capability = (payload: Payload) => payload._guest_hash === undefined ? {} : { _guest_hash: payload._guest_hash };
  async function begin(actor: string | null, payload: Payload) {
    const orderId = input(actor, payload), access = capability(payload), result = await call('payment.begin', actor, { order_id: orderId, ...access });
    let payment = summary(result?.payment, orderId);
    const response = (pending = false) => ({ payment, key_id: keyId, checkout_name: 'Forever Link', mode, ...(pending ? { pending: true } : {}) });
    if (!result.claim_token || payment.provider_order_id || payment.status === 'captured') return response(payment.setup_state === 'creating' || payment.setup_state === 'unknown');
    if (typeof result.claim_token !== 'string' || !uuid.test(result.claim_token) || payment.setup_state !== 'creating') return ledgerInvalid();
    const claimPayload = { payment_id: payment.id, claim_token: result.claim_token, ...access };
    let order: Record<string, any>;
    try {
      order = await provider('orders', { amount: payment.amount_minor, currency: 'INR', receipt: `fl_${payment.id}`, partial_payment: false, notes: { payment_id: payment.id, order_id: payment.order_id } });
      orderFacts(order, payment);
    } catch (error) {
      const ambiguous = !(error instanceof ProviderFailure) || error.ambiguous;
      try { payment = summary((await call('payment.setup_failed', actor, { ...claimPayload, ambiguous }))?.payment, orderId); }
      catch { return fail(503, 'PAYMENT_SETUP_PENDING', 'Payment setup needs confirmation. Please check this order before trying again.'); }
      if (ambiguous) return response(true);
      throw new ProviderFailure(false);
    }
    try { payment = summary((await call('payment.attach', actor, { ...claimPayload, provider_order_id: order.id }))?.payment, orderId); }
    catch {
      // Even when attachment commits but its response is lost, never create another provider order.
      try { await call('payment.setup_failed', actor, { ...claimPayload, ambiguous: true }); } catch { /* The lease remains unresolved and cannot be reused. */ }
      return fail(503, 'PAYMENT_SETUP_PENDING', 'Payment setup needs confirmation. Please check this order before trying again.');
    }
    return response();
  }
  async function verify(actor: string | null, payload: Payload) {
    const orderId = input(actor, payload, true);
    const payment = summary((await call('payment.read', actor, { order_id: orderId, ...capability(payload) }))?.payment, orderId);
    if (!payment.provider_order_id || payload.razorpay_order_id !== payment.provider_order_id
      || !await signatureValid(keySecret, encoder.encode(`${payment.provider_order_id}|${payload.razorpay_payment_id}`), payload.razorpay_signature)) {
      fail(401, 'INVALID_PAYMENT_SIGNATURE', 'The checkout confirmation could not be verified.');
    }
    const facts = paymentFacts(await provider(`payments/${payload.razorpay_payment_id}`), payment, String(payload.razorpay_payment_id));
    if (!facts) return { payment, mode, pending: true };
    return { payment: await recordEvent(payment, facts, `verify:${facts.provider_payment_id}:${facts.status}`), mode };
  }
  async function status(actor: string | null, payload: Payload) {
    const orderId = input(actor, payload), result = await call('payment.read', actor, { order_id: orderId, ...capability(payload) });
    if (result?.payment === null) return { payment: null, mode };
    let payment = summary(result?.payment, orderId);
    if (payment.provider_order_id && payment.status !== 'captured') {
      const list = await paymentList(payment);
      for (const facts of list.facts) payment = await recordEvent(payment, facts, `status:${facts.provider_payment_id}:${facts.status}`);
      if (list.count > list.facts.length && payment.status !== 'captured') return { payment, mode, pending: true };
    }
    return { payment, mode };
  }
  async function webhook(request: Request, afterVerification?: (event: Record<string, any>) => Promise<boolean>): Promise<{ received: true; ignored?: true }> {
    // Closing admission cannot discard captures from a checkout already opened.
    configured(true);
    if (request.method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', 'Use POST for payment receipts.');
    const raw = await bytes(request.body);
    if (!await signatureValid(webhookSecret, raw, request.headers.get('x-razorpay-signature'))) fail(401, 'INVALID_WEBHOOK_SIGNATURE', 'Payment receipt verification failed.');
    let event: Record<string, any> | null;
    try { event = record(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw))); } catch { return fail(400, 'INVALID_PAYMENT_RECEIPT', 'The payment receipt is invalid.'); }
    if (!event || event.entity !== 'event') return fail(400, 'INVALID_PAYMENT_RECEIPT', 'The payment receipt is invalid.');
    if (event.account_id !== account) fail(401, 'INVALID_WEBHOOK_ACCOUNT', 'Payment receipt verification failed.');
    const id = request.headers.get('x-razorpay-event-id');
    if (!id || !/^[A-Za-z0-9_-]{1,200}$/.test(id)) fail(400, 'INVALID_PAYMENT_RECEIPT', 'A valid payment receipt identifier is required.');
    if (afterVerification && await afterVerification(event)) return { received: true };
    if (!['payment.captured', 'payment.authorized', 'payment.failed', 'order.paid'].includes(event.event)) return { received: true, ignored: true };
    const paymentEntity = record(event.payload?.payment?.entity), orderEntity = record(event.payload?.order?.entity);
    const orderId = event.event === 'order.paid' ? orderEntity?.id : paymentEntity?.order_id;
    if (event.event !== 'order.paid' && paymentEntity && orderId == null) return { received: true, ignored: true };
    if (typeof orderId !== 'string' || !providerOrderId.test(orderId)) fail(400, 'INVALID_PAYMENT_RECEIPT', 'The payment receipt has no valid provider order.');
    const found = await call('payment.lookup', null, { provider_order_id: orderId });
    if (found?.ignored === true || found?.payment === null) return { received: true, ignored: true };
    const payment = receiptSummary(found?.payment);
    if (payment.provider_order_id !== orderId) return ledgerInvalid();
    let facts: Facts;
    if (event.event === 'order.paid') {
      if (!orderEntity) return providerInvalid();
      orderFacts(orderEntity, payment);
      if (orderEntity.status !== 'paid' || orderEntity.amount_paid !== payment.amount_minor || orderEntity.amount_due !== 0) return providerInvalid();
      if (paymentEntity?.order_id !== undefined && paymentEntity.order_id !== orderId) return providerInvalid();
      if (paymentEntity && ['id', 'entity', 'amount', 'currency', 'status', 'captured', 'order_id'].every(key => Object.hasOwn(paymentEntity, key))) {
        const complete = paymentFacts(paymentEntity, payment);
        if (!complete || complete.status !== 'captured') return providerInvalid();
        facts = complete;
      } else {
        const captures = (await paymentList(payment)).facts.filter(item => item.status === 'captured');
        if (captures.length !== 1) return providerInvalid();
        facts = captures[0];
        if (paymentEntity?.id !== undefined && paymentEntity.id !== facts.provider_payment_id) return providerInvalid();
      }
    } else {
      const complete = paymentFacts(paymentEntity, payment);
      if (!complete || event.event !== `payment.${complete.status}`) return providerInvalid();
      facts = complete;
    }
    await recordEvent(payment, facts, `webhook:${id}`);
    return { received: true };
  }
  return { enabled, mode, credentialsReady, binding, provider, begin, verify, status, webhook, checkCouponSwitch };
}
