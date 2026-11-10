import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { payForOrder, refreshPayment, type CheckoutSurfaceHandoff, type PaymentResult } from '../lib/payments.client';
import { useCatalog } from '../lib/useCatalog';
import styles from '../styles/backend.module.css';

const supported = ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition'];
export function OrderCheckout({ order, locked, payment: savedPayment, delivery, onChanged, handOffSurface }: {
  order: OrderSummary; locked: boolean; payment?: PaymentSummary | null;
  delivery?: { email?: string; whatsapp?: string }; onChanged?: () => void; handOffSurface?: CheckoutSurfaceHandoff;
}) {
  const { user } = useAuth();
  const { catalog } = useCatalog();
  const [payment, setPayment] = useState<PaymentSummary | null>(savedPayment || null);
  const [busy, setBusy] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  useEffect(() => { if (savedPayment) setPayment(previous => previous?.provider_mode === 'test' && previous.status === 'captured' ? previous : savedPayment); }, [savedPayment]);
  const purchaser = Boolean(user && ['purchaser', 'purchaser_owner'].includes(order.role || ''));
  const closed = [order.status, order.fulfilment_status || ''].some(status => /^(cancelled|cancellation_pending|failed)$/i.test(status));
  const eligible = purchaser && locked && order.source === 'standard' && ['test', 'live'].includes(order.payment_mode || '') && order.kind === 'paid' && order.template_version === 2 && supported.includes(order.template_key || '') && !closed && !order.released_at && !order.content_deleted_at && !order.paid_at && (order.amount_minor || 0) > 0 && order.currency === 'INR';
  // Unattempted drafts keep the default live tag until the server atomically
  // starts a test attempt. An existing live or untagged payment cannot switch.
  const otherModePayment = payment && payment.provider_mode !== 'test';
  const enabled = catalog?.capabilities.payments_enabled === true && catalog.capabilities.payments_mode === 'test' && !otherModePayment;
  const captured = payment?.provider_mode === 'test' && payment.status === 'captured';
  const setupPending = payment && ['creating', 'unknown'].includes(payment.setup_state || '');
  const confirmationPending = payment?.status === 'authorized';
  const contacts = order.delivery || delivery;
  function apply(result: PaymentResult) {
    setPayment(previous => previous?.provider_mode === 'test' && previous.status === 'captured' ? previous : result.payment);
    setNeedsRefresh(false);
    setNotice(result.payment?.status === 'captured' ? '' : result.payment?.status === 'failed' ? 'The last attempt did not complete. You can try test checkout again.' : result.payment?.status === 'created' && result.payment.setup_state === 'ready' ? 'Payment status checked. You can continue test checkout.' : '');
    onChanged?.();
  }
  async function act(action: 'pay' | 'refresh') {
    if (busy || !eligible || !enabled || captured) return;
    setBusy('checking'); setNotice(''); setError('');
    try {
      const current = await refreshPayment(order.id);
      apply(current);
      if (action === 'refresh' || current.payment?.status === 'captured' || current.payment?.status === 'authorized' || ['creating', 'unknown'].includes(current.payment?.setup_state || '')) return;
      const result = await payForOrder(order.id, order.product_title, contacts?.email || user?.email, stage => setBusy(stage), handOffSurface);
      apply(result);
    } catch (failure) {
      setNeedsRefresh(true);
      setError(failure instanceof Error ? failure.message : 'Payment status could not be confirmed. Refresh before trying again.');
    } finally { setBusy(''); }
  }
  if (!eligible) return null;
  return <section className={styles.form} aria-label="Review and payment">
    <h4>Review and payment</h4>
    <p><strong>{order.product_title}</strong> · {order.reference}</p>
    <p>Amount: <strong>{formatMoney(order.amount_minor, order.currency)}</strong></p>
    <p className={styles.muted}>{order.hosting_value && order.hosting_unit ? `${order.hosting_value} ${order.hosting_unit}` : 'Your gift’s hosting period'} of hosting starts when your gift is released.</p>
    {contacts?.email && <p className={styles.muted}>Delivery email: {contacts.email}</p>}
    {contacts?.whatsapp && <p className={styles.muted}>Delivery WhatsApp: {contacts.whatsapp}</p>}
    <p className={styles.muted}>Your reviewed personalization is locked for this order.</p>
    <p className={styles.notice}><strong>Test mode</strong> · No real money is charged. A test payment does not release your gift or start hosting.</p>
    {captured ? <p className={styles.success} role="status"><strong>Test payment confirmed.</strong> No real money was charged. Your gift has not been released and hosting has not started.</p> : <>
      {setupPending && <p className={styles.notice} role="status">Checking payment setup. Refresh its status before continuing checkout.</p>}
      {confirmationPending && <p className={styles.notice} role="status">Payment awaiting confirmation. Refresh its status; another payment attempt is not needed while confirmation is pending.</p>}
      {!enabled ? <p className={styles.notice}>Test checkout is currently unavailable. Your locked content is saved to this order.</p> : <div className={styles.actions}>
        <button className={styles.button} type="button" disabled={Boolean(busy || needsRefresh || setupPending || confirmationPending)} onClick={() => void act('pay')}>Pay in test mode</button>
        <button className={styles.secondary} type="button" disabled={Boolean(busy)} onClick={() => void act('refresh')}>Refresh payment status</button>
      </div>}
    </>}
    {busy && <p className={styles.muted} role="status">{busy === 'opening' ? 'Opening checkout…' : busy === 'confirming' ? 'Confirming payment…' : 'Checking payment status…'}</p>}
    {error && <p className={styles.notice} role="status">{error}</p>}
    {notice && <p className={styles.muted} role="status">{notice}</p>}
  </section>;
}
