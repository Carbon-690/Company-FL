import { useEffect, useId, useRef, useState } from 'react';
import { backendRequest, formatMoney, type CouponCheckoutStatus, type CouponQuote, type OrderSummary, type PaymentSummary } from '../lib/backend';
import styles from '../styles/backend.module.css';

export function canSwitchToCoupon(payment: PaymentSummary | null | undefined, mode?: string) {
  return !payment || (payment.purpose === 'purchase' && payment.provider_mode === mode
    && !payment.paid_at && !payment.captured_at && ['created', 'failed'].includes(payment.status)
    && (payment.setup_state === 'ready' && Boolean(payment.provider_order_id)
      || payment.setup_state === 'failed' && !payment.provider_order_id));
}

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

export function useCouponCheckout({ userId, productId, contextKey, order, enabled, testMode, paused, guestPreview, savedCode, onEdit, onConfirmed }: {
  userId?: string; productId: string | null; order?: OrderSummary | null; enabled: boolean;
  contextKey?: string; testMode?: boolean; paused?: boolean; guestPreview?: boolean; savedCode?: string;
  onEdit?: () => void; onConfirmed?: (orderId: string) => void | Promise<void>;
}) {
  const orderId = order?.id;
  const scope = userId || guestPreview && contextKey ? `${userId ?? 'guest'}:${productId}:${contextKey || orderId || ''}` : '';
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
  const code = chosen?.code ?? savedCode ?? '';
  const projected = userId && order?.coupon_state ? {
    state: order.coupon_state, coupon: order.coupon ?? undefined, expires_at: order.coupon_expires_at ?? undefined,
  } : undefined;
  const projection = projected ? `${projected.state}:${projected.coupon?.code}:${projected.expires_at}` : '';
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  const status = projected?.state === 'confirmed' ? projected
    : scope && reservation?.scope === scope && reservation.orderId === orderId && reservation.projection === projection ? reservation.status : projected;
  const statusMessage = statusError?.scope === scope && statusError.orderId === orderId ? statusError.message : '';
  const reserved = couponCheckoutBlocksPayment(status);
  const quote = reserved ? status?.coupon ?? projected?.coupon : enabled ? chosen?.quote : undefined;

  const scopeIsCurrent = () => active.current && scopeRef.current === scope;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function edit(code: string) {
    setInput({ scope, orderId, code });
    onEdit?.();
  }

  async function apply() {
    const requestedCode = code.trim();
    if (!enabled || !requestedCode || !scope || (!userId && !guestPreview) || operation.current) return;
    operation.current = true; setBusy(true);
    try {
      const target = userId && orderId && order?.role !== 'guest' ? { order_id: orderId } : { product_id: productId };
      const { coupon } = await backendRequest<{ coupon: CouponQuote }>(userId ? 'coupons.quote' : 'coupons.preview',
        { code: requestedCode, ...target }, { expectedUserId: userId });
      if (testMode && coupon.amount_minor === 0) throw new Error('No-payment coupon checkout is unavailable in Test Mode.');
      if (scopeIsCurrent() && orderRef.current === orderId) setInput({ scope, orderId, code: coupon.code, quote: coupon });
    } catch (failure) {
      if (scopeIsCurrent() && orderRef.current === orderId) setInput({ scope, orderId, code: requestedCode, error: errorMessage(failure) });
    } finally { operation.current = false; if (active.current) setBusy(false); }
  }

  useEffect(() => {
    // A saved code is just input. Always ask the server for a new quote
    // when sign-in changes the scope or the journey is reopened.
    if (savedCode && !chosen && !reserved && !busy && !paused) void apply();
  }, [scope, orderId, savedCode, chosen, reserved, busy, paused, enabled]);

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
    code, quote, busy, status, reserved, error: statusMessage || chosen?.error,
    ready: !code.trim() || Boolean(quote), edit, apply, start, read,
  };
}

export function CouponControls({ checkout, enabled, orderId, disabled, compact = false, previewNotice }: {
  checkout: ReturnType<typeof useCouponCheckout>; enabled: boolean; orderId?: string; disabled?: boolean;
  compact?: boolean; previewNotice?: string;
}) {
  const errorId = useId();
  const { code, quote, busy, status, reserved, edit, apply, read } = checkout;
  const error = checkout.error || (!enabled && code && !reserved ? 'Coupon checkout is unavailable for this order. Remove the code to continue.' : '');
  if (!enabled && !status && !error && !code) return null;
  const expiresAt = status?.expires_at && !Number.isNaN(Date.parse(status.expires_at)) ? new Date(status.expires_at) : null;
  const remove = code && <button className={`${styles.secondary}${compact ? ' coupon-remove' : ''}`} type="button" disabled={disabled || busy} onClick={() => edit('')}>Remove coupon</button>;
  return <div className={`${styles.form}${compact ? ' payment-coupon' : ''}`} role="group" aria-label="Coupon checkout">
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
      {(enabled || code) && <>
        <div className={compact ? 'coupon-entry' : undefined}>
          <label>{compact ? 'Coupon code (optional)' : 'Coupon code'}<input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false}
            placeholder={compact ? 'Enter code' : undefined} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
            value={code} onChange={event => edit(event.target.value)} maxLength={40} disabled={disabled} readOnly={busy}
            onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); if (!quote) void apply(); } }} /></label>
          <div className={`${styles.actions}${compact ? ' coupon-entry-actions' : ''}`}>
            {compact && previewNotice ? <button type="button" className={styles.secondary} disabled={disabled || busy} aria-label="Remove coupon" onClick={() => edit('')}>Remove</button>
              : <button className={styles.secondary} type="button" disabled={!enabled || disabled || busy || !code.trim() || Boolean(quote)} onClick={() => void apply()}>{compact ? 'Apply' : 'Apply coupon'}</button>}
            {!compact && remove}
          </div>
        </div>
        {quote && (compact ? <div className="coupon-feedback" role="status">
          <p className="coupon-savings"><span aria-hidden="true">✓</span> {formatMoney(quote.discount_minor, quote.currency)} off with this code</p>
          {previewNotice && <p className="coupon-sign-in" id="coupon-sign-in">{previewNotice}</p>}
        </div> : <p className={styles.muted} role="status">Coupon {quote.code} applied.</p>)}
        {compact && !previewNotice && remove}
      </>}
    </>}
    {busy && <p role="status" className={styles.muted}>Checking coupon checkout…</p>}
    {error && <p id={errorId} role="alert" className={styles.error}>{error}</p>}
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
