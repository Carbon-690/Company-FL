import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, statusLabel, type AccountRecords, type CustomTicket, type GiftAccessLink, type GiftPreparation, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { PersonalizationEditor } from './PersonalizationEditor';
import { OrderCheckout } from './OrderCheckout';
import { AccountReviews } from './AccountReviews';
import { OrderTransfer, RedeemTransfer } from './OrderTransfer';
import styles from '../styles/backend.module.css';

function TicketNotifications({ ticket, onChanged }: { ticket: CustomTicket; onChanged: () => void }) {
  const { user, profile } = useAuth();
  const initial = ticket.notification_channels == null ? '' : ticket.notification_channels.length === 2 ? 'both' : ticket.notification_channels[0] || 'none';
  const [choice, setChoice] = useState(initial);
  const [email, setEmail] = useState(ticket.notification_delivery?.email || user?.email || '');
  const [whatsapp, setWhatsapp] = useState(ticket.notification_delivery?.whatsapp || profile?.whatsapp_number || '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || !choice) return;
    setBusy(true); setNotice('');
    try {
      const channels = choice === 'none' ? [] : choice === 'both' ? ['email', 'whatsapp'] : [choice];
      await backendRequest('custom.notifications.update', { ticket_id: ticket.id, channels, delivery: { ...(channels.includes('email') ? { email } : {}), ...(channels.includes('whatsapp') ? { whatsapp } : {}) } });
      setNotice('Release notification preference saved.'); onChanged();
    } catch (failure) { setNotice(failure instanceof Error ? failure.message : 'Your preference could not be saved.'); }
    finally { setBusy(false); }
  }
  if (ticket.released_at) return <p className={styles.muted}>Contact support to change release-notification contacts after release.</p>;
  return <details>
    <summary>Release notification preference</summary>
    <form className={styles.form} onSubmit={save}>
      <label>Notify me when released<select value={choice} onChange={event => setChoice(event.target.value)} required><option value="">Choose a preference</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="both">Email and WhatsApp</option><option value="none">No notification</option></select></label>
      {(choice === 'email' || choice === 'both') && <label>Your delivery email<input type="email" value={email} maxLength={254} required onChange={event => setEmail(event.target.value)} /></label>}
      {(choice === 'whatsapp' || choice === 'both') && <label>Your WhatsApp number<input type="tel" value={whatsapp} maxLength={32} required placeholder="+919876543210" onChange={event => setWhatsapp(event.target.value)} /></label>}
      <p className={styles.muted}>Use contacts you control. Your gift is released to your account independently of this optional notification.</p>
      <button className={styles.secondary} type="submit" disabled={!choice || busy}>{busy ? 'Saving…' : 'Save preference'}</button>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
    </form>
  </details>;
}

function CustomTicketCard({ ticket, onChanged }: { ticket: CustomTicket; onChanged: () => void }) {
  const [reason, setReason] = useState(''), [approval, setApproval] = useState('');
  const [canceling, setCanceling] = useState(false), [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function command(action: string, payload: Record<string, unknown>, success: string) {
    if (busy) return; setBusy(action); setError(''); setNotice('');
    try { await backendRequest(action, { ticket_id: ticket.id, ...payload }); setNotice(success); setCanceling(false); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your request could not be saved.'); }
    finally { setBusy(''); }
  }
  const cancelled = Boolean(ticket.cancellation_requested_at) || ticket.status.toLowerCase().includes('cancel');
  const quoted = ticket.amount_minor != null && Boolean(ticket.scope) && Boolean(ticket.revision_terms);
  return <article className={styles.record}>
    <span className={styles.reference}>{ticket.reference}</span>
    <div className={styles.row}><h3>Custom gift request</h3><span className={styles.badge}>{statusLabel(ticket.status)}</span></div>
    {ticket.brief && <p className={styles.muted}>Your request: {ticket.brief}</p>}
    {ticket.scope && <p>{ticket.scope}</p>}
    {ticket.revision_terms && <p className={styles.muted}>Revisions: {ticket.revision_terms}</p>}
    {ticket.amount_minor != null && <p>Quote{ticket.quote_version ? ` revision ${ticket.quote_version}` : ''}: {formatMoney(ticket.amount_minor, ticket.currency)}{ticket.hosting_months ? ` · ${ticket.hosting_months} calendar months from release` : ''}</p>}
    {quoted && !ticket.quote_accepted_at && !cancelled && <div className={styles.form}><p className={styles.muted}>Accepting records your agreement to the scope, quote and revision terms above. It does not take a payment.</p><button className={styles.secondary} type="button" disabled={Boolean(busy)} onClick={() => void command('custom.accept_quote', { quote_version: ticket.quote_version }, 'Your agreement to this quote is recorded.')}>Accept this quote and scope</button></div>}
    {ticket.quote_accepted_at && <p className={styles.muted}>Quote accepted {new Date(ticket.quote_accepted_at).toLocaleString()}.</p>}
    {ticket.design_started_at && !ticket.approval_recorded_at && !cancelled && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (confirmed) void command('custom.approve', { approval_note: approval.trim() }, 'Your design approval has been recorded.'); }}><label>Design approval note<textarea rows={2} maxLength={2000} required value={approval} onChange={event => setApproval(event.target.value)} disabled={Boolean(busy)} /></label><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required disabled={Boolean(busy)} /><span>I have reviewed the actual design and approve it for release.</span></label><button className={styles.secondary} disabled={Boolean(busy) || !confirmed}>Record my design approval</button></form>}
    {ticket.approval_recorded_at && <p className={styles.muted}>Design approval was recorded {new Date(ticket.approval_recorded_at).toLocaleString()}.</p>}
    {!ticket.released_at && !cancelled && <p className={styles.notice}>Payment collection and gift creation are not available yet. This request has not released a gift.</p>}
    {ticket.released_at && <p className={styles.muted}>Released {new Date(ticket.released_at).toLocaleString()}. Open the linked order for hosting and gift access.</p>}
    {cancelled ? <p className={styles.notice}>Cancellation requested or recorded. Any refund requires a verified payment and processing.</p> : !ticket.released_at && <>
      <TicketNotifications ticket={ticket} onChanged={onChanged} />
      <div className={styles.actions}>{ticket.design_started_at ? <Link className={styles.secondary} to="/help">Discuss cancellation with support</Link> : <button type="button" className={styles.secondary} onClick={() => setCanceling(value => !value)} disabled={Boolean(busy)}>Request cancellation</button>}</div>
      {canceling && <form className={styles.form} onSubmit={event => { event.preventDefault(); void command('custom.cancel', { reason: reason.trim() }, 'Your cancellation request is recorded.'); }}><label>Reason<textarea rows={3} maxLength={2000} required value={reason} onChange={event => setReason(event.target.value)} disabled={Boolean(busy)} /></label><button className={styles.secondary} disabled={Boolean(busy)}>Submit cancellation request</button></form>}
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
  </article>;
}
function GiftAccessControls({ order, locked, onChanged }: { order: OrderSummary; locked: boolean; onChanged: () => void }) {
  const [preparedLocally, setPrepared] = useState(false), [pending, setPending] = useState('');
  // Release requires a prepared artifact; keep preview available after a reload.
  const prepared = preparedLocally || Boolean(order.released_at);
  const [preview, setPreview] = useState<GiftAccessLink | null>(null), [shareUrl, setShareUrl] = useState('');
  const [pin, setPin] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const publicAccess = Boolean(order.released_at && order.hosting_active && order.artifact_available === true);
  const canManagePin = Boolean(order.released_at && (order.retention_until ? Date.parse(order.retention_until) > Date.now() : order.hosting_active));
  const canPreview = !order.released_at || Boolean(order.hosting_active);
  async function command(action: 'prepare' | 'preview' | 'link' | 'copy' | 'pin' | 'remove-pin') {
    if (pending) return;
    setPending(action); setError(''); setNotice('');
    try {
      if (action === 'prepare') {
        const result = await backendRequest<GiftPreparation>('gifts.prepare', { order_id: order.id });
        if (!result.prepared) throw new Error('Your gift is not ready to preview. Review your locked content and try again.');
        setPrepared(true);
        setNotice(result.released ? order.released_at ? 'Gift prepared. Your release and hosting dates are unchanged.' : 'Gift prepared and released. Hosting has started. Check your order status for sharing availability.' : 'Gift prepared privately. Hosting has not started.');
        onChanged();
      } else if (action === 'preview') {
        const result = await backendRequest<GiftAccessLink>('gifts.preview', { order_id: order.id });
        if (!result.preview || !result.url) throw new Error('A private preview is not available yet. Please try again.');
        setPreview(result);
      } else if (action === 'pin' || action === 'remove-pin') {
        await backendRequest('personalizations.pin', { order_id: order.id, pin: action === 'pin' ? pin : null });
        setPin(''); setPreview(null);
        setNotice(action === 'pin' ? 'Gift PIN saved. Existing viewing sessions have been closed. The gift link stays the same.' : 'Gift PIN removed. Existing viewing sessions have been closed. The gift link stays the same.');
      } else {
        const result = shareUrl ? { url: shareUrl } : await backendRequest<GiftAccessLink>('gifts.link', { order_id: order.id });
        if (!result.url) throw new Error('Your gift share link is not available yet.');
        setShareUrl(result.url);
        if (action === 'copy') { await navigator.clipboard.writeText(result.url); setNotice('Share link copied. Anyone with this link and your gift PIN, if set, can open the gift while hosting is active.'); }
        else setNotice('Your gift link is ready. Select Open gift to view it, or copy the share link.');
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This gift action could not be completed. Please try again.'); }
    finally { setPending(''); }
  }
  return <section className={styles.form} aria-label="Gift access">
    <h4>Your gift</h4>
    {!order.released_at && <p className={styles.muted}>Prepare your locked content, then review a private preview. For an eligible paid or free order, preparation can release the gift and start hosting. Sharing opens when your gift is ready.</p>}
    <div className={styles.actions}>
      {!publicAccess && <button className={styles.secondary} type="button" disabled={!locked || !canPreview || Boolean(pending)} onClick={() => void command('prepare')}>{pending === 'prepare' ? 'Preparing…' : 'Prepare gift'}</button>}
      <button className={styles.secondary} type="button" disabled={!prepared || !canPreview || Boolean(pending)} onClick={() => void command('preview')}>{pending === 'preview' ? 'Preparing preview…' : 'Preview private gift'}</button>
      {publicAccess && <>
        {!prepared && <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void command('prepare')}>{pending === 'prepare' ? 'Preparing…' : 'Prepare gift'}</button>}
        {shareUrl ? <a className={styles.button} href={shareUrl} target="_blank" rel="noreferrer">Open gift</a> : <button className={styles.button} type="button" disabled={Boolean(pending)} onClick={() => void command('link')}>{pending === 'link' ? 'Getting gift link…' : 'Open gift'}</button>}
        <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void command('copy')}>{pending === 'copy' ? 'Copying…' : 'Copy share link'}</button>
      </>}
    </div>
    {!locked && <p className={styles.muted}>Review and lock your personalization before preparing the gift.</p>}
    {preview && <div className={styles.notice}><a className={styles.secondary} href={preview.url} target="_blank" rel="noreferrer">Open private preview</a><p>Private preview does not start hosting. This temporary link is for your review and should not be shared.{preview.expires_at ? ` It expires ${new Date(preview.expires_at).toLocaleString()}.` : ''}</p></div>}
    {canManagePin && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (/^[0-9]{6,12}$/.test(pin)) void command('pin'); }}>
      {!order.hosting_active && <p className={styles.muted}>Your gift is in private grace. PIN changes do not reopen viewing or sharing.</p>}
      <label>New gift PIN<input aria-label="New gift PIN" type="password" autoComplete="new-password" inputMode="numeric" pattern="[0-9]{6,12}" minLength={6} maxLength={12} value={pin} onChange={event => setPin(event.target.value)} disabled={Boolean(pending)} placeholder="6–12 digits" /></label>
      <div className={styles.actions}><button className={styles.secondary} disabled={Boolean(pending) || !/^[0-9]{6,12}$/.test(pin)}>Save gift PIN</button><button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void command('remove-pin')}>Remove gift PIN</button></div>
      <p className={styles.muted}>Changing or removing the PIN closes existing viewing sessions. The gift link stays the same.</p>
    </form>}
    {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
  </section>;
}
function AccountOrderCard({ order, payment, onChanged }: { order: OrderSummary; payment?: PaymentSummary; onChanged: () => void }) {
  const [editing, setEditing] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState('');
  const currentOwner = ['owner', 'purchaser_owner'].includes(order.role || '');
  const [contentLocked, setContentLocked] = useState(Boolean(order.personalization_locked_at));
  const integratedV2 = order.template_version === 2 && ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition'].includes(order.template_key || '');
  const progress = order.fulfilment_status || order.status;
  // The order projection supplies lifecycle state, not a personalization timestamp.
  const locked = contentLocked || Boolean(order.personalization_locked_at) || ['submitted', 'preparing', 'ready', 'released', 'delivered'].includes(progress.toLowerCase());
  async function cancel() {
    if (pending) return; setPending(true); setError('');
    try { await backendRequest('orders.cancel', { order_id: order.id }); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This draft could not be cancelled.'); }
    finally { setPending(false); }
  }
  return <article className={styles.record}>
    <span className={styles.reference}>Order {order.reference}</span><h3>{order.product_title}</h3>
    <p><span className={styles.badge}>{statusLabel(progress)}</span></p>
    {order.role !== 'owner' && <p>{order.kind === 'free' ? 'Free gift' : formatMoney(order.amount_minor, order.currency)}</p>}
    <p className={styles.muted}>{order.released_at ? order.hosting_active ? `Hosting until ${order.expires_at ? new Date(order.expires_at).toLocaleString() : 'the saved deadline'}.` : 'Hosting has ended. Gift access is closed.' : 'Hosting has not started. It begins when your gift is released.'}</p>
    {order.content_deleted_at && <p className={styles.muted}>Gift content has been removed after its retention period. Your order reference remains for support.</p>}
    {!integratedV2 && order.artifact_url && order.hosting_active && <a className={styles.button} href={order.artifact_url} target="_blank" rel="noreferrer">Open my gift</a>}
    {currentOwner && integratedV2 && !order.content_deleted_at && !['cancelled','failed'].includes(progress.toLowerCase()) && <GiftAccessControls order={order} locked={locked} onChanged={onChanged} />}
    {currentOwner && !order.content_deleted_at && !['cancelled','failed'].includes(progress.toLowerCase()) && <details open={editing} onToggle={event => setEditing(event.currentTarget.open)}><summary>{progress.toLowerCase() === 'draft' ? 'Edit personalization' : 'View personalization'}</summary>{editing && <PersonalizationEditor orderId={order.id} onChanged={onChanged} onLocked={() => setContentLocked(true)} />}</details>}
    <OrderCheckout order={order} locked={locked} payment={payment} onChanged={onChanged} />
    {currentOwner && order.kind === 'paid' && order.released_at && order.hosting_active && <OrderTransfer orderId={order.id} onChanged={onChanged} />}
    {currentOwner && order.product_id && progress.toLowerCase() === 'draft' && <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => void cancel()} disabled={pending}>{pending ? 'Cancelling…' : 'Cancel draft'}</button></div>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </article>;
}
export function AccountOrders() {
  const { user } = useAuth();
  const [data, setData] = useState<AccountRecords | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0), [admin, setAdmin] = useState(false);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setAdmin(false);
    if (!user) { setLoading(false); return; }
    backendRequest<AccountRecords>('orders.list').then(result => { if (active) setData(result); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Your orders could not be loaded.'); }).finally(() => { if (active) setLoading(false); });
    backendRequest<{ is_admin: boolean }>('admin.status').then(result => { if (active) setAdmin(result.is_admin); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id, revision]);
  if (!user) return null;
  return <div>
    {admin && <div className={styles.actions}><Link className={styles.secondary} to="/admin">Open admin workspace</Link></div>}
    {loading && <p role="status" className={styles.muted}>Loading your orders and requests…</p>}
    {error && <div className={styles.notice}><p role="alert">{error}</p><button className={styles.secondary} type="button" onClick={refresh}>Try again</button></div>}
    {data && <>
      <section className={styles.panel} aria-labelledby="my-orders-title"><h2 id="my-orders-title">My orders</h2>{data.orders.length ? <div className={styles.grid}>{data.orders.map(order => <AccountOrderCard key={order.id} order={order} payment={data.payments.find(payment => payment.order_id === order.id && payment.purpose === 'purchase')} onChanged={refresh} />)}</div> : <p className={styles.muted}>Your saved personalization drafts and purchased gifts will appear here.</p>}</section>
      <section className={styles.panel} aria-labelledby="my-custom-title"><h2 id="my-custom-title">My custom requests</h2>{data.tickets.length ? <div className={styles.grid}>{data.tickets.map(ticket => <CustomTicketCard key={ticket.id} ticket={ticket} onChanged={refresh} />)}</div> : <p className={styles.muted}>Start a custom request to save your idea and discuss a quote.</p>}</section>
      <section className={styles.panel} aria-labelledby="my-payments-title"><h2 id="my-payments-title">My payments</h2>{data.payments.length ? <div className={styles.grid}>{data.payments.map(payment => <article className={styles.record} key={payment.id}><h3>{formatMoney(payment.amount_minor, payment.currency)}</h3>{payment.provider_mode === 'test' && <p><span className={styles.badge}>Test mode</span></p>}<span className={styles.badge}>{statusLabel(payment.status)}</span><p className={styles.muted}>{statusLabel(payment.purpose)}</p>{payment.provider_mode === 'test' && <p className={styles.muted}>No real money was charged. This test payment does not release a gift or start hosting.</p>}</article>)}</div> : <p className={styles.muted}>No payments recorded.</p>}</section>
    </>}
    <AccountReviews /><RedeemTransfer onChanged={refresh} />
  </div>;
}
