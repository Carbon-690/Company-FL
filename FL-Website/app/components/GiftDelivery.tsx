import { useRef, useState, type FormEvent } from 'react';
import { useCatalog } from '../lib/useCatalog';
import { backendRequest, type OrderSummary } from '../lib/backend';
import styles from '../styles/backend.module.css';

const channelName = (channel: string) => channel === 'whatsapp' ? 'WhatsApp' : 'Email';
const deliveryLabels: Record<string, string> = {
  queued: 'Queued', pending: 'Queued', prepared: 'Preparing message', running: 'Preparing message',
  sending: 'Sending', accepted: 'Sent; awaiting delivery confirmation', delivered: 'Delivered',
  failed: 'Needs attention', uncertain: 'Provider outcome needs review', cancelled: 'Cancelled',
  awaiting_consent: 'Recipient opt-in needed', blocked_opt_in: 'Recipient opt-in needed', awaiting_configuration: 'Delivery setup needed',
  blocked: 'Needs attention',
  awaiting_manual_delivery: 'Awaiting manual WhatsApp delivery', manually_sent: 'Sent manually',
};

export function giftDeliveryProgress(order: OrderSummary): string | null {
  const channels = order.delivery_status || [];
  return order.released_at && order.hosting_active && channels.length && channels.some(item => !['delivered', 'manually_sent'].includes(item.status))
    ? 'Gift ready; delivery pending' : null;
}

export function GiftDeliveryStatus({ order }: { order: OrderSummary }) {
  const channels = order.delivery_status || [];
  if (!channels.length) return <p className={styles.muted}>{order.payment_mode === 'test' ? 'Test purchase: gift delivery has not started.' : order.released_at ? 'Delivery is being queued.' : 'Delivery starts after your gift is released.'}</p>;
  return <>
    <ul>{channels.map(item => <li key={item.channel}>
      <strong>{channelName(item.channel)}: </strong>{deliveryLabels[item.status] || 'Status unavailable'}
      {item.destination_masked && <span> · {item.destination_masked}</span>}
      {item.delivered_at && <span> · {new Date(item.delivered_at).toLocaleString()}</span>}
      {item.manual_sent_at && <span> · {new Date(item.manual_sent_at).toLocaleString()}</span>}
    </li>)}</ul>
    {channels.every(item => item.status === 'delivered') && <p className={styles.success}>All selected channels delivered.</p>}
    {channels.some(item => item.status === 'manually_sent') && channels.every(item => ['delivered', 'manually_sent'].includes(item.status)) && <p className={styles.success}>All selected channels sent. WhatsApp was marked as sent manually.</p>}
    <p className={styles.muted}>Message delivery and opening the gift are separate events.</p>
  </>;
}

export function GiftDelivery({ order, onChanged }: { order: OrderSummary; onChanged: () => void }) {
  const { catalog } = useCatalog();
  const whatsappAvailable = catalog?.capabilities.delivery_channels?.whatsapp !== false;
  const [email, setEmail] = useState(order.delivery?.email || '');
  const [whatsapp, setWhatsapp] = useState(order.delivery?.whatsapp || '');
  const [pending, setPending] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const inFlight = useRef(false), keys = useRef<Record<string, string>>({});
  const channels = order.delivery_status || [];
  const uncertain = channels.some(item => ['sending', 'uncertain'].includes(item.status));
  const enabled = order.can_manage !== false && order.payment_mode !== 'test' && Boolean(order.released_at && order.hosting_active && !order.content_deleted_at);
  async function command(action: 'delivery.update' | 'delivery.resend', payload: Record<string, unknown>, success: string) {
    if (inFlight.current || !enabled || uncertain) return;
    inFlight.current = true; setPending(String(payload.channel || 'contacts')); setError(''); setNotice('');
    const identity = JSON.stringify({ action, ...payload });
    keys.current[identity] ??= crypto.randomUUID();
    try {
      await backendRequest(action, { order_id: order.id, ...payload, request_key: keys.current[identity] });
      setNotice(success); delete keys.current[identity]; onChanged();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Delivery could not be updated.'); }
    finally { inFlight.current = false; setPending(''); }
  }
  function update(event: FormEvent) {
    event.preventDefault();
    void command('delivery.update', { delivery: { ...(email.trim() ? { email: email.trim() } : {}), ...(whatsappAvailable && whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}) } }, 'Delivery contacts updated. New messages are queued for the selected contacts.');
  }
  return <section className={styles.form} aria-label="Gift delivery">
    <h3>Gift delivery</h3>
    <GiftDeliveryStatus order={order} />
    {uncertain && <p className={styles.muted}>Support must check the previous provider submission before another message can be sent.</p>}
    {enabled && <>
      <div className={styles.actions}>{channels.map(item => <button key={item.channel} type="button" className={styles.secondary} disabled={Boolean(pending) || uncertain || ['queued', 'pending', 'prepared', 'running', 'awaiting_consent', 'blocked_opt_in', 'awaiting_configuration', 'awaiting_manual_delivery'].includes(item.status)} onClick={() => void command('delivery.resend', { channel: item.channel }, `${channelName(item.channel)} delivery queued. The gift link stays the same.`)}>{pending === item.channel ? 'Queuing…' : `Resend ${item.channel === 'email' ? 'email' : 'WhatsApp'}`}</button>)}</div>
      <details><summary>Change delivery contacts</summary><form className={styles.form} onSubmit={update}>
        <p className={styles.muted}>Enter your own contact or the recipient’s. Saving queues new delivery work for each listed contact. Previously sent messages remain with their recipients.</p>
        <label>Delivery email<input type="email" value={email} maxLength={254} onChange={event => setEmail(event.target.value)} disabled={Boolean(pending) || uncertain} /></label>
        {whatsappAvailable && <label>Delivery WhatsApp number<input type="tel" value={whatsapp} maxLength={32} placeholder="+919876543210" onChange={event => setWhatsapp(event.target.value)} disabled={Boolean(pending) || uncertain} /></label>}
        {whatsappAvailable && <p className={styles.muted}>Our team sends WhatsApp gifts manually after preparation. Your account shows when the message is marked as sent.</p>}
        <button className={styles.secondary} disabled={Boolean(pending) || uncertain || (!email.trim() && (!whatsappAvailable || !whatsapp.trim()))}>{pending === 'contacts' ? 'Updating…' : 'Update contacts and send'}</button>
      </form></details>
    </>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}{error && <p role="alert" className={styles.error}>{error}</p>}
  </section>;
}
