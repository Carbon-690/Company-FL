import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, statusLabel, type AccountRecords, type CustomTicket, type GiftPreparation, type OrderSummary, type PaymentSummary } from '../lib/backend';
import { PersonalizationEditor } from './PersonalizationEditor';
import { isCheckoutTemplate, OrderCheckout } from './OrderCheckout';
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
  return <article className={`${styles.record} ${ui.detailRecord}`}>
    <span className={styles.reference}>{ticket.reference}</span>
    <div className={styles.row}><h2>Custom gift request</h2><span className={styles.badge}>{statusLabel(ticket.status)}</span></div>
    {ticket.brief && <p className={styles.muted}>Your request: {ticket.brief}</p>}
    {ticket.scope && <p>{ticket.scope}</p>}
    {ticket.revision_terms && <p className={styles.muted}>Revisions: {ticket.revision_terms}</p>}
    {ticket.amount_minor != null && <p>Quote{ticket.quote_version ? ` revision ${ticket.quote_version}` : ''}: {formatMoney(ticket.amount_minor, ticket.currency)}{ticket.hosting_months ? ` · ${ticket.hosting_months} calendar months from release` : ''}</p>}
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
    {(canPrepare || active === 'prepare') && <OrderSettingsDialog title="Gift preparation" open={active === 'prepare'} onClose={() => setActive(null)} busy={Boolean(pending)}><div>
      <p className={styles.muted}>Your saved content is ready. If preparation needs to be started again, you can request it here. Preparing an eligible gift starts its hosting period.</p>
      <button className={styles.secondary} type="button" disabled={!canPrepare || Boolean(pending)} onClick={() => void command('prepare')}>{pending === 'prepare' ? <LoadingIndicator>Preparing…</LoadingIndicator> : 'Prepare gift'}</button>
      {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
    </div></OrderSettingsDialog>}
    {canManagePin && <><OrderSettingRow icon="pin" title="Gift PIN" description="Manage the PIN used to open your gift." action="Manage PIN" headingLevel={3} onClick={() => { setActive('pin'); setError(''); setNotice(''); }} />
    <OrderSettingsDialog title="Manage gift PIN" open={active === 'pin'} onClose={() => setActive(null)} busy={Boolean(pending)}><form className={styles.form} onSubmit={event => { event.preventDefault(); if (validPin) void command('pin'); }}>
      <p className={styles.muted}>Add or change the PIN needed to open your delivered gift.</p>
      {!order.hosting_active && <p className={styles.muted}>Gift viewing has ended. You can update the PIN during the remaining retention period, but this will not reopen the gift.</p>}
      <label>New gift PIN<input aria-label="New gift PIN" type="password" autoComplete="new-password" inputMode="numeric" pattern={giftPinPattern} minLength={giftPinLength} maxLength={giftPinLength} value={pin} onChange={event => setPin(event.target.value)} disabled={Boolean(pending)} placeholder="4 digits" /></label>
      <div className={styles.actions}><button className={styles.secondary} disabled={Boolean(pending) || !validPin}>{pending === 'pin' ? <LoadingIndicator>Saving gift PIN…</LoadingIndicator> : 'Save gift PIN'}</button><button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void command('remove-pin')}>{pending === 'remove-pin' ? <LoadingIndicator>Removing gift PIN…</LoadingIndicator> : 'Remove gift PIN'}</button></div>
      <p className={styles.muted}>Changing or removing the PIN closes existing viewing sessions. The gift link stays the same.</p>
    </form>{error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}</OrderSettingsDialog></>}
  </>;
}
function AccountOrderCard({ order, payment, imageUrl, now, onChanged }: { order: OrderSummary; payment?: PaymentSummary; imageUrl?: string; now: number; onChanged: () => void }) {
  const [editing, setEditing] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState('');
  const [canceling, setCanceling] = useState(false);
  const [hostingOpen, setHostingOpen] = useState(false);
  const [personalisationLoaded, setPersonalisationLoaded] = useState(false), [transferring, setTransferring] = useState(false);
  const currentOwner = ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
  const [contentLocked, setContentLocked] = useState(Boolean(order.personalization_locked_at));
  const integratedV2 = order.template_version === 2 && isCheckoutTemplate(order.template_key);
  const progress = order.fulfilment_status || order.status;
  const deliveryState = orderDeliveryState(order, now, payment?.status === 'captured');
  const closed = isClosedOrder(order);
  const canManageSettings = currentOwner && !order.content_deleted_at && !closed;
  const hostingStatus = order.content_deleted_at ? 'Content removed' : order.released_at ? order.hosting_active ? 'Active' : 'Ended' : closed ? 'Not active' : 'Not started';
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
        {imageUrl ? <img className={ui.summaryImage} src={imageUrl} width={80} height={80} alt="" /> : <span className={ui.summaryPlaceholder} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8H8.5a2.5 2.5 0 1 1 2.4-3.2L12 8Zm0 0h3.5a2.5 2.5 0 1 0-2.4-3.2L12 8Z" /></svg></span>}
        <div><h2>{order.product_title}</h2><p className={ui.reference}>Order reference: {order.reference}</p><p className={ui.reference}>Order placed: {displayDate(order.created_at) || 'Date unavailable'}</p></div>
      </div>
      <div className={ui.summaryAmount}><span>{order.role === 'owner' ? 'Gift ownership' : order.coupon_confirmed_at ? 'Confirmed order total' : order.paid_at || payment?.status === 'captured' ? payment?.provider_mode === 'test' ? 'Test payment' : 'Amount paid' : 'Order total'}</span><strong>{order.role === 'owner' && order.amount_minor == null ? 'Transferred gift' : order.kind === 'free' ? 'Free gift' : orderPrice(order)}</strong></div>
    </section>
    {!(canManageSettings && order.source !== 'custom') && <section className={ui.orderStatusPanel} aria-label="Order status"><h3>{deliveryState.label}</h3><p>{deliveryState.helper}</p>{order.content_deleted_at && <p>Gift content has been removed after its retention period. Your order reference remains for support.</p>}{!currentOwner && <p>Gift settings are available to the current owner.</p>}</section>}
    <OrderCheckout order={order} locked={locked} payment={payment} onChanged={onChanged} />
    <section className={ui.orderSettings} aria-label="Order settings" tabIndex={-1}>
    {canManageSettings && <>
      <OrderSettingRow icon="personalisation" title="Personalisation" description="Review your saved words and memories." action={progress.toLowerCase() === 'draft' ? 'Edit details' : 'View details'} headingLevel={3} onClick={() => { setPersonalisationLoaded(true); setEditing(true); }} />
      <OrderSettingsDialog title="Your personalisation" wide open={editing} onClose={() => setEditing(false)}>{personalisationLoaded && <PersonalizationEditor orderId={order.id} onChanged={onChanged} onLocked={() => setContentLocked(true)} />}</OrderSettingsDialog>
    </>}
    {canManageSettings && order.source !== 'custom' && <GiftDelivery order={order} state={deliveryState} onChanged={onChanged} />}
    <section aria-label="Hosting">
      <OrderSettingRow icon="hosting" title="Hosting" description={hostingDescription} action="View hosting" headingLevel={3} onClick={() => setHostingOpen(true)} />
      <OrderSettingsDialog title="Hosting" open={hostingOpen} onClose={() => setHostingOpen(false)}>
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
      {integratedV2 && <GiftManagementControls order={order} locked={locked} onChanged={onChanged} />}
      {order.kind === 'paid' && order.released_at && order.hosting_active && <><OrderSettingRow icon="ownership" title="Gift ownership" description="Pass management of this gift to its recipient." action="Transfer" headingLevel={3} onClick={() => setTransferring(true)} /><OrderSettingsDialog title="Transfer gift ownership" open={transferring} onClose={() => setTransferring(false)}><OrderTransfer orderId={order.id} onChanged={onChanged} /></OrderSettingsDialog></>}
      {order.product_id && progress.toLowerCase() === 'draft' && <><OrderSettingRow icon="cancel" title="Cancel this draft" description="Remove this unfinished gift from your orders." action="Review cancellation" headingLevel={3} onClick={() => setCanceling(true)} /><OrderSettingsDialog title="Cancel this draft" open={canceling} onClose={() => setCanceling(false)} busy={pending}><div className={ui.confirmation}><p>Cancel this draft? You will no longer be able to continue this order.</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setCanceling(false)} disabled={pending}>Keep draft</button><button type="button" className={ui.dangerButton} onClick={() => void cancel()} disabled={pending}>{pending ? <LoadingIndicator>Cancelling…</LoadingIndicator> : 'Confirm cancellation'}</button></div></div>{error && <p role="alert" className={styles.error}>{error}</p>}</OrderSettingsDialog></>}
    </>}
    </section>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </article>;
}
type AccountSection = 'orders' | 'custom-requests' | 'payments';
type OrderFilter = 'all' | 'delivered' | 'draft';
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
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  async function remove() {
    if (pending) return;
    setPending(true); setError('');
    try { await onDelete(); dialog.current?.close(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your draft could not be deleted.'); }
    finally { setPending(false); }
  }
  return <>
    <button type="button" className={ui.outlineButton} aria-label={`View draft ${title}`} onClick={() => dialog.current?.showModal()}>View draft</button>
    <dialog ref={dialog} className={ui.draftDialog} aria-labelledby={titleId} onClose={() => { setConfirming(false); setError(''); }}
      onCancel={event => { if (pending) event.preventDefault(); }}
      onClick={event => {
        if (pending || event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
      }}>
    <div className={ui.draftDialogHeader}><span>Your draft</span><button type="button" className={ui.draftClose} aria-label="Close draft" disabled={pending} onClick={() => dialog.current?.close()}><span aria-hidden="true">×</span></button></div>
    <div className={ui.draftProduct}>
      {imageUrl ? <img className={ui.draftImage} src={imageUrl} alt="" width={96} height={96} /> : <span className={ui.draftImagePlaceholder} aria-hidden="true">Gift</span>}
      <div><h2 id={titleId}>{title}</h2><p>{price}</p></div>
    </div>
    <div className={ui.draftActions}>
    {confirming ? <>
      <p>Delete this saved draft?</p>
      <button type="button" className={ui.outlineButton} disabled={pending} onClick={() => setConfirming(false)}>Keep draft</button>
      <button type="button" className={ui.dangerButton} disabled={pending} onClick={() => void remove()}>{pending ? <LoadingIndicator>Deleting…</LoadingIndicator> : 'Confirm delete'}</button>
    </> : <>
      {to ? <Link className={ui.primaryButton} to={to}>Continue personalising</Link> : <button className={ui.primaryButton} type="button" onClick={() => { dialog.current?.close(); onContinue?.(); }}>Continue personalising</button>}
      <button type="button" className={ui.outlineButton} onClick={() => setConfirming(true)}>Delete draft</button>
    </>}
    {error && <p className={ui.draftError} role="alert">{error}</p>}
    </div>
    </dialog>
  </>;
}

export function AccountOrders({ section = 'orders', onOrderViewChange }: { section?: AccountSection; onOrderViewChange?: (open: boolean) => void }) {
  const { user } = useAuth();
  const { catalog } = useCatalog();
  const [records, setRecords] = useState<{ userId: string; data: AccountRecords } | null>(null);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [selection, setSelection] = useState<{ section: 'orders' | 'custom-requests'; id: string } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [localDrafts, setLocalDrafts] = useState<SavedJourneyDraft[]>([]);
  const [draftError, setDraftError] = useState('');
  const [now, setNow] = useState(Date.now());
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const userId = user?.id;
  const data = userId && records?.userId === userId ? records.data : null;
  useEffect(() => { setSelection(null); }, [section]);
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
    let ticks = 0;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (++ticks % 15 === 0 && document.visibilityState === 'visible') void backendRequest<AccountRecords>('orders.list')
        .then(result => { if (active) setRecords({ userId, data: result }); }).catch(() => {});
    }, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [section, userId]);
  const selectedOrder = section === 'orders' && selection?.section === 'orders' ? data?.orders.find(order => order.id === selection.id) : undefined;
  const viewingOrder = Boolean(selectedOrder);
  useEffect(() => {
    onOrderViewChange?.(viewingOrder);
    return () => onOrderViewChange?.(false);
  }, [onOrderViewChange, viewingOrder]);
  if (!user) return null;
  const selectedTicket = section === 'custom-requests' && selection?.section === 'custom-requests' ? data?.tickets.find(ticket => ticket.id === selection.id) : undefined;
  const presentation = (order: OrderSummary) => orderDeliveryState(order, now, data?.payments.some(payment => payment.order_id === order.id && payment.purpose === 'purchase' && payment.status === 'captured'));
  const orders = data?.orders.filter(order => {
    if (!order.paid_at && !order.coupon_confirmed_at && /cancel/i.test(`${order.status} ${order.fulfilment_status || ''}`)) return false;
    return filter === 'all' || presentation(order).stage === filter;
  }) || [];
  const deviceDrafts = localDrafts.filter(item => (!item.session.order || !data?.orders.some(order => order.id === item.session.order!.id)) && catalog?.products.some(product => product.slug === item.slug));
  const visibleDrafts = filter === 'delivered' ? [] : deviceDrafts;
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
      <button type="button" className={ui.backButton} onClick={() => setSelection(null)}><span aria-hidden="true">←</span> Back to my orders</button>
      <AccountOrderCard key={selectedOrder.id} order={selectedOrder} payment={data.payments.find(payment => payment.order_id === selectedOrder.id && payment.purpose === 'purchase')} imageUrl={catalog?.products.find(product => product.id === selectedOrder.product_id || product.template_key === selectedOrder.template_key)?.image_url} now={now} onChanged={refresh} />
    </section> : <section aria-label="Your orders">
      <div className={ui.filters} role="group" aria-label="Filter orders">{orderFilters.map(item => <button key={item.value} type="button" aria-pressed={filter === item.value} className={`${ui.filter} ${filter === item.value ? ui.activeFilter : ''}`} onClick={() => setFilter(item.value)}>{item.label}</button>)}</div>
      {orders.length + visibleDrafts.length ? <>
        <div className={ui.columnHead} aria-hidden="true"><span>Gift</span><span>Status</span><span>Next step</span></div>
        <div className={ui.orderList}>{orders.map(order => {
          const state = presentation(order);
          const product = catalog?.products.find(product => product.id === order.product_id || (order.template_key && product.template_key === order.template_key));
          const saved = localDrafts.find(item => item.session.order?.id === order.id);
          const couponReview = catalog?.capabilities.coupons_enabled === true && order.role === 'purchaser_owner'
            && order.source === 'standard' && order.kind === 'paid' && order.template_version === 2 && isCheckoutTemplate(order.template_key)
            && product?.published && product.template_version === 2
            && (order.personalization_locked_at || order.fulfilment_status?.toLowerCase() === 'submitted')
            && !data.payments.some(payment => payment.order_id === order.id && payment.purpose === 'purchase');
          const canContinue = state.stage === 'draft' && !couponReview && ['owner', 'purchaser_owner'].includes(order.role || '') && order.can_manage !== false;
          return <article className={ui.orderRow} key={order.id}>
            <div className={ui.identity}>{product?.image_url && <img className={ui.thumbnail} src={product.image_url} alt="" loading="lazy" width={84} height={84} />}<div className={ui.productText}><h3>{order.product_title}</h3><p className={ui.reference}>Order reference: {order.reference}</p><p className={ui.price}>{orderPrice(order)}</p></div></div>
            <div className={ui.orderStatus}><span className={`${ui.statusDot} ${ui[state.tone]}`} aria-hidden="true" /><div><p className={ui.statusLabel}>{state.label}</p><p className={ui.statusHelper}>{state.helper}</p></div></div>
            {canContinue ? <DraftActions title={order.product_title} price={orderPrice(order)} imageUrl={product?.image_url} to={product?.template_version === 2 ? `/personalise/${product.slug}?order=${encodeURIComponent(order.id)}${saved ? `&draft=${encodeURIComponent(saved.key)}` : ''}#personalisation` : undefined} onContinue={() => setSelection({ section: 'orders', id: order.id })} onDelete={() => deleteDraft(order)} /> : <button type="button" className={ui.outlineButton} onClick={() => setSelection({ section: 'orders', id: order.id })} aria-label={`View order ${order.reference}`}>View order<span aria-hidden="true" className={ui.actionArrow}> →</span></button>}
          </article>;
        })}{visibleDrafts.map(item => {
          const product = catalog!.products.find(product => product.slug === item.slug)!;
          return <article className={ui.orderRow} key={`device:${item.key}`}>
            <div className={ui.identity}>{product.image_url && <img className={ui.thumbnail} src={product.image_url} alt="" loading="lazy" width={84} height={84} />}<div className={ui.productText}><h3>{product.title}</h3><p className={ui.reference}>{item.session.order ? `Order reference: ${item.session.order.reference}` : 'Saved on this device'}</p><p className={ui.price}>{product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)}</p></div></div>
            <div className={ui.orderStatus}><span className={`${ui.statusDot} ${ui.draft}`} aria-hidden="true" /><div><p className={ui.statusLabel}>Draft</p><p className={ui.statusHelper}>Your gift is saved. Continue when you’re ready.</p></div></div>
            <DraftActions title={product.title} price={product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)} imageUrl={product.image_url} to={`/personalise/${item.slug}?draft=${encodeURIComponent(item.key)}#personalisation`} onDelete={() => deleteDraft(item.session.order, item)} />
          </article>;
        })}</div>
      </> : <div className={ui.emptyState}><h2>{data.orders.length || deviceDrafts.length ? 'No orders in this view' : 'Your next little gesture starts here.'}</h2><p>{data.orders.length || deviceDrafts.length ? 'Choose another filter to find your gifts.' : 'Your saved drafts and purchased gifts will appear here.'}</p>{!data.orders.length && !deviceDrafts.length && <Link className={ui.outlineButton} to="/gifts">Explore gifts <span aria-hidden="true"> →</span></Link>}</div>}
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
