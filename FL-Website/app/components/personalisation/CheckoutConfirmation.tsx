import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../../lib/backend';
import { deliveryLabels } from '../../lib/order-delivery-state';
import { SignInForm } from '../SignInForm';
import { Icon, type IconName } from './icons';
import { useCheckoutReceipt } from './useCheckoutReceipt';
import './checkout-success.css';

const channels = [
  { key: 'email', label: 'Email', name: 'email', icon: 'mail' },
  { key: 'whatsapp', label: 'WhatsApp', name: 'WhatsApp', icon: 'whatsapp' },
] as const;

function checkoutDeliveries(order: OrderSummary) {
  // Current contacts take precedence over older jobs. Some responses only include masked status records.
  const hasContacts = channels.some(({ key }) => order.delivery?.[key]?.trim());
  return channels.flatMap(channel => {
    const contact = order.delivery?.[channel.key]?.trim();
    const event = order.delivery_status?.find(item => item.channel === channel.key);
    if (hasContacts ? !contact : !event) return [];

    // Before release there is no manual WhatsApp job yet. The legacy opt-in check applies to automated sends.
    const beforeManualJob = channel.key === 'whatsapp' && !order.ready_at && !order.released_at && !event?.job_id && event?.status === 'blocked_opt_in';
    const status = event?.delivered_at ? 'delivered' : event?.manual_sent_at ? 'manually_sent'
      : beforeManualJob ? undefined : event?.status;
    return [{
      ...channel, contact: event?.destination_masked || contact, event, status,
      complete: status === 'delivered' || status === 'manually_sent',
      working: status === 'running' || status === 'sending' || status === 'prepared',
      needsAttention: ['failed', 'uncertain', 'blocked', 'awaiting_configuration', 'awaiting_consent', 'blocked_opt_in', 'cancelled'].includes(status || ''),
    }];
  });
}

const motionPreferenceKey = 'foreverlink:checkout-success:motion-paused';

function PaymentConfirmationSound({ orderId }: { orderId: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const playbackKey = `foreverlink:checkout-success:sound:${orderId}`;

  function play(player: HTMLAudioElement) {
    player.volume = 0.65;
    void player.play().then(() => {
      try { window.sessionStorage.setItem(playbackKey, '1'); } catch { /* Playback also works without storage. */ }
    }).catch(() => { /* The replay button is available when autoplay is blocked. */ });
  }

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    let played = false;
    try { played = window.sessionStorage.getItem(playbackKey) === '1'; } catch { /* Try playback without storage. */ }
    // Defer the attempt so React's development effect replay can cancel it.
    const playback = played ? undefined : window.setTimeout(() => play(player), 0);
    return () => {
      window.clearTimeout(playback);
      player.pause();
    };
  }, [playbackKey]);

  function replay() {
    const player = audio.current;
    if (!player) return;
    player.currentTime = 0;
    play(player);
  }

  return <>
    <audio ref={audio} src="/assets/sounds/payment-confirmed.mp3" preload="none" hidden />
    <button type="button" className="confirmation-sound-button" onClick={replay}
      aria-label="Play confirmation sound" title="Play confirmation sound">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5Zm4 4a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />
      </svg>
    </button>
  </>;
}

const eventTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

function EventTime({ value }: { value?: string | null }) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return <time dateTime={value}>{eventTime.format(new Date(value))}</time>;
}

type Checkpoint = {
  label: string;
  icon: IconName;
  complete?: boolean;
  current?: boolean;
  working?: boolean;
  detail: string;
  needsAttention?: boolean;
  contact?: string | null;
  timestamp?: string | null;
};

type CheckoutConfirmationProps = {
  order: OrderSummary;
  payment: PaymentSummary | null;
  returning: boolean;
  detailsOpen: boolean;
  signedIn: boolean;
  showSignIn: boolean;
  busy: string;
  error: string;
  onManage?: () => void;
  autoReceipt?: boolean;
  onAuthenticate?: (started: boolean) => void;
  lastStatusCheck?: string;
  onRefreshOrder: () => void;
  onToggleDetails: () => void;
};

export function CheckoutConfirmation({
  order, payment, returning, detailsOpen, signedIn, showSignIn, busy, error,
  onManage, autoReceipt = !returning, onAuthenticate,
  lastStatusCheck, onRefreshOrder, onToggleDetails,
}: CheckoutConfirmationProps) {
  const [dismissed, setDismissed] = useState(false);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [fromSave, setFromSave] = useState(false);
  const detailsButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const wasExpanded = useRef(detailsOpen);
  const signInDialog = useRef<HTMLDialogElement>(null);
  const signInHeading = useRef<HTMLHeadingElement>(null);
  const [motionPaused, setMotionPaused] = useState(() => {
    try { return window.sessionStorage.getItem(motionPreferenceKey) === '1'; } catch { return false; }
  });
  const paid = order.kind === 'paid';
  const couponConfirmed = Boolean(order.coupon_confirmed_at);
  const capturedPayment = paid && !couponConfirmed && payment?.order_id === order.id && payment.status === 'captured' && payment.amount_minor > 0 ? payment : null;
  const receipt = useCheckoutReceipt(order, capturedPayment, autoReceipt);
  const confirmed = !paid || Boolean(couponConfirmed || capturedPayment || order.paid_at);
  const testPayment = !couponConfirmed && (order.payment_mode === 'test' || payment?.provider_mode === 'test');
  const lifecycle = `${order.status} ${order.fulfilment_status || ''}`;
  const hostingEnded = order.released_at && order.hosting_active === false
    || order.expires_at && Date.parse(order.expires_at) <= Date.now();
  const closed = /refund/i.test(lifecycle) ? 'Order refunded'
    : /cancel/i.test(lifecycle) ? 'Order cancelled'
    : order.content_deleted_at ? 'Gift content removed'
    : hostingEnded ? 'Gift hosting ended' : null;
  const ready = !testPayment && Boolean(order.ready_at || order.released_at);
  const preparing = confirmed && !closed && !testPayment && !ready;

  const delivery = checkoutDeliveries(order);
  const deliveryChannels = delivery.map(item => item.name).join(' and ');
  const pending = delivery.filter(item => !item.complete);
  const sent = delivery.length > 0 && pending.length === 0;
  const issues = pending.filter(item => item.needsAttention);
  const needsAttention = issues.length > 0 && !closed && !testPayment;
  const awaitingDelivery = confirmed && !closed && !testPayment && !needsAttention && (preparing || pending.length > 0);
  const awaitingReceipt = pending.length > 0 && pending.every(item => item.status === 'accepted');
  const inProgress = delivery.some(item => item.complete || item.working || item.status === 'accepted' || item.status === 'awaiting_manual_delivery');
  const nextDelivery = ready && !closed && !needsAttention
    ? pending.find(item => item.working) ?? pending.find(item => item.status !== 'accepted') ?? pending[0] : undefined;
  const confirmation = !paid || couponConfirmed ? 'Gift confirmed'
    : testPayment ? 'Test payment confirmed'
    : confirmed ? 'Payment confirmed' : 'Order received';
  const confirmedAt = order.coupon_confirmed_at || order.paid_at || capturedPayment?.captured_at || capturedPayment?.paid_at;
  const checkpoints: Checkpoint[] = [
    { label: confirmation, icon: 'clock', complete: confirmed, detail: confirmed ? '' : 'Pending', timestamp: confirmedAt },
    { label: ready ? 'Gift prepared' : 'Gift preparation', icon: 'gift', complete: ready, current: preparing,
      detail: ready ? '' : closed ? 'Closed' : preparing ? 'In progress' : 'Up next',
      working: awaitingDelivery && preparing, timestamp: order.ready_at || order.released_at },
    ...delivery.map(({ key, label, icon, status, event, contact, complete, working, needsAttention }) => ({
      label: `${label} delivery`, icon, complete, current: key === nextDelivery?.key,
      working: awaitingDelivery && working, needsAttention: !closed && needsAttention,
      detail: closed && !complete ? 'Closed'
        : status ? deliveryLabels[status] ?? 'Status unavailable'
        : ready ? 'Awaiting delivery status' : 'Up next',
      contact: closed ? null : contact,
      timestamp: closed && !complete ? null
        : status === 'delivered' ? event?.delivered_at
        : status === 'manually_sent' ? event?.manual_sent_at
        : needsAttention ? event?.failed_at : status === 'accepted' ? event?.accepted_at : null,
    })),
  ];

  const invite = order.role === 'guest' && confirmed && paid && !testPayment && !closed;
  function closeSignIn() {
    if (busy) return;
    onToggleDetails();
  }
  const expanded = detailsOpen || showSignIn;
  useEffect(() => {
    const dialog = signInDialog.current;
    if (!showSignIn || !dialog) return;
    dialog.showModal();
    signInHeading.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, [showSignIn]);
  useEffect(() => {
    if (!expanded && wasExpanded.current) {
      (fromSave ? saveButton.current : detailsButton.current)?.focus({ preventScroll: true });
      setFromSave(false);
    }
    if (detailsOpen && !wasExpanded.current) {
      panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    wasExpanded.current = expanded;
  }, [expanded, detailsOpen, fromSave]);

  function toggleMotion() {
    const paused = !motionPaused;
    setMotionPaused(paused);
    try { window.sessionStorage.setItem(motionPreferenceKey, paused ? '1' : '0'); } catch { /* Keep the preference for this view. */ }
  }

  const celebrate = !returning && paid && confirmed && !couponConfirmed && !testPayment && !closed;
  const variant = testPayment ? 'test' : closed ? 'closed' : paid ? 'gift' : 'free';
  const sentBy = delivery.filter(item => item.complete).map(item => item.name).join(' and ');
  const heading = testPayment ? 'Test payment confirmed.' : closed ?? (
    !confirmed ? confirmation
      : needsAttention || !delivery.length ? 'Your gift is confirmed.'
      : sentBy ? <>Your gift is <em>ready to share.</em></>
      : <>{paid ? 'A little joy' : 'Your free gift'} <em>is on its way.</em></>
  );
  const gift = <strong>{order.product_title}</strong>;
  const subtitle = testPayment ? 'No money was charged for this test payment.'
    : closed ? gift
    : !confirmed ? 'We’ll prepare your gift once payment is confirmed.'
    : sentBy ? <>Check your {sentBy} for the link to {gift}.</>
    : needsAttention ? <>We had trouble sending you the link to {gift}.</>
    : preparing ? <>We’re preparing {gift} for you.</>
    : <>We’ve prepared {gift} for you.</>;
  const deliveryContents = paid ? 'your gift link and QR code (if included)' : 'your gift link';
  const updates = delivery.filter(item => !item.needsAttention).map(({ label, status, working }) => {
    if (status === 'delivered') return `${label} delivered.`;
    if (status === 'manually_sent') return `${label} message sent.`;
    if (status === 'accepted') return `${label} sent. We’re waiting for delivery confirmation.`;
    if (working) return `${label} delivery is in progress.`;
    return `${label} delivery is pending.`;
  }).join(' ');
  const progressHeading = closed ? 'Delivery history'
    : testPayment ? 'Gift delivery is paused.'
    : issues.length === 1 ? `${issues[0].label} delivery needs attention.`
    : needsAttention ? 'Delivery needs attention.'
    : sent ? 'Gift delivery'
    : awaitingReceipt ? 'Awaiting delivery confirmation'
    : inProgress ? 'Delivery in progress' : 'Delivery progress';
  const deliveryMessage = closed ? 'Delivery is no longer active for this gift.'
    : testPayment ? 'Test payments don’t send a gift.'
    : !confirmed ? 'Delivery starts after payment is confirmed.'
    : !deliveryChannels ? 'Delivery updates will appear here.'
    : needsAttention ? updates || 'Contact us so we can check what happened.'
    : sent ? null
    : inProgress && !awaitingReceipt ? updates
    : awaitingReceipt ? null
    : `We’ll send ${deliveryContents} to you by ${deliveryChannels}.`;

  return <div className="checkout-success-page" data-motion-paused={motionPaused || undefined}>
    <header className="checkout-success-intro" data-variant={variant} data-returning={returning || undefined}>
      {awaitingDelivery && <span className="delivery-glow" aria-hidden="true" />}
      <div className="confirmation-status">
        <div className="confirmation-mark-row">
          <span className="confirmation-mark" data-celebrate={celebrate} aria-hidden="true">
            <Icon name={testPayment || closed ? 'lock' : !paid ? 'gift' : confirmed ? 'check' : 'clock'} size={28} />
            {celebrate && <span className="success-sparks"><span /><span /><span /><span /><span /><span /></span>}
          </span>
          {celebrate && <PaymentConfirmationSound orderId={order.id} />}
        </div>
        {!testPayment && !closed && <span>{confirmation}</span>}
      </div>
      <h1 id="screen-heading" tabIndex={-1}>{heading}</h1>
      <p className="confirmation-subtitle">
        {awaitingDelivery && preparing && <span className="activity-dot" aria-hidden="true" />}{subtitle}
      </p>
    </header>

    <section className="gift-progress" aria-labelledby="progress-heading">
      <div className="gift-progress-heading">
        <div className="delivery-copy">
          <h2 id="progress-heading">{progressHeading}</h2>
          {deliveryMessage && <p>{deliveryMessage}</p>}
          {needsAttention && <Link className="text-button delivery-help" to="/help#contact-support">
            Get delivery help<Icon name="arrow" size={17} />
          </Link>}
          {awaitingDelivery && <p className="delivery-reassurance">You can close this page while we take care of delivery.</p>}
        </div>
        {!testPayment && <div className="progress-tools">
          <button type="button" className="text-button refresh-button" onClick={onRefreshOrder}
            disabled={Boolean(busy)}>
            <Icon name="rotate" size={17} />Refresh status
          </button>
          {awaitingDelivery && <button type="button" className="text-button motion-toggle" onClick={toggleMotion}>
            {motionPaused ? 'Resume motion' : 'Pause motion'}
          </button>}
        </div>}
      </div>
      {!testPayment && <ol className="gift-progress-timeline" style={{ '--step-count': checkpoints.length } as CSSProperties}
        role="list" aria-label="Gift progress" aria-live="polite">
        {checkpoints.map(({ label, icon, complete, current, working, detail, contact, timestamp, needsAttention }) =>
          <li key={label} className={complete ? 'is-complete' : current ? 'is-current' : needsAttention ? 'needs-attention' : undefined}
            aria-current={current ? 'step' : undefined} data-working={working || undefined}>
            <span className="gift-checkpoint-marker" aria-hidden="true">
              <span className="checkpoint-icon"><Icon name={complete ? 'check' : needsAttention ? 'help' : icon} size={20} /></span>
            </span>
            <div className="gift-checkpoint-copy">
              <p className="checkpoint-label">{label}</p>
              {contact && <p className="checkpoint-contact" dir="ltr">{contact}</p>}
              {detail && <p className="checkpoint-detail">{detail}</p>}
              <EventTime value={timestamp} />
            </div>
          </li>)}
      </ol>}
      <p className="status-feedback" role="status">{busy || (!error && lastStatusCheck && <>
        Status checked at <time dateTime={lastStatusCheck}>{new Date(lastStatusCheck).toLocaleTimeString()}</time>
      </>)}</p>
      {error && <p className="checkout-notice" role="alert">{error}</p>}
    </section>

    <section className="order-section" aria-labelledby="details-button">
      <button id="details-button" type="button" className="details-button" ref={detailsButton}
        onClick={() => { if (!busy) onToggleDetails(); }}
        aria-expanded={signedIn ? detailsOpen : undefined} aria-controls={signedIn ? 'order-panel' : undefined}
        aria-haspopup={!signedIn ? 'dialog' : undefined} aria-disabled={Boolean(busy)}>
        <Icon name="gift" size={21} />Order details
        {signedIn && invite && <span className="sign-in-note">Save to account</span>}
        {!signedIn && <span className="sign-in-note"><Icon name="lock" size={14} />Sign in</span>}
        <Icon name="chevron" size={18} />
      </button>
      <div id="order-panel" ref={panel} hidden={!detailsOpen} onKeyDown={event => {
        if (event.key === 'Escape' && !busy) onToggleDetails();
      }}>
        {detailsOpen && <div className="order-details">
          <dl>
            <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
            <div><dt>Gift</dt><dd>{order.product_title}</dd></div>
          </dl>
          <dl>
            {order.coupon && <>
              <div><dt>Original price</dt><dd>{formatMoney(order.coupon.original_amount_minor, order.coupon.currency)}</dd></div>
              <div><dt>Discount ({order.coupon.code})</dt><dd>−{formatMoney(order.coupon.discount_minor, order.coupon.currency)}</dd></div>
            </>}
            {couponConfirmed && <div><dt>Order total</dt><dd>₹0</dd></div>}
            {paid && confirmed && !couponConfirmed && <>
              <div><dt>Payment</dt><dd>{testPayment ? 'Test payment' : 'Confirmed'}</dd></div>
              <div><dt>{testPayment ? 'Test amount' : 'Amount paid'}</dt><dd>{formatMoney(capturedPayment?.amount_minor ?? order.amount_minor, capturedPayment?.currency ?? order.currency)}</dd></div>
            </>}
            {!paid && <div><dt>Order type</dt><dd>Free gift</dd></div>}
          </dl>
        </div>}
      </div>
      {capturedPayment && <div className="receipt-actions">
        <button type="button" className="text-button download-button" onClick={receipt.download}
          disabled={receipt.busy} aria-busy={receipt.busy}>
          <Icon name="download" size={18} />{receipt.busy ? 'Preparing your receipt…' : 'Download receipt'}
        </button>
        <p className="receipt-feedback" role="status">{receipt.started && <>
          <Icon name="check" size={15} />Receipt download started.
        </>}</p>
      </div>}
      {receipt.error && <div className="receipt-error" role="alert">
        <p>{receipt.error}</p>
        <button className="text-button" type="button" aria-label="Dismiss receipt error" onClick={receipt.dismiss}><Icon name="close" /></button>
      </div>}
    </section>

    {showSignIn && <dialog className="checkout-sign-in" ref={signInDialog}
      aria-labelledby="save-gift-title" aria-describedby="save-gift-description"
      onCancel={event => { event.preventDefault(); closeSignIn(); }}
      onClick={event => { if (event.target === event.currentTarget) closeSignIn(); }}>
      <div className="sign-in-content">
        <button className="close-sign-in" type="button" aria-label="Close sign-in" onClick={closeSignIn} disabled={Boolean(busy)}>
          <Icon name="close" size={22} />
        </button>
        <span className="sign-in-mark"><Icon name="gift" size={25} /></span>
        <h2 id="save-gift-title" ref={signInHeading} tabIndex={-1}>{fromSave ? 'Save your gift' : 'View order details'}</h2>
        <p id="save-gift-description">{fromSave
          ? <>Sign in to save {gift} to your account and manage it from any device.</>
          : <>Sign in to view your order. We’ll save {gift} to your account.</>}</p>
        <SignInForm onAuthenticate={onAuthenticate} emailIcon={<Icon name="mail" size={20} />} />
        <button className="text-button cancel-save" type="button" onClick={closeSignIn} disabled={Boolean(busy)}>Continue as guest</button>
      </div>
    </dialog>}

    {invite && <section className="save-gift" data-compact={dismissed || undefined} aria-label="Save your gift">
      {!dismissed && <>
        <svg className="save-art" viewBox="0 0 114 102" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <ellipse cx="58" cy="91" rx="40" ry="5" fill="#ebccbd" stroke="none" />
          <g transform="rotate(-7 56 52)">
            <path d="M26 48h61v38H26z" fill="#ffdda7"/>
            <path d="M49 48h15v38H49z" fill="#e88687"/>
            <path d="M55 35C14 31 32-5 55 35ZM56 35C91-2 97 34 56 35Z" fill="#f19b98"/>
            <rect x="20" y="35" width="73" height="15" rx="3" fill="#ffdda7"/>
            <path d="M47 35h19v15H47z" fill="#e88687"/>
            <path d="M57 64c-9-12-23 3 0 15 22-13 9-26 0-15Z" fill="#fff5ed"/>
          </g>
          <path d="M12 22v12m-6-6h12m79-17v14m-6-7h12m0 48v8m-4-4h8" stroke="#b06a46"/>
        </svg>
        <div className="save-copy">
          <h2>Keep your gift within reach.</h2>
          <p>Find your order on any device, request a resend or change your gift PIN.</p>
        </div>
      </>}
      {!dismissed && <p className="save-hint">{signedIn ? 'Save this order to your signed-in account.' : 'Sign in for free. No account needed for delivery.'}</p>}
      <div className="save-actions">
        <button type="button" ref={saveButton} className="save-button" disabled={Boolean(busy)}
          aria-haspopup={!signedIn ? 'dialog' : undefined} onClick={() => { setFromSave(true); onToggleDetails(); }}>
          Save &amp; manage my gift <Icon name="arrow" size={18} />
        </button>
        {!dismissed && <button type="button" className="text-button" onClick={() => {
          setDismissed(true);
          saveButton.current?.focus();
        }}>Maybe later</button>}
      </div>
    </section>}

    {onManage && <section className="saved-gift" aria-label="Your account">
      <p><Icon name="check" size={19} />Saved to your account</p>
      <button type="button" className="save-button" disabled={Boolean(busy)} onClick={onManage}>
        {order.role === 'purchaser_owner' && order.can_manage !== false && !closed ? 'Manage my gift' : 'View my order'}
        <Icon name="arrow" size={18} />
      </button>
    </section>}
  </div>;
}
