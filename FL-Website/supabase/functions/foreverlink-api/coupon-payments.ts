import { ProviderFailure, type paymentService } from './payments.ts';
import { fail, type Payload } from './validation.ts';

type Razorpay = ReturnType<typeof paymentService>;
type Mode = Razorpay['mode'];
type Rpc = (action: string, actor: string | null, payload: Payload) => Promise<any>;
type Attempt = {
  id: string;
  order_id: string;
  product_slug: string;
  provider_mode: Mode;
  provider_reference: string;
  provider_link_id?: string | null;
  provider_order_id?: string | null;
  expires_at: string;
  amount_minor: number;
  currency: 'INR';
};
type ProviderStatus = 'created' | 'expired' | 'cancelled' | 'pending' | 'captured' | 'mismatch' | 'not_created';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const reference = /^flc_[a-f0-9]{32}$/;
const linkId = /^plink_[A-Za-z0-9]{1,80}$/;
const orderId = /^order_[A-Za-z0-9]{1,80}$/;
const paymentId = /^pay_[A-Za-z0-9]{1,80}$/;
const linkEvents = new Set(['payment_link.paid', 'payment_link.partially_paid', 'payment_link.expired', 'payment_link.cancelled']);
// Razorpay polls timed-out payments for three days from creation. Leave a margin around that window.
const lateAuthorizationWindow = 73 * 60 * 60;
const record = (value: unknown): Record<string, any> | null => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : null;
const matches = (value: unknown, pattern: RegExp): value is string => typeof value === 'string' && pattern.test(value);
const clock = () => Math.floor(Date.now() / 1000);
const unix = (value: string) => Math.floor(Date.parse(value) / 1000);
const invalidLedger = (): never => fail(502, 'COUPON_LEDGER_MISMATCH', 'The saved coupon checkout could not be confirmed.');
const invalidProvider = (): never => fail(502, 'COUPON_PROVIDER_MISMATCH', 'The coupon payment could not be confirmed by the payment provider.');

function hostedUrl(value: unknown): value is string {
  return matches(value, /^https:\/\/rzp\.io\/[A-Za-z0-9/_-]{1,180}$/);
}

function attemptFor(value: unknown, expectedOrder?: unknown): Attempt {
  const a = record(value);
  if (!a || !matches(a.id, uuid) || !matches(a.order_id, uuid) || expectedOrder !== undefined && a.order_id !== expectedOrder
    || !matches(a.product_slug, /^[a-z0-9-]{1,80}$/) || !['live', 'test'].includes(a.provider_mode)
    || a.provider_reference !== `flc_${a.id.replaceAll('-', '').toLowerCase()}`
    || a.provider_link_id != null && !matches(a.provider_link_id, linkId)
    || a.provider_order_id != null && !matches(a.provider_order_id, orderId)
    || typeof a.expires_at !== 'string' || !Number.isFinite(Date.parse(a.expires_at))
    || !Number.isSafeInteger(a.amount_minor) || a.amount_minor < 1 || a.currency !== 'INR') return invalidLedger();
  return a as Attempt;
}

function couponFor(value: unknown) {
  const c = record(value);
  if (!c || !matches(c.code, /^[A-Z0-9][A-Z0-9_-]{0,39}$/) || !Number.isSafeInteger(c.discount_bps)
    || c.discount_bps < 1 || c.discount_bps > 10000 || !Number.isSafeInteger(c.original_amount_minor) || c.original_amount_minor < 1
    || !Number.isSafeInteger(c.discount_minor) || c.discount_minor < 0 || !Number.isSafeInteger(c.amount_minor) || c.amount_minor < 0
    || c.original_amount_minor - c.discount_minor !== c.amount_minor || c.currency !== 'INR') return invalidLedger();
  return { code: c.code, discount_bps: c.discount_bps, original_amount_minor: c.original_amount_minor,
    discount_minor: c.discount_minor, amount_minor: c.amount_minor, currency: 'INR' };
}

function clientResult(value: unknown) {
  const data = record(value);
  if (!data || !['none', 'open', 'pending', 'expired', 'confirmed', 'needs_attention'].includes(data.state)) return invalidLedger();
  const expiresAt = data.expires_at;
  if (expiresAt != null && (typeof expiresAt !== 'string' || !Number.isFinite(Date.parse(expiresAt)))) return invalidLedger();
  const open = data.state === 'open' && typeof expiresAt === 'string' && unix(expiresAt) > clock();
  if (open && !hostedUrl(data.checkout_url)) return invalidLedger();
  return {
    state: data.state === 'open' && !open ? 'pending' : data.state,
    ...(data.coupon != null ? { coupon: couponFor(data.coupon) } : {}),
    ...(expiresAt != null ? { expires_at: expiresAt } : {}),
    ...(open ? { checkout_url: data.checkout_url } : {}),
  };
}

function linkMatches(link: Record<string, any>, attempt: Attempt) {
  return matches(link.id, linkId) && (!attempt.provider_link_id || link.id === attempt.provider_link_id)
    && link.reference_id === attempt.provider_reference && link.amount === attempt.amount_minor && link.currency === 'INR'
    && link.expire_by === unix(attempt.expires_at) && link.accept_partial === false && link.upi_link !== true
    && hostedUrl(link.short_url) && (link.order_id == null || link.order_id === '' || matches(link.order_id, orderId));
}

const freshLink = (link: Record<string, any>, attempt: Attempt) => link.status === 'created' && !link.order_id
  && !attempt.provider_order_id && link.amount_paid === 0 && (link.payments == null || Array.isArray(link.payments) && !link.payments.length)
  && clock() < unix(attempt.expires_at);

export function couponPaymentService({ enabled, selected, providers, rpc, checkoutOrigin }: {
  enabled: boolean; selected: Mode; providers: Record<Mode, Razorpay>; rpc: Rpc; checkoutOrigin: string;
}) {
  const call = (mode: Mode, action: string, actor: string | null, payload: Payload) => rpc(action, actor, { ...payload, ...providers[mode].binding });
  const read = (actor: string | null, payload: Payload) => call(selected, 'coupons.status', actor, payload);
  const configure = () => { if (!enabled) fail(503, 'COUPONS_UNAVAILABLE', 'Coupons are currently unavailable. Your saved order is unchanged.'); };
  function reconcile(attempt: Attempt, status: ProviderStatus, facts: Payload = {}) {
    return call(attempt.provider_mode, 'coupons.reconcile', null, {
      attempt_id: attempt.id, ...(attempt.provider_link_id ? { provider_link_id: attempt.provider_link_id } : {}), provider_status: status, ...facts,
      ...(attempt.provider_order_id ? { provider_order_id: attempt.provider_order_id } : {}),
    });
  }
  function attach(attempt: Attempt, link: Record<string, any>, claimToken?: string) {
    return call(attempt.provider_mode, 'coupons.attach', null, {
      attempt_id: attempt.id, ...(claimToken ? { claim_token: claimToken } : {}), provider_link_id: link.id, checkout_url: link.short_url,
      ...(link.order_id ? { provider_order_id: link.order_id } : {}),
    });
  }
  async function observe(attempt: Attempt, link: Record<string, any>) {
    const { provider } = providers[attempt.provider_mode];
    if (!linkMatches(link, attempt)) return reconcile(attempt, 'mismatch');
    if (attempt.provider_order_id && link.order_id && attempt.provider_order_id !== link.order_id) return reconcile(attempt, 'mismatch');
    const providerOrder = link.order_id || attempt.provider_order_id;
    if (providerOrder) attempt = { ...attempt, provider_order_id: providerOrder };
    if (link.status === 'partially_paid') return reconcile(attempt, 'mismatch');
    if (link.status === 'paid') {
      const charge = Array.isArray(link.payments) && link.payments.length === 1 ? record(link.payments[0]) : null;
      if (!charge || !matches(charge.payment_id, paymentId) || charge.plink_id != null && charge.plink_id !== link.id || charge.status !== 'captured'
        || charge.amount !== attempt.amount_minor || link.amount_paid !== attempt.amount_minor) return reconcile(attempt, 'mismatch');
      const payment = await provider(`payments/${charge.payment_id}`);
      if (payment.id !== charge.payment_id || payment.entity !== 'payment' || !matches(payment.order_id, orderId)
        || providerOrder && payment.order_id !== providerOrder || payment.status !== 'captured' || payment.captured !== true
        || payment.amount !== attempt.amount_minor || payment.currency !== 'INR' || payment.amount_refunded != null && payment.amount_refunded !== 0
        || payment.amount_captured != null && payment.amount_captured !== attempt.amount_minor) {
        return reconcile(attempt, 'mismatch', { provider_payment_id: charge.payment_id });
      }
      return reconcile(attempt, 'captured', {
        provider_payment_id: payment.id, provider_order_id: payment.order_id,
        provider_amount_minor: payment.amount, provider_currency: payment.currency,
        event_id: `coupon:${attempt.provider_mode}:${payment.id}:captured`,
      });
    }
    if (!['created', 'expired', 'cancelled'].includes(link.status) || link.amount_paid !== 0 || link.payments != null && (!Array.isArray(link.payments) || link.payments.length > 0)) {
      return reconcile(attempt, 'mismatch');
    }
    const terminal = link.status === 'expired' || link.status === 'cancelled';
    if (link.status === 'expired' && clock() < unix(attempt.expires_at)) return reconcile(attempt, 'pending');
    if (providerOrder) {
      const result = await provider(`orders/${providerOrder}/payments`);
      if (result.entity !== 'collection' || !Array.isArray(result.items) || result.items.length >= 100 || result.count !== result.items.length) return invalidProvider();
      const active = result.items.some(item => {
        const payment = record(item);
        if (!payment || payment.entity !== 'payment' || !matches(payment.id, paymentId) || payment.order_id !== providerOrder
          || payment.currency !== 'INR' || payment.amount !== attempt.amount_minor || !Number.isSafeInteger(payment.created_at)
          || payment.created_at <= 0 || !['created', 'authorized', 'captured', 'failed', 'refunded'].includes(payment.status)) return invalidProvider();
        return ['created', 'authorized', 'captured'].includes(payment.status)
          || payment.status === 'failed' && clock() < payment.created_at + lateAuthorizationWindow;
      });
      if (active) return reconcile(attempt, 'pending');
    } else if (terminal && clock() < Math.max(unix(attempt.expires_at), Number(link.cancelled_at) || 0, Number(link.expired_at) || 0) + lateAuthorizationWindow) {
      // The Payment Link response lists captured payments only. Without a bound order, a late authorization can still be invisible here.
      return reconcile(attempt, 'pending');
    }
    if (terminal) return reconcile(attempt, link.status);
    return reconcile(attempt, clock() < unix(attempt.expires_at) ? 'created' : 'pending');
  }
  async function refresh(attempt: Attempt, fallback?: unknown) {
    const razorpay = providers[attempt.provider_mode];
    if (!razorpay.credentialsReady) {
      const current = record(fallback);
      return current?.state === 'open' ? { ...current, state: 'pending' } : fallback;
    }
    if (attempt.provider_link_id) return observe(attempt, await razorpay.provider(`payment_links/${attempt.provider_link_id}`));
    // Only the reservation winner can create. A retry after an unknown response recovers the exact same provider reference.
    const list = await razorpay.provider(`payment_links?${new URLSearchParams({ reference_id: attempt.provider_reference, count: '2' })}`);
    if (!Array.isArray(list.payment_links) || list.payment_links.length > 1) return invalidProvider();
    if (!list.payment_links.length) return clock() >= unix(attempt.expires_at) ? reconcile(attempt, 'not_created') : fallback;
    const link = record(list.payment_links[0]);
    if (!link || !linkMatches(link, attempt)) return invalidProvider();
    const result = await attach(attempt, link);
    if (freshLink(link, attempt)) return result;
    return observe({ ...attempt, provider_link_id: link.id }, link);
  }
  async function preview(payload: Payload) {
    configure();
    const result = await rpc('coupons.preview', null, { ...payload, _mode: selected });
    if (result?.state === 'rate_limited') fail(429, 'TOO_MANY_ATTEMPTS', 'Too many coupon attempts. Please wait before trying again.');
    if (result?.state === 'depleted') fail(409, 'COUPON_DEPLETED', 'This coupon has no uses available right now.');
    if (result?.state === 'unavailable') fail(400, 'COUPON_UNAVAILABLE', 'This coupon is invalid, expired, or unavailable for this gift.');
    if (result?.state !== 'preview') return invalidLedger();
    const coupon = couponFor(result.coupon);
    if (coupon.code !== payload.code) return invalidLedger();
    return { coupon };
  }
  async function quote(actor: string | null, payload: Payload) {
    configure();
    const result = await call(selected, 'coupons.quote', actor, payload);
    return { coupon: couponFor(result?.coupon) };
  }
  async function start(actor: string | null, payload: Payload) {
    configure();
    let result = await call(selected, 'coupons.start', actor, payload);
    if (result?.check_payment) {
      if (!actor || typeof payload.order_id !== 'string') return invalidLedger();
      const snapshot = result.check_payment;
      await providers[selected].checkCouponSwitch(snapshot, payload.order_id, payload.original_amount_minor);
      result = await call(selected, 'coupons.start', actor, { ...payload, _checked_payment: snapshot });
    }
    if (!result?.claim_token) return clientResult(result);
    const attempt = attemptFor(result.attempt, payload.order_id);
    if (attempt.provider_mode !== selected || attempt.provider_link_id || !matches(result.claim_token, uuid)) return invalidLedger();
    const claimToken = result.claim_token;
    const expireBy = unix(attempt.expires_at);
    if (expireBy <= clock() || expireBy > clock() + 30 * 60) return invalidLedger();
    const callback = new URL(`/personalise/${attempt.product_slug}`, checkoutOrigin);
    callback.searchParams.set('order', attempt.order_id);
    callback.hash = 'payment';
    let link: Record<string, any>;
    try {
      link = await providers[selected].provider('payment_links', {
        amount: attempt.amount_minor, currency: 'INR', reference_id: attempt.provider_reference, expire_by: expireBy,
        description: 'Forever Link gift', accept_partial: false, upi_link: false,
        notify: { sms: false, email: false }, reminder_enable: false,
        callback_url: callback.href, callback_method: 'get',
      });
      if (!linkMatches(link, attempt)) invalidProvider();
    } catch (error) {
      // Razorpay can reject a duplicate reference with HTTP 400. Recover it through a read instead of releasing its hold.
      const ambiguous = !(error instanceof ProviderFailure) || error.ambiguous || error.responseStatus === 400;
      const outcome = await call(selected, 'coupons.setup_failed', null, { attempt_id: attempt.id, claim_token: claimToken, ambiguous });
      if (ambiguous) return clientResult(outcome);
      throw error;
    }
    const attached = await attach(attempt, link, claimToken);
    if (freshLink(link, attempt)) return clientResult(attached);
    return clientResult(await observe({ ...attempt, provider_link_id: link.id }, link));
  }
  async function status(actor: string | null, payload: Payload) {
    const result = await read(actor, payload);
    if (!result?.attempt || !['pending', 'open', 'expired', 'needs_attention'].includes(result.state)) return clientResult(result);
    const attempt = attemptFor(result.attempt, payload.order_id);
    if (!providers[attempt.provider_mode].credentialsReady && result.state === 'open') return clientResult({ ...result, state: 'pending' });
    if (result.refresh !== true) return clientResult(result);
    try { return clientResult(await refresh(attempt, result)); }
    catch (error) {
      if (result.state === 'expired' && error instanceof ProviderFailure) return clientResult(result);
      throw error;
    }
  }
  async function receipt(mode: Mode, event: Record<string, any>) {
    if (!linkEvents.has(event.event)) return false;
    const link = record(event.payload?.payment_link?.entity);
    if (!link || !matches(link.reference_id, reference)) return false;
    if (!matches(link.id, linkId)) return invalidProvider();
    const found = await call(mode, 'coupons.find', null, { provider_link_id: link.id, provider_reference: link.reference_id });
    if (!found?.attempt) return false;
    const attempt = attemptFor(found.attempt);
    if (mode !== attempt.provider_mode || attempt.provider_reference !== link.reference_id || attempt.provider_link_id && attempt.provider_link_id !== link.id) return invalidLedger();
    const current = await providers[mode].provider(`payment_links/${link.id}`);
    if (current.id !== link.id || current.reference_id !== attempt.provider_reference) return invalidProvider();
    if (!linkMatches(current, attempt) && !attempt.provider_link_id) return invalidProvider();
    if (event.event === 'payment_link.paid' && current.status !== 'paid') return invalidProvider();
    if (event.event === 'payment_link.partially_paid' && !['partially_paid', 'paid'].includes(current.status)) return invalidProvider();
    if (!attempt.provider_link_id) await attach(attempt, current);
    await observe({ ...attempt, provider_link_id: current.id }, current);
    return true;
  }
  async function sweep() {
    await Promise.allSettled((['live', 'test'] as const).filter(mode => providers[mode].credentialsReady).map(async mode => {
      const due = await call(mode, 'coupons.due', null, { limit: 3 });
      if (!Array.isArray(due?.attempts)) return;
      await Promise.allSettled(due.attempts.slice(0, 3).map(async (value: unknown) => {
        const attempt = attemptFor(value);
        if (attempt.provider_mode !== mode) return invalidLedger();
        await refresh(attempt);
      }));
    }));
  }
  return { preview, quote, start, status, receipt, sweep };
}
