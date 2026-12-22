import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, statusLabel, type AccountRecords, type CustomTicket, type GiftPreparation, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { readPurchasedOrder } from '../lib/purchased-order';
import { PersonalizationEditor } from './PersonalizationEditor';
import { isCheckoutTemplate, OrderCheckout } from './OrderCheckout';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import { TopicIcon } from './HelpArtwork';
import { RecordStatus } from './AccountStationery';
import { Sketch } from './CustomSketchbook';
import { SearchIcon } from './icons';
import { PaymentHistory } from './PaymentHistory';
import { GiftDelivery } from './GiftDelivery';
import { OrderTransfer, RedeemTransfer } from './OrderTransfer';
import { OrderSettingRow, OrderSettingsDialog } from './OrderSettingsDialog';
import { useCatalog } from '../lib/useCatalog';
import { orderDeliveryState } from '../lib/order-delivery-state';
import { giftPinLength, giftPinPattern, isGiftPin } from '../lib/personalization';
import { normalizeWhatsAppNumber, whatsAppNumberError, whatsAppNumberForInput } from '../lib/whatsapp-number';
import { deleteJourneySession, listJourneyDrafts, type SavedJourneyDraft } from './personalisation/draft-store';
import styles from '../styles/backend.module.css';
import ui from './AccountOrders.module.css';

function GiftCover({ src }: { src?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return <span className={ui.cover} aria-hidden="true">
    {src && failedSrc !== src
      ? <img src={src} alt="" loading="lazy" width={84} height={84} onError={() => setFailedSrc(src)} />
      : <OccasionIcon name="all" />}
  </span>;
}

function GiftIdentity({ title, reference, created, price, imageUrl }: {
  title: string; reference?: string; created: string; price: string; imageUrl?: string;
}) {
  const date = displayDate(created);
  return <div className={ui.identity}>
    <GiftCover src={imageUrl} />
    <div>
      {date && <time dateTime={created}>{date}</time>}
      <h2>{title}</h2>
      <p className={ui.reference}>{reference ? <>Order #{reference}</> : 'Saved on this device'}</p>
    </div>
    <p className={ui.price}>{price}</p>
  </div>;
}

function RequestNote({ ticket, full = false }: { ticket: CustomTicket; full?: boolean }) {
  const cancelled = Boolean(ticket.cancellation_requested_at) || /cancel/i.test(ticket.status);
  const quote = ticket.amount_minor == null ? 'Quote to be agreed' : formatMoney(ticket.amount_minor, ticket.currency);
  return <>
    <div className={ui.requestLead}>
      <div>
        <p className={ui.requestDate}>Requested {displayDate(ticket.created_at)}</p>
        {!full && <h2>Custom gift request</h2>}
        <p className={ui.reference}>{ticket.reference}</p>
        {ticket.brief && <p className={full ? ui.wholeBrief : ui.brief}>{ticket.brief}</p>}
      </div>
      {!full && <Sketch art="designer" className={ui.designer} lazy />}
    </div>
    <div className={ui.requestProgress}>
      <div>
        <RecordStatus tone={cancelled ? 'archived' : ticket.released_at ? 'ready' : 'progress'}>{statusLabel(ticket.status)}</RecordStatus>
        <p>{ticketHelper(ticket)}</p>
      </div>
      <div>
        <span>{ticket.quote_version ? `Quote revision ${ticket.quote_version}` : 'Estimate'}</span>
        <strong>{quote}</strong>
      </div>
    </div>
  </>;
}

function TicketNotifications({ ticket, onChanged }: { ticket: CustomTicket; onChanged: () => void }) {
  const { user, profile } = useAuth();
  const initial = ticket.notification_channels == null ? '' : ticket.notification_channels.length === 2 ? 'both' : ticket.notification_channels[0] || 'none';
  const [choice, setChoice] = useState(initial);
  const [email, setEmail] = useState(ticket.notification_delivery?.email || user?.email || '');
  const [whatsapp, setWhatsapp] = useState(() => whatsAppNumberForInput(ticket.notification_delivery?.whatsapp || profile?.whatsapp_number));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || !choice) return;
    setBusy(true); setNotice('');
    try {
      const channels = choice === 'none' ? [] : choice === 'both' ? ['email', 'whatsapp'] : [choice];
      const whatsappSelected = channels.includes('whatsapp');
      const whatsappDestination = whatsappSelected ? normalizeWhatsAppNumber(whatsapp) : null;
      if (whatsappSelected && !whatsappDestination) throw new Error(whatsAppNumberError);
      await backendRequest('custom.notifications.update', { ticket_id: ticket.id, channels, delivery: { ...(channels.includes('email') ? { email } : {}), ...(whatsappDestination ? { whatsapp: whatsappDestination } : {}) } });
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
      {(choice === 'whatsapp' || choice === 'both') && <label>Your WhatsApp number<input type="tel" value={whatsapp} maxLength={32} required placeholder="98765 43210" onChange={event => setWhatsapp(event.target.value)} /></label>}
      <p className={styles.muted}>Use contacts you control. Your gift is released to your account independently of this optional notification.</p>
      <button className={styles.secondary} type="submit" disabled={!choice || busy}>{busy ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save preference'}</button>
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
  return <article className={ui.detailRecord}>
    <RequestNote ticket={ticket} full />
    {(ticket.scope || ticket.revision_terms || (quoted && ticket.hosting_months)) && <section className={ui.agreement}>
      <h3>Scope and revisions</h3>
      {ticket.scope && <p>{ticket.scope}</p>}
      {ticket.revision_terms && <p>Revisions: {ticket.revision_terms}</p>}
      {quoted && ticket.hosting_months && <p>Hosting lasts {ticket.hosting_months} calendar months from release.</p>}
    </section>}
    {quoted && !ticket.quote_accepted_at && !cancelled && <div className={styles.form}><p className={styles.muted}>Accepting records your agreement to the scope, quote and revision terms above. It does not take a payment.</p><button className={styles.secondary} type="button" disabled={Boolean(busy)} onClick={() => void command('custom.accept_quote', { quote_version: ticket.quote_version }, 'Your agreement to this quote is recorded.')}>{busy === 'custom.accept_quote' ? <LoadingIndicator>Accepting quote…</LoadingIndicator> : 'Accept this quote and scope'}</button></div>}
    {ticket.quote_accepted_at && <p className={styles.muted}>Quote accepted {new Date(ticket.quote_accepted_at).toLocaleString()}.</p>}
    {ticket.design_started_at && !ticket.approval_recorded_at && !cancelled && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (confirmed) void command('custom.approve', { approval_note: approval.trim() }, 'Your design approval has been recorded.'); }}><label>Design approval note<textarea rows={2} maxLength={2000} required value={approval} onChange={event => setApproval(event.target.value)} disabled={Boolean(busy)} /></label><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required disabled={Boolean(busy)} /><span>I have reviewed the actual design and approve it for release.</span></label><button className={styles.secondary} disabled={Boolean(busy) || !confirmed}>{busy === 'custom.approve' ? <LoadingIndicator>Recording approval…</LoadingIndicator> : 'Record my design approval'}</button></form>}
    {ticket.approval_recorded_at && <p className={styles.muted}>Design approval was recorded {new Date(ticket.approval_recorded_at).toLocaleString()}.</p>}
    {!ticket.released_at && !cancelled && <p className={styles.notice}>Payment collection and gift creation are not available yet. This request has not released a gift.</p>}
    {ticket.released_at && <p className={styles.muted}>Released {new Date(ticket.released_at).toLocaleString()}. Open the linked order for hosting and delivery details.</p>}
    {cancelled ? <p className={styles.notice}>Cancellation requested or recorded. Any refund requires a verified payment and processing.</p> : !ticket.released_at && <>
      <TicketNotifications ticket={ticket} onChanged={onChanged} />
      <details className={ui.management}><summary>Manage this request</summary>
        <div className={styles.actions}>{ticket.design_started_at ? <Link className={styles.secondary} to="/help">Discuss cancellation with support</Link> : <button type="button" className={styles.secondary} onClick={() => { setCanceling(value => !value); setCancelConfirmed(false); }} disabled={Boolean(busy)}>Request cancellation</button>}</div>
        {canceling && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (cancelConfirmed) void command('custom.cancel', { reason: reason.trim() }, 'Your cancellation request is recorded.'); }}><label>Reason<textarea rows={3} maxLength={2000} required value={reason} onChange={event => setReason(event.target.value)} disabled={Boolean(busy)} /></label><label className={styles.check}><input type="checkbox" checked={cancelConfirmed} onChange={event => setCancelConfirmed(event.target.checked)} required disabled={Boolean(busy)} /><span>I want to request cancellation of this custom gift.</span></label><button className={styles.secondary} disabled={Boolean(busy) || !cancelConfirmed}>{busy === 'custom.cancel' ? <LoadingIndicator>Submitting cancellation…</LoadingIndicator> : 'Submit cancellation request'}</button></form>}
      </details>
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
  </article>;
}
function GiftManagementControls({ order, locked, onChanged }: { order: OrderSummary; locked: boolean; onChanged: () => void }) {
  const [pending, setPending] = useState('');
  const [active, setActive] = useState<'prepare' | 'pin' | null>(null);
  const [pin, setPin] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const validPin = isGiftPin(pin);
  const canManagePin = Boolean(order.released_at && (order.retention_until ? Date.parse(order.retention_until) > Date.now() : order.hosting_active));
  const canPrepare = order.payment_mode !== 'test' && locked && Boolean(order.kind === 'free' || order.paid_at || order.coupon_confirmed_at) && (!order.released_at || order.hosting_active && order.artifact_available !== true);
  async function command(action: 'prepare' | 'pin' | 'remove-pin') {
    if (pending) return;
    setPending(action); setError(''); setNotice('');
    try {
      if (action === 'prepare') {
        const result = await backendRequest<GiftPreparation>('gifts.prepare', { order_id: order.id });
        if (!result.prepared) throw new Error('Your gift is not ready for delivery. Review your locked content and try again.');
        setNotice(result.released ? order.released_at ? 'Gift prepared. Your release and hosting dates are unchanged.' : 'Gift prepared and released. Hosting has started. Check your order status for delivery updates.' : 'Gift prepared privately. Hosting has not started.');
        onChanged();
      } else {
        await backendRequest('personalizations.pin', { order_id: order.id, pin: action === 'pin' ? pin : null });
        setPin('');
        setNotice(action === 'pin' ? 'Gift PIN saved. Existing viewing sessions have been closed. The gift link stays the same.' : 'Gift PIN removed. Existing viewing sessions have been closed. The gift link stays the same.');
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This gift action could not be completed. Please try again.'); }
    finally { setPending(''); }
  }
  return <>
    {canPrepare && <OrderSettingRow icon="prepare" title="Gift preparation" description="Restart preparation if your gift needs attention." action="Review options" headingLevel={3} onClick={() => { setActive('prepare'); setError(''); setNotice(''); }} />}
    {(canPrepare || active === 'prepare') && <OrderSettingsDialog icon="prepare" title="Gift preparation" open={active === 'prepare'} onClose={() => setActive(null)} busy={Boolean(pending)}><div>
      <p className={styles.muted}>Your saved content is ready. If preparation needs to be started again, you can request it here. Preparing an eligible gift starts its hosting period.</p>
      <button className={styles.secondary} type="button" disabled={!canPrepare || Boolean(pending)} onClick={() => void command('prepare')}>{pending === 'prepare' ? <LoadingIndicator>Preparing…</LoadingIndicator> : 'Prepare gift'}</button>
      {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
    </div></OrderSettingsDialog>}
    {canManagePin && <><OrderSettingRow icon="pin" title="Gift PIN" description="Manage the PIN used to open your gift." action="Manage PIN" headingLevel={3} onClick={() => { setActive('pin'); setError(''); setNotice(''); }} />
    <OrderSettingsDialog icon="pin" title="Manage gift PIN" open={active === 'pin'} onClose={() => setActive(null)} busy={Boolean(pending)}><form className={styles.form} onSubmit={event => { event.preventDefault(); if (validPin) void command('pin'); }}>
      <p className={styles.muted}>Add or change the PIN needed to open your delivered gift.</p>
      {!order.hosting_active && <p className={styles.muted}>Gift viewing has ended. You can update the PIN during the remaining retention period, but this will not reopen the gift.</p>}
      <label>New gift PIN<input aria-label="New gift PIN" type="password" autoComplete="new-password" inputMode="numeric" pattern={giftPinPattern} minLength={giftPinLength} maxLength={giftPinLength} value={pin} onChange={event => setPin(event.target.value)} disabled={Boolean(pending)} placeholder="4 digits" /></label>
      <div className={styles.actions}><button className={styles.secondary} disabled={Boolean(pending) || !validPin}>{pending === 'pin' ? <LoadingIndicator>Saving gift PIN…</LoadingIndicator> : 'Save gift PIN'}</button><button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void command('remove-pin')}>{pending === 'remove-pin' ? <LoadingIndicator>Removing gift PIN…</LoadingIndicator> : 'Remove gift PIN'}</button></div>
      <p className={styles.muted}>Changing or removing the PIN closes existing viewing sessions. The gift link stays the same.</p>
    </form>{error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}</OrderSettingsDialog></>}
  </>;
}
function AccountOrderCard({ order, payment, imageUrl, onChanged }: { order: OrderSummary; payment?: PaymentSummary; imageUrl?: string; onChanged: () => void }) {
  const [editing, setEditing] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState('');
  const [canceling, setCanceling] = useState(false);
  const [hostingOpen, setHostingOpen] = useState(false);
  const [personalisationLoaded, setPersonalisationLoaded] = useState(false), [transferring, setTransferring] = useState(false);
  const currentOwner = ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
  const [contentLocked, setContentLocked] = useState(Boolean(order.personalization_locked_at));
  const integratedV2 = order.template_version === 2 && isCheckoutTemplate(order.template_key);
  const progress = order.fulfilment_status || order.status;
  const deliveryState = orderDeliveryState(order, payment?.status === 'captured');
  const closed = isClosedOrder(order);
  const canManageSettings = currentOwner && !order.content_deleted_at && !closed;
  const hostingStatus = order.content_deleted_at ? 'Content removed' : order.released_at ? order.hosting_active == null ? 'Status unavailable' : order.hosting_active ? 'Active' : 'Ended' : closed ? 'Not active' : 'Not started';
  const hostingEndDate = displayDate(order.expires_at);
  const hostingPack = order.hosting_hours ? `${order.hosting_hours} ${order.hosting_hours === 1 ? 'hour' : 'hours'}` : order.hosting_months ? `${order.hosting_months} ${order.hosting_months === 1 ? 'month' : 'months'}` : 'Pack unavailable';
  const hostingDescription = hostingStatus === 'Active' && hostingEndDate ? `Active until ${hostingEndDate}` : hostingStatus === 'Not started' ? 'Starts when your gift is ready' : hostingStatus;
  // The order projection supplies lifecycle state, not a personalization timestamp.
  const locked = contentLocked || Boolean(order.personalization_locked_at) || ['submitted', 'preparing', 'ready', 'released', 'delivered'].includes(progress.toLowerCase());
  async function cancel() {
    if (pending) return; setPending(true); setError('');
    try { await backendRequest('orders.cancel', { order_id: order.id }); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This draft could not be cancelled.'); }
    finally { setPending(false); }
  }
  return <article className={ui.orderDetail}>
    <section className={ui.orderSummary} aria-label="Order summary">
      <div className={ui.summaryIdentity}>
        <GiftCover src={imageUrl} />
        <div>
          <p className={ui.requestDate}>{displayDate(order.created_at) || 'Date unavailable'}</p>
          <h2>{order.product_title}</h2>
          <p className={ui.reference}>Order #{order.reference}</p>
        </div>
      </div>
      <div className={ui.summaryAmount}><span>{order.role === 'owner' ? 'Gift ownership' : order.coupon_confirmed_at ? 'Confirmed order total' : order.paid_at || payment?.status === 'captured' ? payment?.provider_mode === 'test' ? 'Test payment' : 'Amount paid' : 'Order total'}</span><strong>{order.role === 'owner' && order.amount_minor == null ? 'Transferred gift' : order.kind === 'free' ? 'Free gift' : orderPrice(order)}</strong></div>
    </section>
    {!(canManageSettings && order.source !== 'custom') && <section className={ui.orderStatusPanel} aria-label="Order status"><h3>{deliveryState.label}</h3><p>{deliveryState.helper}</p>{order.content_deleted_at && <p>Gift content has been removed after its retention period. Your order reference remains for support.</p>}{!currentOwner && <p>Gift settings are available to the current owner.</p>}</section>}
    <OrderCheckout order={order} locked={locked} payment={payment} onChanged={onChanged} />
    <section className={ui.orderSettings} aria-label="Order settings" tabIndex={-1}>
    {canManageSettings && order.source !== 'custom' && <GiftDelivery order={order} state={deliveryState} onChanged={onChanged} />}
    <section aria-label="Hosting">
      <OrderSettingRow icon="hosting" title="Hosting" description={hostingDescription} action="View hosting" headingLevel={3} onClick={() => setHostingOpen(true)} />
      <OrderSettingsDialog icon="hosting" title="Hosting" open={hostingOpen} onClose={() => setHostingOpen(false)}>
        <div className={ui.hostingPanel}>
          <dl className={ui.hostingFacts}>
            <div><dt>Hosting status</dt><dd>{hostingStatus}</dd></div>
            <div><dt>Pack</dt><dd>{hostingPack}</dd></div>
            <div><dt>End date</dt><dd>{hostingEndDate || (order.released_at ? 'Date unavailable' : closed ? 'Not applicable' : 'Set when your gift is ready')}</dd></div>
          </dl>
          <div className={ui.hostingExtension}><button type="button" className={ui.outlineButton} disabled>Extend hosting</button><span>Coming soon</span></div>
        </div>
      </OrderSettingsDialog>
    </section>
    {canManageSettings && <>
      <OrderSettingRow icon="personalisation" title="Personalisation" description="Review your saved words and memories." action={progress.toLowerCase() === 'draft' ? 'Edit details' : 'View details'} headingLevel={3} onClick={() => { setPersonalisationLoaded(true); setEditing(true); }} />
      <OrderSettingsDialog icon="personalisation" title="Your personalisation" wide open={editing} onClose={() => setEditing(false)}>{personalisationLoaded && <PersonalizationEditor summaryWhenLocked orderId={order.id} onChanged={onChanged} onLocked={() => setContentLocked(true)} />}</OrderSettingsDialog>
    </>}
    {canManageSettings && <>
      {integratedV2 && <GiftManagementControls order={order} locked={locked} onChanged={onChanged} />}
      {order.kind === 'paid' && order.released_at && order.hosting_active && <><OrderSettingRow icon="ownership" title="Gift ownership" description="Pass management of this gift to its recipient." action="Transfer" headingLevel={3} onClick={() => setTransferring(true)} /><OrderSettingsDialog icon="ownership" title="Transfer gift ownership" open={transferring} onClose={() => setTransferring(false)}><OrderTransfer orderId={order.id} onChanged={onChanged} /></OrderSettingsDialog></>}
      {order.product_id && progress.toLowerCase() === 'draft' && <><OrderSettingRow icon="cancel" title="Cancel this draft" description="Remove this unfinished gift from your orders." action="Review cancellation" headingLevel={3} onClick={() => setCanceling(true)} /><OrderSettingsDialog icon="cancel" title="Cancel this draft" open={canceling} onClose={() => setCanceling(false)} busy={pending}><div className={ui.confirmation}><p>Cancel this draft? You will no longer be able to continue this order.</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setCanceling(false)} disabled={pending}>Keep draft</button><button type="button" className={ui.dangerButton} onClick={() => void cancel()} disabled={pending}>{pending ? <LoadingIndicator>Cancelling…</LoadingIndicator> : 'Confirm cancellation'}</button></div></div>{error && <p role="alert" className={styles.error}>{error}</p>}</OrderSettingsDialog></>}
    </>}
    </section>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </article>;
}
// Checkout arrives with one exact order ID. Use the purchaser endpoint even
// when the order list has not caught up or contains identical gifts.
export function CheckoutOrder({ id, productId, userId, saved }: {
  id: string; productId: string; userId: string; saved: boolean;
}) {
  const { catalog } = useCatalog();
  const [record, setRecord] = useState<Awaited<ReturnType<typeof readPurchasedOrder>>>();
  const [error, setError] = useState('');
  const request = useRef(0);
  const loadingOrder = useRef(false);
  const load = useCallback(async () => {
    const version = ++request.current;
    loadingOrder.current = true;
    try {
      const result = await readPurchasedOrder(id, productId, userId);
      if (version !== request.current) return;
      const { order, payment } = result;
      if (!(order.paid_at || order.coupon_confirmed_at || payment?.status === 'captured' ||
        order.kind === 'free' && (order.released_at || order.personalization_locked_at || order.fulfilment_status === 'submitted'))) {
        throw new Error('Confirmation is still updating. Please check again in a moment.');
      }
      setRecord(result);
      setError('');
    } catch (failure) {
      if (version === request.current) setError(failure instanceof Error ? failure.message : 'Could not check this order. Please try again.');
    } finally {
      if (version === request.current) loadingOrder.current = false;
    }
  }, [id, productId, userId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (!loadingOrder.current && document.visibilityState === 'visible') void load();
    }, 15000);
    return () => { request.current++; window.clearInterval(timer); };
  }, [load]);

  const refresh = () => { setError(''); void load(); };
  const product = catalog?.products.find(item => item.id === productId);
  return <section className={`${ui.views} ${ui.selected}`} aria-label="Selected order">
    <Link className={ui.backButton} to="/account#orders" replace><InkArrow /> Back to my orders</Link>
    {error && <div className={ui.loadError}>
      <p role="alert">{error}</p><button className={ui.outlineButton} type="button" onClick={refresh}>Try again</button>
    </div>}
    {record ? <>
      {saved && <p className={styles.success} role="status">Saved to My orders</p>}
      <AccountOrderCard order={record.order} payment={record.payment ?? undefined} imageUrl={product?.image_url} onChanged={refresh} />
    </> : !error && <LoadingSkeleton variant="list" label="Opening your order…" />}
  </section>;
}

type AccountSection = 'orders' | 'custom-requests' | 'payments';
type OrderFilter = 'all' | 'delivered' | 'draft' | 'delayed';
const orderFilters: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'All Orders' }, { value: 'delivered', label: 'Delivered' }, { value: 'draft', label: 'Draft' },
];

function isClosedOrder(order: OrderSummary) {
  return [order.status, order.fulfilment_status || ''].some(value => /cancel|fail|refund|delet/i.test(value));
}

function displayDate(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function orderPrice(order: OrderSummary) {
  if (order.kind === 'free') return 'Free';
  if (order.role === 'owner' && order.amount_minor == null) return 'Gift ownership';
  const discounted = order.coupon_confirmed_at || order.coupon_state === 'confirmed' || order.coupon_state === 'open' || order.coupon_state === 'pending' || order.coupon_state === 'needs_attention';
  return formatMoney(discounted ? order.coupon?.amount_minor ?? order.amount_minor : order.amount_minor, order.currency);
}

function ticketHelper(ticket: CustomTicket) {
  if (ticket.cancellation_requested_at || /cancel/i.test(ticket.status)) return 'Open your request for cancellation details.';
  if (ticket.released_at) return 'Your gift is released. Open its linked order for delivery details.';
  if (ticket.approval_recorded_at) return 'Your design approval is recorded.';
  if (ticket.design_started_at) return 'Your custom design is in progress.';
  if (ticket.quote_accepted_at) return 'Your quote and scope are accepted.';
  if (ticket.amount_minor != null && ticket.scope && ticket.revision_terms) return 'Your quote and scope are ready to review.';
  return 'Your idea is saved. We’ll discuss the details with you.';
}

function DraftActions({ title, price, imageUrl, to, onContinue, onDelete }: { title: string; price: string; imageUrl?: string; to?: string; onContinue?: () => void; onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  function close() {
    setOpen(false);
    setConfirming(false);
    setError('');
  }
  async function remove() {
    if (pending) return;
    setPending(true); setError('');
    try { await onDelete(); close(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your draft could not be deleted.'); }
    finally { setPending(false); }
  }
  return <>
    <button type="button" className={ui.rowAction} aria-haspopup="dialog" aria-label={`View draft ${title}`} onClick={() => setOpen(true)}>View draft <InkArrow /></button>
    {open && <OrderSettingsDialog icon="personalisation" open title={title} onClose={close} busy={pending}>
      <div className={ui.draftProduct}>
        <GiftCover src={imageUrl} />
        <div><span>Your draft</span><p className={ui.price}>{price}</p></div>
      </div>
      <div className={ui.draftActions}>
        {confirming ? <>
          <p>Delete this saved draft? You won’t be able to continue it.</p>
          <button type="button" className={ui.outlineButton} disabled={pending} onClick={() => setConfirming(false)}>Keep draft</button>
          <button type="button" className={ui.dangerButton} disabled={pending} onClick={() => void remove()}>{pending ? <LoadingIndicator>Deleting…</LoadingIndicator> : 'Confirm delete'}</button>
        </> : <>
          {to ? <Link className={ui.primaryButton} to={to}>Continue personalising</Link> : <button className={ui.primaryButton} type="button" onClick={() => { close(); onContinue?.(); }}>Continue personalising</button>}
          <button type="button" className={ui.outlineButton} onClick={() => setConfirming(true)}>Delete draft</button>
        </>}
        {error && <p className={ui.draftError} role="alert">{error}</p>}
      </div>
    </OrderSettingsDialog>}
  </>;
}

export function AccountOrders({ section = 'orders', onRecordChange }: { section?: AccountSection; onRecordChange?: (open: 'orders' | 'custom-requests' | null) => void }) {
  const location = useLocation();
  const { user } = useAuth();
  const { catalog } = useCatalog();
  const [records, setRecords] = useState<{ userId: string; data: AccountRecords } | null>(null);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  // History state keeps the selected record off the URL and preserves Back from payment history.
  const selection = location.state?.accountRecord;
  function openRecord(section: 'orders' | 'custom-requests', id: string) {
    navigate('/account#' + section, { state: { accountRecord: { section, id, from: location.hash } } });
  }
  const [claiming, setClaiming] = useState(false);
  const [localDrafts, setLocalDrafts] = useState<SavedJourneyDraft[]>([]);
  const [draftError, setDraftError] = useState('');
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
  useEffect(() => {
    if (!userId || section !== 'orders') return;
    let active = true;
    setDraftError('');
    void listJourneyDrafts(userId).then(result => { if (active) setLocalDrafts(result); })
      .catch(() => { if (active) setDraftError('Saved drafts on this device could not be loaded.'); });
    return () => { active = false; };
  }, [userId, section, revision]);
  useEffect(() => {
    if (section !== 'orders' || !userId) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void backendRequest<AccountRecords>('orders.list')
        .then(result => { if (active) setRecords({ userId, data: result }); }).catch(() => {});
    }, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [section, userId]);
  const selectedOrder = section === 'orders' && selection?.section === 'orders' ? data?.orders.find(order => order.id === selection.id) : undefined;
  const selectedTicket = section === 'custom-requests' && selection?.section === 'custom-requests' ? data?.tickets.find(ticket => ticket.id === selection.id) : undefined;
  const detail = selectedOrder ? 'orders' : selectedTicket ? 'custom-requests' : null;
  useEffect(() => {
    onRecordChange?.(detail);
    return () => onRecordChange?.(null);
  }, [onRecordChange, detail]);
  if (!user) return null;
  const presentation = (order: OrderSummary) => orderDeliveryState(order, data?.payments.some(payment => payment.order_id === order.id && payment.purpose === 'purchase' && payment.status === 'captured'));
  const currentOrders = data?.orders.filter(order =>
    order.paid_at || order.coupon_confirmed_at || !/cancel/i.test(`${order.status} ${order.fulfilment_status || ''}`)
  ) ?? [];
  const term = query.trim().toLowerCase();
  const matches = (title: string, reference?: string) => !term || title?.toLowerCase().includes(term) || reference?.toLowerCase().includes(term.replace(/^#/, ''));
  const orders = currentOrders.filter(order => (filter === 'all' || presentation(order).stage === filter) && matches(order.product_title, order.reference));
  const delayed = currentOrders.filter(order => presentation(order).stage === 'delayed').length;
  const deviceDrafts = localDrafts.filter(item => (!item.session.order || !data?.orders.some(order => order.id === item.session.order!.id)) && catalog?.products.some(product => product.slug === item.slug));
  const visibleDrafts = filter === 'all' || filter === 'draft' ? deviceDrafts.filter(item => {
    const product = catalog?.products.find(product => product.slug === item.slug);
    return product && matches(product.title, item.session.order?.reference);
  }) : [];
  const hasOrders = currentOrders.length > 0 || deviceDrafts.length > 0;
  const counts = {
    all: currentOrders.length + deviceDrafts.length, delayed,
    draft: currentOrders.filter(order => presentation(order).stage === 'draft').length + deviceDrafts.length,
    delivered: currentOrders.filter(order => presentation(order).stage === 'delivered').length,
  };
  async function deleteDraft(order?: OrderSummary | null, local?: SavedJourneyDraft) {
    const saved = local || localDrafts.find(item => item.session.order?.id === order?.id);
    if (order) await backendRequest('orders.cancel', { order_id: order.id }, { guestToken: saved?.session.guestToken });
    if (saved) await deleteJourneySession(saved.key);
    refresh();
  }
  return <div className={ui.views}>
    {loading && <>{data ? <LoadingIndicator>Updating your records…</LoadingIndicator> : <LoadingSkeleton variant="list" label="Loading your account records…" />}</>}
    {error && <div className={ui.loadError}><p role="alert">{error}</p><button className={ui.outlineButton} type="button" onClick={refresh}>Try again</button></div>}
    {section === 'orders' && draftError && <p role="alert" className={ui.draftError}>{draftError}</p>}
    {data && section === 'orders' && (selectedOrder ? <section className={ui.selected} aria-label="Selected order">
      <button type="button" className={ui.backButton} onClick={() => navigate(-1)}><InkArrow /> {selection.from === '#payments' ? 'Back to payments' : selection.from === '#custom-requests' ? 'Back to my custom requests' : 'Back to my orders'}</button>
      <AccountOrderCard key={selectedOrder.id} order={selectedOrder} payment={data.payments.find(payment => payment.order_id === selectedOrder.id && payment.purpose === 'purchase')} imageUrl={catalog?.products.find(product => product.id === selectedOrder.product_id || product.template_key === selectedOrder.template_key)?.image_url} onChanged={refresh} />
    </section> : <section aria-label="Your orders">
      {hasOrders && <div className={ui.toolbar}>
        <div className={ui.filters} role="group" aria-label="Filter orders">
          {orderFilters.map(item => <button key={item.value} type="button" aria-pressed={filter === item.value} className={ui.filter} onClick={() => setFilter(item.value)}>
            <span>{item.label}</span> <span aria-hidden="true">{counts[item.value]}</span>
          </button>)}
          {(delayed > 0 || filter === 'delayed') && <button type="button" aria-pressed={filter === 'delayed'} className={ui.filter} onClick={() => setFilter('delayed')}>
            <span>Delayed</span> <span aria-hidden="true">{delayed}</span>
          </button>}
        </div>
        <label className={ui.search}><SearchIcon />
          <input type="search" placeholder="Gift or order number" aria-label="Find a gift or order number" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>}
      {orders.length + visibleDrafts.length ? <div className={ui.giftBook}>{orders.map(order => {
          const state = presentation(order);
          const product = catalog?.products.find(product => product.id === order.product_id || (order.template_key && product.template_key === order.template_key));
          const saved = localDrafts.find(item => item.session.order?.id === order.id);
          // Unpaid orders stay in the Draft filter. Locked content can only be
          // reviewed, so open the order and its payment status instead of editing it.
          const locked = order.personalization_locked_at || order.fulfilment_status?.toLowerCase() === 'submitted';
          const canContinue = state.stage === 'draft' && !locked && ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
          return <article className={ui.orderRow} key={order.id} data-tone={state.tone}>
            <GiftIdentity title={order.product_title} reference={order.reference} price={orderPrice(order)} created={order.created_at} imageUrl={product?.image_url} />
            {state.stage !== 'delivered' && state.stage !== 'draft' && <p className={ui.statusHelper}>{state.helper}</p>}
            <footer>
              <RecordStatus tone={state.tone}>{state.label}</RecordStatus>
              {canContinue ? <DraftActions title={order.product_title} price={orderPrice(order)} imageUrl={product?.image_url} to={product?.template_version === 2 ? `/personalise/${product.slug}?order=${encodeURIComponent(order.id)}${saved ? `&draft=${encodeURIComponent(saved.key)}` : ''}#personalisation` : undefined} onContinue={() => openRecord('orders', order.id)} onDelete={() => deleteDraft(order)} /> : <button type="button" className={ui.rowAction} onClick={() => openRecord('orders', order.id)} aria-label={`View order ${order.reference}`}>View order <InkArrow /></button>}
            </footer>
          </article>;
        })}{visibleDrafts.map(item => {
          const product = catalog!.products.find(product => product.slug === item.slug)!;
          const price = product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency);
          return <article className={ui.orderRow} key={`device:${item.key}`}>
            <GiftIdentity title={product.title} reference={item.session.order?.reference} price={price} created={item.session.createdAt} imageUrl={product.image_url} />
            <footer>
              <RecordStatus tone="draft">Draft</RecordStatus>
              <DraftActions title={product.title} price={price} imageUrl={product.image_url} to={`/personalise/${item.slug}?draft=${encodeURIComponent(item.key)}#personalisation`} onDelete={() => deleteDraft(item.session.order, item)} />
            </footer>
          </article>;
        })}</div>
      : <div className={ui.emptyState}>
        <TopicIcon topic="orders" />
        <h2>{hasOrders ? 'No orders in this view' : 'Your next little gesture starts here.'}</h2>
        <p>{hasOrders ? 'Try another gift name, order number or filter.' : 'Your saved drafts and purchased gifts will appear here.'}</p>
        {hasOrders && <button className={ui.outlineButton} onClick={() => { setFilter('all'); setQuery(''); }}>Show all orders</button>}
      </div>}
      <details className={ui.claim} open={claiming} onToggle={event => setClaiming(event.currentTarget.open)}><summary><span>Received an ownership code?</span> <span className={ui.claimAction}>Claim your gift <InkArrow /></span></summary>{claiming && <div className={ui.claimForm}><RedeemTransfer onChanged={refresh} /></div>}</details>
    </section>)}
    {data && section === 'custom-requests' && (selectedTicket ? <section className={ui.selected} aria-label="Selected custom request">
      <button type="button" className={ui.backButton} onClick={() => navigate(-1)}><InkArrow /> Back to my custom requests</button>
      <CustomTicketCard key={selectedTicket.id} ticket={selectedTicket} onChanged={refresh} />
      {selectedTicket.order_id && data.orders.some(order => order.id === selectedTicket.order_id) && <button type="button" className={ui.outlineButton} onClick={() => openRecord('orders', selectedTicket.order_id!)}>View linked order <InkArrow /></button>}
    </section> : <section aria-label="Your custom requests">
      {data.tickets.length ? <div className={ui.ticketList}>{data.tickets.map(ticket => <article className={ui.ticketRow} key={ticket.id}>
        <RequestNote ticket={ticket} />
        <button type="button" className={ui.primaryButton} onClick={() => openRecord('custom-requests', ticket.id)} aria-label={`View request ${ticket.reference}`}>View request <InkArrow /></button>
      </article>)}</div> : <div className={ui.emptyState}><TopicIcon topic="custom" /><h2>A gift that’s entirely your idea.</h2><p>Save a custom request to discuss your idea and a quote.</p><Link className={ui.outlineButton} to="/custom">Start a custom request <InkArrow /></Link></div>}
    </section>)}
    {data && (section === 'payments' || selectedOrder && selection.from === '#payments') && <div hidden={section !== 'payments'}>
      <PaymentHistory data={data} onViewOrder={id => openRecord('orders', id)} />
    </div>}
  </div>;
}
