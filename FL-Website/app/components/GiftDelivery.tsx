import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useCatalog } from '../lib/useCatalog';
import { backendRequest, type OrderSummary } from '../lib/backend';
import { orderDeliveryState, type OrderDeliveryState } from '../lib/order-delivery-state';
import styles from '../styles/backend.module.css';
import panelStyles from './GiftDelivery.module.css';
import { OrderSettingRow, OrderSettingsDialog } from './OrderSettingsDialog';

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
  if (!channels.length) return <p className={styles.muted}>{order.payment_mode === 'test' ? 'Test purchase: gift delivery has not started.' : order.released_at ? orderDeliveryState(order).helper : 'Delivery starts after your gift is released.'}</p>;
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

export function GiftDelivery({ order, onChanged, state = orderDeliveryState(order) }: { order: OrderSummary; onChanged: () => void; state?: OrderDeliveryState }) {
  const { catalog } = useCatalog();
  const whatsappAvailable = catalog?.capabilities.delivery_channels?.whatsapp !== false;
  const [email, setEmail] = useState(order.delivery?.email || '');
  const [whatsapp, setWhatsapp] = useState(order.delivery?.whatsapp || '');
  const [pending, setPending] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [resendSnapshot, setResendSnapshot] = useState(() => order.delivery_resend ? { allowance: order.delivery_resend, receivedAt: Date.now() } : null);
  const [now, setNow] = useState(Date.now);
  const refreshedBoundaries = useRef(new Set<string>());
  const inFlight = useRef(false), keys = useRef<Record<string, string>>({});
  useEffect(() => {
    if (order.delivery_resend) {
      setResendSnapshot({ allowance: order.delivery_resend, receivedAt: Date.now() });
      setNow(Date.now());
    }
  }, [order.delivery_resend]);
  useEffect(() => {
    if (!open || !resendSnapshot) return;
    const { allowance, receivedAt } = resendSnapshot;
    const deadlines = [allowance.reset_at, allowance.cooldown_until].filter((value): value is string => value !== null && Date.parse(value) > Date.parse(allowance.server_now));
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const serverNow = Date.parse(allowance.server_now) + current - receivedAt;
      for (const deadline of deadlines) {
        if (Date.parse(deadline) <= serverNow && !refreshedBoundaries.current.has(deadline)) {
          refreshedBoundaries.current.add(deadline); onChanged();
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [open, resendSnapshot, onChanged]);
  const allowance = resendSnapshot?.allowance;
  const serverNow = resendSnapshot ? Date.parse(resendSnapshot.allowance.server_now) + now - resendSnapshot.receivedAt : now;
  const cooldownSeconds = allowance?.cooldown_until ? Math.max(0, Math.ceil((Date.parse(allowance.cooldown_until) - serverNow) / 1000)) : 0;
  const resendBlocked = Boolean(allowance && (allowance.remaining === 0 || Date.parse(allowance.available_at) > serverNow));
  const availableTime = allowance ? new Date(allowance.available_at).toLocaleString('en-IN', { timeZone: allowance.timezone, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '';
  const channels = order.delivery_status || [];
  const uncertain = channels.some(item => ['sending', 'uncertain'].includes(item.status));
  const enabled = order.can_manage !== false && order.payment_mode !== 'test' && Boolean(order.released_at && order.hosting_active && !order.content_deleted_at);
  const savedContacts = (['email', 'whatsapp'] as const).filter(channel => order.delivery?.[channel] && !channels.some(item => item.channel === channel));
  async function command(action: 'delivery.update', payload: Record<string, unknown>, success: string) {
    if (inFlight.current || !enabled || uncertain || resendBlocked) return;
    inFlight.current = true; setPending(String(payload.channel || 'contacts')); setError(''); setNotice('');
    const identity = JSON.stringify({ action, ...payload });
    keys.current[identity] ??= crypto.randomUUID();
    try {
      const result = await backendRequest<{ queued: boolean; reason?: 'daily_limit' | 'cooldown'; order?: OrderSummary }>(action, { order_id: order.id, ...payload, request_key: keys.current[identity] });
      if (result.order?.delivery_resend) {
        setResendSnapshot({ allowance: result.order.delivery_resend, receivedAt: Date.now() }); setNow(Date.now());
      }
      if (!result.queued) {
        if (!result.order?.delivery_resend) setError(result.reason === 'daily_limit' ? 'You have used all resend requests for today. Try again tomorrow.' : 'Please wait until sending becomes available again.');
        onChanged(); return;
      }
      setNotice(success); delete keys.current[identity]; onChanged();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Delivery could not be updated.'); }
    finally { inFlight.current = false; setPending(''); }
  }
  function update(event: FormEvent) {
    event.preventDefault();
    void command('delivery.update', { delivery: { ...(email.trim() ? { email: email.trim() } : {}), ...(whatsappAvailable && whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}) } }, 'Delivery queued for the listed contacts.');
  }
  return <section aria-label="Gift delivery">
    <OrderSettingRow icon="delivery" title="Delivery status" description={state.label} action="View status" headingLevel={3} onClick={() => setOpen(true)} />
    <OrderSettingsDialog title="Delivery status" wide open={open} onClose={() => setOpen(false)} busy={Boolean(pending)}>
    <div className={panelStyles.panel}>
    <div className={panelStyles.state}>
      <span className={`${panelStyles.statusIcon} ${panelStyles[state.tone]}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {state.stage === 'delivered' ? <path d="m5 12 4 4L19 6" /> : state.stage === 'delayed' ? <><path d="M12 6v7" /><path d="M12 17h.01" /></> : state.stage === 'closed' ? <path d="m6 6 12 12M18 6 6 18" /> : <><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></>}
        </svg>
      </span>
      <div className={panelStyles.stateText}>
        <p className={panelStyles.label}>{state.label}</p>
        <p className={panelStyles.helper}>{state.helper}</p>
      </div>
    </div>
    {(channels.length > 0 || savedContacts.length > 0) && <ul className={panelStyles.channels} aria-label="Delivery channels">
      {channels.map(item => {
        const manual = item.channel === 'whatsapp' && (item.delivery_mode === 'manual_whatsapp' || ['manually_sent', 'awaiting_manual_delivery'].includes(item.status));
        const timestamp = manual ? item.manual_sent_at : item.delivered_at || item.failed_at || item.accepted_at;
        const timestampLabel = manual ? 'Marked sent' : item.delivered_at ? 'Delivered' : item.failed_at ? 'Failed' : 'Sent';
        return <li className={panelStyles.channel} key={item.channel}>
          <div className={panelStyles.destination}>
            <strong>{channelName(item.channel)}</strong>
            <span>{item.destination_masked || order.delivery?.[item.channel] || 'Destination unavailable'}</span>
          </div>
          <div className={panelStyles.channelOutcome}>
            <span>{deliveryLabels[item.status] || 'Status unavailable'}</span>
            {timestamp && <time dateTime={timestamp}>{timestampLabel} {new Date(timestamp).toLocaleString()}</time>}
          </div>
        </li>;
      })}
      {savedContacts.map(channel => <li className={panelStyles.channel} key={channel}>
        <div className={panelStyles.destination}><strong>{channelName(channel)}</strong><span>{order.delivery?.[channel]}</span></div>
        <span className={panelStyles.channelOutcome}>Contact saved</span>
      </li>)}
    </ul>}
    {!channels.length && order.delivered_at && order.payment_mode !== 'test' && <p className={panelStyles.receipt}>Gift delivery recorded <time dateTime={order.delivered_at}>{new Date(order.delivered_at).toLocaleString()}</time>.</p>}
    {state.stage === 'delayed' && <Link className={panelStyles.support} to="/help">Contact support <span aria-hidden="true">↗</span></Link>}
    {uncertain && <p className={panelStyles.note}>Support must check the previous provider submission before another message can be sent.</p>}
    {enabled && <>
      <section className={panelStyles.contacts} aria-label="Resend delivery"><h3>Resend delivery</h3><form className={`${styles.form} ${panelStyles.contactForm}`} onSubmit={update}>
        <p className={styles.muted}>Send again to the same contact, or update the details below.</p>
        {allowance && <div className={panelStyles.allowance}>
          <p>{allowance.remaining} of {allowance.limit} resend requests remaining today.</p>
          {allowance.remaining === 0 ? <p>Daily limit reached. Try again tomorrow. Available again <time dateTime={allowance.available_at}>{availableTime}</time> ({allowance.timezone}).</p> : cooldownSeconds > 0 ? <p>Wait {Math.floor(cooldownSeconds / 60)}:{String(cooldownSeconds % 60).padStart(2, '0')} before another resend. Available again <time dateTime={allowance.available_at}>{availableTime}</time> ({allowance.timezone}).</p> : <p>Up to {allowance.limit} requests per order each day, at least 10 minutes apart. Resets at midnight ({allowance.timezone}).</p>}
        </div>}
        <label>Delivery email<input type="email" value={email} maxLength={254} onChange={event => setEmail(event.target.value)} disabled={Boolean(pending) || uncertain} /></label>
        {whatsappAvailable && <label>Delivery WhatsApp number<input type="tel" value={whatsapp} maxLength={32} placeholder="+919876543210" onChange={event => setWhatsapp(event.target.value)} disabled={Boolean(pending) || uncertain} /></label>}
        {whatsappAvailable && <p className={styles.muted}>Our team sends WhatsApp gifts manually after preparation. Your account shows when the message is marked as sent.</p>}
        <button className={styles.secondary} disabled={Boolean(pending) || uncertain || resendBlocked || (!email.trim() && (!whatsappAvailable || !whatsapp.trim()))}>{pending === 'contacts' ? <LoadingIndicator>Queuing…</LoadingIndicator> : 'Resend delivery'}</button>
      </form></section>
    </>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}{error && <p role="alert" className={styles.error}>{error}</p>}
    </div></OrderSettingsDialog>
  </section>;
}
