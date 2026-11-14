import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, statusLabel, type AccountRecords, type CustomTicket, type GiftAccessLink, type GiftPreparation, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { PersonalizationEditor } from './PersonalizationEditor';
import { OrderCheckout } from './OrderCheckout';
import { GiftDelivery, giftDeliveryProgress } from './GiftDelivery';
import { OrderTransfer, RedeemTransfer } from './OrderTransfer';
import { useCatalog } from '../lib/useCatalog';
import styles from '../styles/backend.module.css';
import ui from './AccountOrders.module.css';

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
  const [cancelConfirmed, setCancelConfirmed] = useState(false);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function command(action: string, payload: Record<string, unknown>, success: string) {
    if (busy) return; setBusy(action); setError(''); setNotice('');
    try { await backendRequest(action, { ticket_id: ticket.id, ...payload }); setNotice(success); setCanceling(false); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your request could not be saved.'); }
    finally { setBusy(''); }
  }
  const cancelled = Boolean(ticket.cancellation_requested_at) || ticket.status.toLowerCase().includes('cancel');
  const quoted = ticket.amount_minor != null && Boolean(ticket.scope) && Boolean(ticket.revision_terms);
  return <article className={`${styles.record} ${ui.detailRecord}`}>
    <span className={styles.reference}>{ticket.reference}</span>
    <div className={styles.row}><h2>Custom gift request</h2><span className={styles.badge}>{statusLabel(ticket.status)}</span></div>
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
      <details className={ui.management}><summary>Manage this request</summary>
        <div className={styles.actions}>{ticket.design_started_at ? <Link className={styles.secondary} to="/help">Discuss cancellation with support</Link> : <button type="button" className={styles.secondary} onClick={() => { setCanceling(value => !value); setCancelConfirmed(false); }} disabled={Boolean(busy)}>Request cancellation</button>}</div>
        {canceling && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (cancelConfirmed) void command('custom.cancel', { reason: reason.trim() }, 'Your cancellation request is recorded.'); }}><label>Reason<textarea rows={3} maxLength={2000} required value={reason} onChange={event => setReason(event.target.value)} disabled={Boolean(busy)} /></label><label className={styles.check}><input type="checkbox" checked={cancelConfirmed} onChange={event => setCancelConfirmed(event.target.checked)} required disabled={Boolean(busy)} /><span>I want to request cancellation of this custom gift.</span></label><button className={styles.secondary} disabled={Boolean(busy) || !cancelConfirmed}>Submit cancellation request</button></form>}
      </details>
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
  const [canceling, setCanceling] = useState(false);
  const currentOwner = ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
  const [contentLocked, setContentLocked] = useState(Boolean(order.personalization_locked_at));
  const integratedV2 = order.template_version === 2 && ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition'].includes(order.template_key || '');
  const progress = order.fulfilment_status || order.status;
  const closed = isClosedOrder(order);
  // The order projection supplies lifecycle state, not a personalization timestamp.
  const locked = contentLocked || Boolean(order.personalization_locked_at) || ['submitted', 'preparing', 'ready', 'released', 'delivered'].includes(progress.toLowerCase());
  async function cancel() {
    if (pending) return; setPending(true); setError('');
    try { await backendRequest('orders.cancel', { order_id: order.id }); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This draft could not be cancelled.'); }
    finally { setPending(false); }
  }
  return <article className={`${styles.record} ${ui.detailRecord}`}>
    <span className={styles.reference}>Order {order.reference}</span><h2>{order.product_title}</h2>
    <p><span className={styles.badge}>{giftDeliveryProgress(order) || statusLabel(progress)}</span></p>
    {order.role !== 'owner' && <p>{order.kind === 'free' ? 'Free gift' : formatMoney(order.amount_minor, order.currency)}</p>}
    <p className={styles.muted}>{order.released_at ? order.hosting_active ? `Hosting until ${order.expires_at ? new Date(order.expires_at).toLocaleString() : 'the saved deadline'}.` : 'Hosting has ended. Gift access is closed.' : 'Hosting has not started. It begins when your gift is released.'}</p>
    {order.content_deleted_at && <p className={styles.muted}>Gift content has been removed after its retention period. Your order reference remains for support.</p>}
    {!integratedV2 && order.artifact_url && order.hosting_active && !closed && !order.content_deleted_at && <a className={styles.button} href={order.artifact_url} target="_blank" rel="noreferrer">Open my gift</a>}
    {currentOwner && integratedV2 && !order.content_deleted_at && !closed && <GiftAccessControls order={order} locked={locked} onChanged={onChanged} />}
    {currentOwner && !order.content_deleted_at && !closed && <details open={editing} onToggle={event => setEditing(event.currentTarget.open)}><summary>{progress.toLowerCase() === 'draft' ? 'Edit personalization' : 'View personalization'}</summary>{editing && <PersonalizationEditor orderId={order.id} onChanged={onChanged} onLocked={() => setContentLocked(true)} />}</details>}
    <OrderCheckout order={order} locked={locked} payment={payment} onChanged={onChanged} />
    {currentOwner && order.source !== 'custom' && !order.content_deleted_at && !closed && <GiftDelivery order={order} onChanged={onChanged} />}
    {currentOwner && order.kind === 'paid' && order.released_at && order.hosting_active && !closed && !order.content_deleted_at && <OrderTransfer orderId={order.id} onChanged={onChanged} />}
    {currentOwner && order.product_id && progress.toLowerCase() === 'draft' && !closed && <details className={ui.management}><summary>Manage this order</summary>{canceling ? <div className={ui.confirmation}><p>Cancel this draft? You will no longer be able to continue this order.</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setCanceling(false)} disabled={pending}>Keep draft</button><button type="button" className={ui.dangerButton} onClick={() => void cancel()} disabled={pending}>{pending ? 'Cancelling…' : 'Confirm cancellation'}</button></div></div> : <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setCanceling(true)} disabled={pending}>Cancel draft</button></div>}</details>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </article>;
}
type AccountSection = 'orders' | 'custom-requests' | 'payments';
type OrderFilter = 'all' | 'progress' | 'ready' | 'archived';
type OrderPresentation = { label: string; helper: string; tone: 'draft' | 'progress' | 'ready' | 'archived'; archived: boolean; ready: boolean };
const orderFilters: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'All orders' }, { value: 'progress', label: 'In progress' },
  { value: 'ready', label: 'Ready to share' }, { value: 'archived', label: 'Archived' },
];

function isClosedOrder(order: OrderSummary) {
  return [order.status, order.fulfilment_status || ''].some(value => /cancel|fail|refund|delet/i.test(value));
}

function displayDate(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function orderPresentation(order: OrderSummary): OrderPresentation {
  const progress = (order.fulfilment_status || order.status).toLowerCase();
  if (order.content_deleted_at) return { label: 'Content removed', helper: 'Your order reference is saved for support.', tone: 'archived', archived: true, ready: false };
  if (isClosedOrder(order)) {
    const status = [order.status, order.fulfilment_status || ''].find(value => /cancel|fail|refund|delet/i.test(value)) || progress;
    return { label: statusLabel(status), helper: /cancel/i.test(status) ? 'Open your order for cancellation details.' : 'Open your order for details.', tone: 'archived', archived: true, ready: false };
  }
  if (order.role === 'purchaser' || order.role === 'history') {
    return { label: order.role === 'purchaser' ? 'Purchase history' : 'Past ownership', helper: 'Gift access belongs to its current owner.', tone: 'archived', archived: true, ready: false };
  }
  if (order.released_at && order.hosting_active === false) return { label: 'Hosting ended', helper: 'Gift viewing and sharing are closed.', tone: 'archived', archived: true, ready: false };
  if (order.released_at && order.hosting_active && order.artifact_available === true) {
    return { label: 'Ready to share', helper: order.expires_at ? `Hosting until ${displayDate(order.expires_at) || 'the saved deadline'}` : 'Your gift is ready to open and share.', tone: 'ready', archived: false, ready: true };
  }
  if (order.released_at) return { label: 'Preparing', helper: 'Your gift is released. Sharing is being prepared.', tone: 'progress', archived: false, ready: false };
  if (/expired|archived/i.test(progress)) return { label: statusLabel(progress), helper: 'Open your order for hosting details.', tone: 'archived', archived: true, ready: false };
  if (progress === 'draft') return { label: 'Draft', helper: 'Personalization in progress', tone: 'draft', archived: false, ready: false };
  if (order.payment_mode === 'test') return { label: statusLabel(progress), helper: 'Test mode · your gift has not been released.', tone: 'progress', archived: false, ready: false };
  return { label: statusLabel(progress), helper: order.personalization_locked_at ? 'Your content is saved. Open your order for the next step.' : 'Your gift has not been released yet.', tone: 'progress', archived: false, ready: false };
}

function orderPrice(order: OrderSummary) {
  if (order.kind === 'free') return 'Free';
  if (order.role === 'owner' && order.amount_minor == null) return 'Gift ownership';
  return formatMoney(order.amount_minor, order.currency);
}

function ticketHelper(ticket: CustomTicket) {
  if (ticket.cancellation_requested_at || /cancel/i.test(ticket.status)) return 'Open your request for cancellation details.';
  if (ticket.released_at) return 'Your gift is released. Open its linked order for access.';
  if (ticket.approval_recorded_at) return 'Your design approval is recorded.';
  if (ticket.design_started_at) return 'Your custom design is in progress.';
  if (ticket.quote_accepted_at) return 'Your quote and scope are accepted.';
  if (ticket.amount_minor != null && ticket.scope && ticket.revision_terms) return 'Your quote and scope are ready to review.';
  return 'Your idea is saved. We’ll discuss the details with you.';
}

export function AccountOrders({ section = 'orders' }: { section?: AccountSection }) {
  const { user } = useAuth();
  const { catalog } = useCatalog();
  const [records, setRecords] = useState<{ userId: string; data: AccountRecords } | null>(null);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [selection, setSelection] = useState<{ section: 'orders' | 'custom-requests'; id: string } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const userId = user?.id;
  const data = userId && records?.userId === userId ? records.data : null;
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    if (!userId) { setLoading(false); return; }
    backendRequest<AccountRecords>('orders.list')
      .then(result => { if (active) setRecords({ userId, data: result }); })
      .catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Your account records could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, revision]);
  if (!user) return null;
  const selectedOrder = section === 'orders' && selection?.section === 'orders' ? data?.orders.find(order => order.id === selection.id) : undefined;
  const selectedTicket = section === 'custom-requests' && selection?.section === 'custom-requests' ? data?.tickets.find(ticket => ticket.id === selection.id) : undefined;
  const orders = data?.orders.filter(order => {
    const state = orderPresentation(order);
    return filter === 'all' || (filter === 'ready' && state.ready) || (filter === 'archived' && state.archived) || (filter === 'progress' && !state.archived && !state.ready);
  }) || [];
  return <div className={ui.views}>
    {loading && <p role="status" className={ui.loading}>{data ? 'Updating your records…' : 'Loading your account records…'}</p>}
    {error && <div className={ui.loadError}><p role="alert">{error}</p><button className={ui.outlineButton} type="button" onClick={refresh}>Try again</button></div>}
    {data && section === 'orders' && (selectedOrder ? <section className={ui.selected} aria-label="Selected order">
      <button type="button" className={ui.backButton} onClick={() => setSelection(null)}><span aria-hidden="true">←</span> Back to my orders</button>
      <AccountOrderCard key={selectedOrder.id} order={selectedOrder} payment={data.payments.find(payment => payment.order_id === selectedOrder.id && payment.purpose === 'purchase')} onChanged={refresh} />
    </section> : <section aria-label="Your orders">
      <div className={ui.filters} role="group" aria-label="Filter orders">{orderFilters.map(item => <button key={item.value} type="button" aria-pressed={filter === item.value} className={`${ui.filter} ${filter === item.value ? ui.activeFilter : ''}`} onClick={() => setFilter(item.value)}>{item.label}</button>)}</div>
      {orders.length ? <>
        <div className={ui.columnHead} aria-hidden="true"><span>Gift</span><span>Status</span><span>Next step</span></div>
        <div className={ui.orderList}>{orders.map(order => {
          const state = orderPresentation(order);
          const product = catalog?.products.find(product => product.id === order.product_id || (order.template_key && product.template_key === order.template_key));
          const canContinue = !state.archived && (order.fulfilment_status || order.status).toLowerCase() === 'draft' && ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
          return <article className={ui.orderRow} key={order.id}>
            <div className={ui.identity}>{product?.image_url && <img className={ui.thumbnail} src={product.image_url} alt="" loading="lazy" width={84} height={84} />}<div className={ui.productText}><h3>{order.product_title}</h3><p className={ui.reference}>{order.reference}</p><p className={ui.price}>{orderPrice(order)}</p></div></div>
            <div className={ui.orderStatus}><span className={`${ui.statusDot} ${ui[state.tone]}`} aria-hidden="true" /><div><p className={ui.statusLabel}>{state.label}</p><p className={ui.statusHelper}>{state.helper}</p></div></div>
            <button type="button" className={canContinue ? ui.primaryButton : ui.outlineButton} onClick={() => setSelection({ section: 'orders', id: order.id })} aria-label={`${canContinue ? 'Continue' : 'View order'} ${order.reference}`}>{canContinue ? 'Continue' : 'View order'}<span aria-hidden="true" className={ui.actionArrow}> →</span></button>
          </article>;
        })}</div>
      </> : <div className={ui.emptyState}><h2>{data.orders.length ? 'No orders in this view' : 'Your next little gesture starts here.'}</h2><p>{data.orders.length ? 'Choose another filter to find your gifts.' : 'Your saved drafts and purchased gifts will appear here.'}</p>{!data.orders.length && <Link className={ui.outlineButton} to="/gifts">Explore gifts <span aria-hidden="true"> →</span></Link>}</div>}
      <details className={ui.claim} open={claiming} onToggle={event => setClaiming(event.currentTarget.open)}><summary><span>Received an ownership code?</span> <span className={ui.claimAction}>Claim your gift <span aria-hidden="true">→</span></span></summary>{claiming && <div className={ui.claimForm}><RedeemTransfer onChanged={refresh} /></div>}</details>
    </section>)}
    {data && section === 'custom-requests' && (selectedTicket ? <section className={ui.selected} aria-label="Selected custom request">
      <button type="button" className={ui.backButton} onClick={() => setSelection(null)}><span aria-hidden="true">←</span> Back to my custom requests</button>
      <CustomTicketCard key={selectedTicket.id} ticket={selectedTicket} onChanged={refresh} />
      {selectedTicket.order_id && data.orders.some(order => order.id === selectedTicket.order_id) && <Link className={ui.outlineButton} to="/account#orders">Go to my orders <span aria-hidden="true">→</span></Link>}
    </section> : <section aria-label="Your custom requests">
      {data.tickets.length ? <div className={ui.ticketList}>{data.tickets.map(ticket => <article className={ui.ticketRow} key={ticket.id}>
        <div className={ui.ticketIdentity}><p className={ui.reference}>{ticket.reference}</p><h3>Custom gift request</h3>{ticket.brief && <p className={ui.brief}>{ticket.brief}</p>}<p className={ui.price}>{ticket.amount_minor == null ? 'Quote to be agreed' : formatMoney(ticket.amount_minor, ticket.currency)}</p></div>
        <div className={ui.ticketStatus}><p className={ui.statusLabel}>{statusLabel(ticket.status)}</p><p className={ui.statusHelper}>{ticketHelper(ticket)}</p></div>
        <button type="button" className={ui.outlineButton} onClick={() => setSelection({ section: 'custom-requests', id: ticket.id })} aria-label={`View request ${ticket.reference}`}>View request <span aria-hidden="true">→</span></button>
      </article>)}</div> : <div className={ui.emptyState}><h2>A gift that’s entirely your idea.</h2><p>Save a custom request to discuss your idea and a quote.</p><Link className={ui.outlineButton} to="/custom">Start a custom request <span aria-hidden="true">→</span></Link></div>}
    </section>)}
    {data && section === 'payments' && <section aria-label="Your payments">
      {data.payments.some(payment => payment.provider_mode === 'test') && <p className={ui.testDisclosure}><strong>Test mode</strong> · No real money was charged for test payments. They do not release a gift or start hosting.</p>}
      {data.payments.length ? <div className={ui.paymentList}>
        <div className={ui.paymentHead} aria-hidden="true"><span>Amount & purpose</span><span>Status</span><span>Date</span></div>
        {data.payments.map(payment => {
          const order = data.orders.find(order => order.id === payment.order_id);
          const date = displayDate(payment.created_at);
          return <article className={ui.paymentRow} key={payment.id}>
            <div><h3 className={ui.paymentAmount}>{formatMoney(payment.amount_minor, payment.currency)}</h3><p className={ui.statusHelper}>{statusLabel(payment.purpose)}{order ? ` · ${order.reference}` : ''}</p></div>
            <div className={ui.paymentStatus}><span className={ui.paymentBadge}>{statusLabel(payment.status)}</span>{payment.provider_mode === 'test' && <span className={ui.testBadge}>Test mode</span>}</div>
            {date ? <time className={ui.paymentDate} dateTime={payment.created_at}>{date}</time> : <span className={ui.paymentDate}>Date unavailable</span>}
          </article>;
        })}
      </div> : <div className={ui.emptyState}><h2>No payments recorded yet.</h2><p>Your payment history will appear here when you use checkout.</p></div>}
    </section>}
  </div>;
}
