import { LoadingIndicator } from './LoadingSkeleton';
import { useState } from 'react';
import { formatMoney, type OrderSummary } from '../lib/backend';
import styles from '../styles/backend.module.css';

const localOrigin = 'http://127.0.0.1:55400';
export const localGiftCheckoutEnabled = import.meta.env.DEV
  && import.meta.env.VITE_FL_LOCAL_GIFTS === '1'
  && import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '') === localOrigin;

export function LocalGiftCheckout({ order, delivery, onChanged }: {
  order: OrderSummary; delivery?: { email?: string; whatsapp?: string }; onChanged?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const contacts = order.delivery || delivery;

  async function confirm() {
    if (!localGiftCheckoutEnabled || busy || confirmed) return;
    setBusy(true); setError('');
    try {
      const { supabase } = await import('../lib/supabase.client');
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session?.access_token) throw new Error('Sign in to the local website before confirming this order.');
      const response = await fetch(`${localOrigin}/__local/capture`, {
        method: 'POST',
        headers: { authorization: `Bearer ${data.session.access_token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ order_id: order.id }),
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30_000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.error) throw new Error(result?.error?.message || 'Local payment could not be confirmed. Check your account before trying again.');
      if (result?.data?.simulated !== true || result.data.payment?.status !== 'captured' || result.data.payment?.order_id !== order.id || result.data.order?.id !== order.id) {
        throw new Error('The local confirmation was incomplete. Check your account before trying again.');
      }
      setConfirmed(true);
      onChanged?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Local payment could not be confirmed. Check your account before trying again.');
    } finally { setBusy(false); }
  }

  if (!localGiftCheckoutEnabled) return null;
  return <section className={styles.form} aria-label="Local development checkout">
    <h4>Local development</h4>
    <p><strong>{order.product_title}</strong> · {order.reference}</p>
    <p>Simulated amount: <strong>{formatMoney(order.amount_minor, order.currency)}</strong></p>
    {contacts?.email && <p className={styles.muted}>Delivery email: {contacts.email}</p>}
    {contacts?.whatsapp && <p className={styles.muted}>Delivery WhatsApp: {contacts.whatsapp}</p>}
    <p className={styles.notice}>This confirms a synthetic payment in the isolated local database. No real money is charged and no external messages are sent. Your locked gift will be prepared locally; email appears in the local inbox and WhatsApp is simulated.</p>
    {confirmed ? <p className={styles.success} role="status"><strong>Simulated local payment confirmed.</strong> Open your account to follow gift preparation and readiness, then read the gift message in the local inbox.</p> : <button className={styles.button} type="button" disabled={busy} onClick={() => void confirm()}>{busy ? <LoadingIndicator>Confirming simulated payment…</LoadingIndicator> : 'Confirm simulated local payment'}</button>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    <div className={styles.actions}>
      <a className={styles.secondary} href="/account">View gift status in my account</a>
      <a className={styles.secondary} href={localOrigin} target="_blank" rel="noreferrer">Open local workbench</a>
      <a className={styles.secondary} href="http://127.0.0.1:55324" target="_blank" rel="noreferrer">Open local inbox</a>
    </div>
  </section>;
}
