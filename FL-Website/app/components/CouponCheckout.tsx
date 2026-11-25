import { useEffect, useId, useRef, useState } from 'react';
import { backendRequest, formatMoney, type CouponCheckoutStatus, type CouponQuote, type OrderSummary } from '../lib/backend';
import styles from '../styles/backend.module.css';

export function couponCheckoutBlocksPayment(status?: CouponCheckoutStatus | null) {
  return Boolean(status && !['none', 'expired'].includes(status.state));
}

const samePrice = (first: CouponQuote, second: CouponQuote) => first.code === second.code
  && first.original_amount_minor === second.original_amount_minor && first.amount_minor === second.amount_minor;
const errorMessage = (failure: unknown) => failure instanceof Error ? failure.message : 'Coupon checkout is temporarily unavailable. Try again.';

function openHostedCheckout(value?: string) {
  let url: URL | undefined;
  try { if (value) url = new URL(value); } catch { /* The provider link is validated below. */ }
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port
    || !(url.hostname === 'rzp.io' || url.hostname === 'razorpay.com' || url.hostname.endsWith('.razorpay.com'))) {
    throw new Error('The secure checkout link is unavailable. Check your checkout status and try again.');
  }
  window.location.assign(url.href);
}

export function useCouponCheckout({ userId, productId, contextKey, order, enabled, testMode, paused, onConfirmed }: {
  userId?: string; productId: string | null; order?: OrderSummary | null; enabled: boolean;
  contextKey?: string; testMode?: boolean; paused?: boolean; onConfirmed?: (orderId: string) => void | Promise<void>;
}) {
  const orderId = order?.id;
  const scope = userId ? `${userId}:${productId}:${contextKey || orderId || ''}` : '';
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const orderRef = useRef(orderId);
  orderRef.current = orderId;
  const active = useRef(true);
  const operation = useRef(false);
  const confirmedCallback = useRef(onConfirmed);
  confirmedCallback.current = onConfirmed;
  const [input, setInput] = useState<{ scope: string; orderId?: string; code: string; quote?: CouponQuote; error?: string }>();
  const [reservation, setReservation] = useState<{ scope: string; orderId: string; projection: string; status: CouponCheckoutStatus }>();
  const [statusError, setStatusError] = useState<{ scope: string; orderId: string; message: string }>();
  const [busy, setBusy] = useState(false);
  const chosen = scope && input?.scope === scope && (!input.orderId || input.orderId === orderId) ? input : undefined;
  const projected = scope && order?.coupon_state ? {
    state: order.coupon_state, coupon: order.coupon ?? undefined, expires_at: order.coupon_expires_at ?? undefined,
  } : undefined;
  const projection = projected ? `${projected.state}:${projected.coupon?.code}:${projected.expires_at}` : '';
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  const status = projected?.state === 'confirmed' ? projected
    : scope && reservation?.scope === scope && reservation.orderId === orderId && reservation.projection === projection ? reservation.status : projected;
  const statusMessage = statusError?.scope === scope && statusError.orderId === orderId ? statusError.message : '';
  const reserved = couponCheckoutBlocksPayment(status);
  const quote = reserved ? status?.coupon ?? projected?.coupon : chosen?.quote;

  const scopeIsCurrent = () => active.current && scopeRef.current === scope;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function edit(code: string) { setInput({ scope, orderId, code }); }

  async function apply() {
    const code = chosen?.code.trim();
    if (!enabled || !userId || !code || operation.current) return;
    operation.current = true; setBusy(true);
    try {
      const target = orderId && order?.role !== 'guest' ? { order_id: orderId } : { product_id: productId };
      const { coupon } = await backendRequest<{ coupon: CouponQuote }>('coupons.quote', { code, ...target }, { expectedUserId: userId });
      if (testMode && coupon.amount_minor === 0) throw new Error('No-payment coupon checkout is unavailable in Test Mode.');
      if (scopeIsCurrent() && orderRef.current === orderId) setInput({ scope, orderId, code: coupon.code, quote: coupon });
    } catch (failure) {
      if (scopeIsCurrent() && orderRef.current === orderId) setInput({ scope, orderId, code, error: errorMessage(failure) });
    } finally { operation.current = false; if (active.current) setBusy(false); }
  }

  async function read(id: string, resume = false) {
    if (!userId || operation.current || !scopeIsCurrent()) return;
    const before = projectionRef.current;
    operation.current = true; setBusy(true); setStatusError(undefined);
    try {
      const result = await backendRequest<CouponCheckoutStatus>('coupons.status', { order_id: id }, { expectedUserId: userId });
      if (!scopeIsCurrent() || orderRef.current !== id || projectionRef.current !== before) return;
      setReservation({ scope, orderId: id, projection: before, status: result });
      if (result.state === 'expired' && reserved && chosen?.quote) setInput({ scope, orderId: id, code: chosen.code });
      if (result.state === 'confirmed') await confirmedCallback.current?.(id);
      if (resume && result.state === 'open' && scopeIsCurrent()) openHostedCheckout(result.checkout_url);
      return result;
    } catch (failure) {
      if (scopeIsCurrent()) setStatusError({ scope, orderId: id, message: errorMessage(failure) });
    } finally { operation.current = false; if (active.current) setBusy(false); }
  }

  async function start(id: string, coupon: CouponQuote) {
    if (!userId || !enabled || operation.current || !scopeIsCurrent()) return;
    const before = projectionRef.current;
    operation.current = true; setBusy(true); setStatusError(undefined);
    // Retain a recovery action if the start request commits before its response is lost.
    setReservation({ scope, orderId: id, projection: before, status: { state: 'pending', coupon } });
    try {
      const result = await backendRequest<CouponCheckoutStatus>('coupons.start', {
        order_id: id, code: coupon.code, original_amount_minor: coupon.original_amount_minor, amount_minor: coupon.amount_minor,
      }, { expectedUserId: userId });
      if (!scopeIsCurrent() || orderRef.current !== id || projectionRef.current !== before) return;
      setReservation({ scope, orderId: id, projection: before, status: result });
      if (result.state === 'confirmed') await confirmedCallback.current?.(id);
      if (result.state === 'open' && result.coupon && samePrice(result.coupon, coupon)) openHostedCheckout(result.checkout_url);
      if (['expired', 'none'].includes(result.state)) setInput({ scope, orderId: id, code: coupon.code });
    } catch (failure) {
      if (scopeIsCurrent()) {
        setInput({ scope, orderId: id, code: coupon.code });
        setStatusError({ scope, orderId: id, message: errorMessage(failure) });
      }
    } finally { operation.current = false; if (active.current) setBusy(false); }
  }

  const shouldCheck = Boolean(orderId && reserved && userId && !paused && !statusMessage && !order?.paid_at && !order?.coupon_confirmed_at);
  useEffect(() => {
    if (!shouldCheck || !orderId) return;
    const check = () => { if (document.visibilityState === 'visible') void read(orderId); };
    check();
    const timer = window.setInterval(check, 15000);
    return () => window.clearInterval(timer);
  }, [scope, orderId, shouldCheck, projected?.state, projected?.expires_at]);

  return {
    code: chosen?.code ?? '', quote, busy, status, reserved, error: statusMessage || chosen?.error,
    ready: !chosen?.code.trim() || Boolean(chosen.quote), edit, apply, start, read,
  };
}

export function CouponControls({ checkout, enabled, orderId, disabled, signIn, collapsible = false, expanded: controlledExpanded, onExpandedChange }: {
  checkout: ReturnType<typeof useCouponCheckout>; enabled: boolean; orderId?: string; disabled?: boolean; signIn?: () => void; collapsible?: boolean;
  expanded?: boolean; onExpandedChange?: (expanded: boolean) => void;
}) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = controlledExpanded ?? localExpanded;
  const setExpanded = onExpandedChange ?? setLocalExpanded;
  const entryId = useId();
  const { code, quote, busy, status, reserved, error, edit, apply, read } = checkout;
  if (!enabled && !status && !error && !code) return null;
  const expiresAt = status?.expires_at && !Number.isNaN(Date.parse(status.expires_at)) ? new Date(status.expires_at) : null;
  // Keep in-progress input and feedback visible; recovery never enters the disclosure.
  const hasEntryState = Boolean(code || quote || busy || error);
  const entryExpanded = !collapsible || expanded || hasEntryState;
  const remove = code && <button className={`${styles.secondary}${collapsible ? ' coupon-remove' : ''}`} type="button" disabled={disabled || busy} onClick={() => edit('')}>Remove coupon</button>;
  return <div className={`${styles.form}${collapsible ? ' payment-coupon' : ''}`} aria-label="Coupon checkout">
    {reserved ? <>
      <p className={styles.notice} role="status">{status?.state === 'open' ? 'Your discounted checkout is ready to resume.'
        : status?.state === 'needs_attention' ? 'Your discounted payment needs a status check before you can continue.'
        : status?.state === 'confirmed' ? 'Your checkout is confirmed. Refresh the order for your gift details.'
        : 'Your discounted checkout is awaiting confirmation. Check its status before trying another payment.'}
        {expiresAt && status?.state === 'open' && <> The link expires at <time dateTime={expiresAt.toISOString()}>{expiresAt.toLocaleString()}</time>.</>}
      </p>
      {orderId && <div className={styles.actions}>
        {status?.state === 'open' && <button className={styles.button} type="button" disabled={disabled || busy} onClick={() => void read(orderId, true)}>Resume discounted payment</button>}
        <button className={styles.secondary} type="button" disabled={disabled || busy} onClick={() => void read(orderId)}>Check coupon checkout status</button>
      </div>}
    </> : <>
      {status?.state === 'expired' && <p className={styles.notice} role="status">Your discounted payment link expired. You can apply a coupon again or continue at full price.</p>}
      {collapsible && (enabled || code) && !hasEntryState && <button className="coupon-disclosure" type="button" aria-expanded={entryExpanded} aria-controls={entryId} disabled={disabled} onClick={() => setExpanded(!expanded)}>Have a coupon?<span aria-hidden="true">{entryExpanded ? '−' : '+'}</span></button>}
      {(enabled || code) && <div id={entryId} className={collapsible ? 'coupon-entry-content' : undefined} hidden={!entryExpanded}>{entryExpanded && (signIn ? <button className={styles.secondary} type="button" onClick={signIn} disabled={disabled}>Sign in to use a coupon</button> : <>
        <div className={collapsible ? 'coupon-entry' : undefined}>
        <label>Coupon code<input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          value={code} onChange={event => edit(event.target.value)} maxLength={40} disabled={disabled || busy}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void apply(); } }} /></label>
        <div className={`${styles.actions}${collapsible ? ' coupon-entry-actions' : ''}`}>
          <button className={styles.secondary} type="button" disabled={!enabled || disabled || busy || !code.trim() || Boolean(quote)} onClick={() => void apply()}>Apply coupon</button>
          {!collapsible && remove}
        </div>
        </div>
        {collapsible && remove}
        {quote && <p className={styles.muted} role="status">Coupon {quote.code} applied.</p>}
      </>)}</div>}
    </>}
    {busy && <p role="status" className={styles.muted}>Checking coupon checkout…</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </div>;
}

export function CouponPrice({ coupon }: { coupon: CouponQuote }) {
  return <dl className={styles.form} aria-label="Coupon price breakdown">
    <div className={styles.row}><dt>Original price</dt><dd>{formatMoney(coupon.original_amount_minor, coupon.currency)}</dd></div>
    <div className={styles.row}><dt>Discount ({coupon.code})</dt><dd>−{formatMoney(coupon.discount_minor, coupon.currency)}</dd></div>
    <div className={styles.row}><dt>Total to pay</dt><dd><strong>{formatMoney(coupon.amount_minor, coupon.currency)}</strong></dd></div>
  </dl>;
}

export function couponSubmitLabel(coupon: CouponQuote) {
  return coupon.amount_minor === 0 ? 'Confirm gift for ₹0' : `Pay ${formatMoney(coupon.amount_minor, coupon.currency)} securely`;
}
