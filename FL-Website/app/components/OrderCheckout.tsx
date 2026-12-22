import { isPersonalizationTemplate } from '../lib/personalization';
import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { payForOrder, refreshPayment, type CheckoutSurfaceHandoff, type PaymentMode, type PaymentResult } from '../lib/payments.client';
import { useCatalog } from '../lib/useCatalog';
import { LocalGiftCheckout, localGiftCheckoutEnabled } from './LocalGiftCheckout';
import { canSwitchToCoupon, CouponControls, CouponPrice, couponCheckoutBlocksPayment, couponSubmitLabel, useCouponCheckout } from './CouponCheckout';
import styles from '../styles/backend.module.css';

export const isCheckoutTemplate = isPersonalizationTemplate;
export function OrderCheckout({ order, locked, payment: savedPayment, delivery, onChanged, handOffSurface }: {
  order: OrderSummary; locked: boolean; payment?: PaymentSummary | null;
  delivery?: { email?: string; whatsapp?: string }; onChanged?: () => void; handOffSurface?: CheckoutSurfaceHandoff;
}) {
  const { user } = useAuth();
  const { catalog } = useCatalog({ checkout: true });
  const [payment, setPayment] = useState<PaymentSummary | null>(savedPayment || null);
  const [busy, setBusy] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  useEffect(() => {
    setPayment(previous => previous?.order_id === order.id && previous.status === 'captured' ? previous : savedPayment || null);
  }, [order.id, savedPayment]);
  const purchaser = Boolean(user && ['purchaser', 'purchaser_owner'].includes(order.role || ''));
  const closed = [order.status, order.fulfilment_status || ''].some(status => /^(cancelled|cancellation_pending|failed)$/i.test(status));
  const captured = Boolean(payment && ['test', 'live'].includes(payment.provider_mode || '') && payment.status === 'captured');
  const couponConfirmed = Boolean(order.coupon_confirmed_at);
  const eligible = purchaser && locked && order.source === 'standard' && ['test', 'live'].includes(order.payment_mode || '') && order.kind === 'paid' && order.template_version === 2 && isCheckoutTemplate(order.template_key) && !closed && !order.content_deleted_at && (couponConfirmed || !order.released_at && (captured || !order.paid_at && (order.amount_minor || 0) > 0)) && order.currency === 'INR';
  // A fresh live-tagged draft can start in either configured mode. Once an
  // attempt is bound, its mode and a Test Mode order must never switch to live.
  const activeMode = catalog?.capabilities.payments_mode;
  const mode: PaymentMode = payment?.provider_mode === 'test' || payment?.provider_mode === 'live' ? payment.provider_mode : order.payment_mode === 'test' || activeMode === 'test' ? 'test' : 'live';
  const historicalTest = activeMode === 'live' && (order.payment_mode === 'test' || payment?.provider_mode === 'test');
  const enabled = catalog?.capabilities.payments_enabled === true && ['test', 'live'].includes(activeMode || '')
    && !historicalTest && (!payment || payment.provider_mode === activeMode);
  const testMode = mode === 'test';
  const couponEnabled = eligible && enabled && !needsRefresh && canSwitchToCoupon(payment, activeMode) && !couponConfirmed && catalog?.capabilities.coupons_enabled === true
    && catalog.products.some(product => product.id === order.product_id && product.published && product.kind === 'paid' && product.template_version === 2);
  const coupon = useCouponCheckout({ userId: eligible ? user?.id : undefined, productId: order.product_id, order,
    enabled: couponEnabled, testMode, paused: Boolean(busy || captured || couponConfirmed), onConfirmed: onChanged });
  const setupPending = payment && ['creating', 'unknown'].includes(payment.setup_state || '');
  const confirmationPending = payment?.status === 'authorized';
  const contacts = order.delivery || delivery;
  function apply(result: PaymentResult) {
    setPayment(previous => previous?.order_id === order.id && previous.status === 'captured' ? previous : result.payment);
    setNeedsRefresh(Boolean(result.pending));
    setNotice(result.pending ? 'Your earlier payment is processing. Refresh its status before continuing.' : result.payment?.status === 'captured' ? '' : result.payment?.status === 'failed' ? `The last attempt did not complete. You can try ${testMode ? 'test ' : ''}checkout again.` : result.payment?.status === 'created' && result.payment.setup_state === 'ready' ? `Payment status checked. You can continue ${testMode ? 'test ' : ''}checkout.` : '');
    onChanged?.();
  }
  async function act(action: 'pay' | 'refresh') {
    if (busy || coupon.busy || !eligible || !enabled || captured || couponConfirmed || coupon.reserved || !coupon.ready) return;
    setBusy('checking'); setNotice(''); setError('');
    try {
      if (action === 'pay' && coupon.quote) {
        if (!couponEnabled) throw new Error('Coupon checkout is temporarily unavailable. You can remove your coupon to continue at full price.');
        await coupon.start(order.id, coupon.quote);
        return;
      }
      if (action === 'pay' && couponEnabled) {
        const checked = await coupon.read(order.id);
        if (!checked || couponCheckoutBlocksPayment(checked)) return;
      }
      const current = await refreshPayment(order.id, mode);
      apply(current);
      if (action === 'refresh' || current.pending || current.payment?.status === 'captured' || current.payment?.status === 'authorized' || ['creating', 'unknown'].includes(current.payment?.setup_state || '')) return;
      const result = await payForOrder(order.id, mode, order.product_title, contacts?.email || user?.email, stage => setBusy(stage), handOffSurface);
      apply(result);
    } catch (failure) {
      setNeedsRefresh(true);
      setError(failure instanceof Error ? failure.message : 'Payment status could not be confirmed. Refresh before trying again.');
    } finally { setBusy(''); }
  }
  if (!eligible) return null;
  if (localGiftCheckoutEnabled && order.payment_mode === 'live' && !payment && !savedPayment && !coupon.status && !couponEnabled) {
    return <LocalGiftCheckout key={order.id} order={order} delivery={delivery} onChanged={onChanged} />;
  }
  return <section className={styles.form} aria-label="Review and payment">
    {/* A saved test receipt already has a summary in the dashboard. */}
    {!(captured && testMode && savedPayment?.status === 'captured' && !couponConfirmed) && <>
      <h4>Review and payment</h4>
      <p><strong>{order.product_title}</strong> · {order.reference}</p>
      {coupon.quote ? <CouponPrice coupon={coupon.quote} /> : <p>Amount: <strong>{formatMoney(order.amount_minor, order.currency)}</strong></p>}
      <p className={styles.muted}>{order.hosting_value && order.hosting_unit ? `${order.hosting_value} ${order.hosting_unit} of hosting` : 'Hosting'} starts when your gift is released.</p>
      {contacts?.email && <p className={styles.muted}>Delivery email: {contacts.email}</p>}
      {contacts?.whatsapp && <p className={styles.muted}>Delivery WhatsApp: {contacts.whatsapp}</p>}
      <p className={styles.muted}>Your reviewed personalization is locked for this order.</p>
      {!couponConfirmed && coupon.quote?.amount_minor !== 0 && (testMode ? <p className={styles.notice}><strong>Test mode</strong> · No real money is charged. A test payment does not release your gift or start hosting.</p> : <p className={styles.notice}><strong>Live payment</strong> · {captured ? 'Paid through Razorpay.' : 'You will be charged the amount shown through Razorpay. Gift preparation begins after payment is confirmed.'}</p>)}
    </>}
    {couponConfirmed ? <p className={styles.success} role="status"><strong>Gift confirmed for ₹0.</strong> Your coupon covered the full price. Hosting starts when your gift is released.</p> : captured ? testMode ? <p className={styles.success} role="status"><strong>Test payment confirmed.</strong> No real money was charged. Your gift has not been released and hosting has not started.</p> : <p className={styles.success} role="status"><strong>Payment confirmed.</strong> Your gift is being prepared. Hosting starts when your gift is released. Gift release and email delivery have separate statuses in your account.</p> : <>
      <CouponControls checkout={coupon} enabled={couponEnabled} orderId={order.id} disabled={Boolean(busy)} />
      {setupPending && <p className={styles.notice} role="status">Checking payment setup. Refresh its status before continuing checkout.</p>}
      {confirmationPending && <p className={styles.notice} role="status">Payment awaiting confirmation. Refresh its status; another payment attempt is not needed while confirmation is pending.</p>}
      {!coupon.reserved && (!enabled ? <p className={styles.notice}>{historicalTest ? 'This Test Mode order cannot accept a live payment. Start a new gift order for live checkout.' : `${testMode ? 'Test checkout' : 'Checkout'} is currently unavailable. Your locked content is saved to this order.`}</p> : <div className={styles.actions}>
        <button className={styles.button} type="button" disabled={Boolean(busy || coupon.busy || !coupon.ready || needsRefresh || setupPending || confirmationPending)} onClick={() => void act('pay')}>{coupon.quote ? couponSubmitLabel(coupon.quote) : testMode ? 'Pay in test mode' : 'Pay securely'}</button>
        {!coupon.quote && <button className={styles.secondary} type="button" disabled={Boolean(busy || coupon.busy || !coupon.ready)} onClick={() => void act('refresh')}>Refresh payment status</button>}
      </div>)}
    </>}
    {busy && <p className={styles.muted}><LoadingIndicator>{busy === 'opening' ? 'Opening checkout…' : busy === 'confirming' ? 'Confirming payment…' : 'Checking payment status…'}</LoadingIndicator></p>}
    {error && <p className={styles.notice} role="status">{error}</p>}
    {notice && <p className={styles.muted} role="status">{notice}</p>}
  </section>;
}
