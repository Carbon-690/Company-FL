import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../../lib/backend';
import { deliveryLabels } from '../../lib/order-delivery-state';
import { SignInForm } from '../SignInForm';
import { Icon, type IconName } from './icons';
import './checkout-confirmation.css';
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
      ...channel, contact: contact || event?.destination_masked, event, status,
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

export function CompletedCheckoutSteps({ free }: { free: boolean }) {
  return <nav className="stepper" aria-label="Checkout steps">
    <ol role="list">{['Personalisation', 'Delivery', free ? 'Confirm gift' : 'Payment'].map(label =>
      <li key={label}>
        <span className="step-circle"><Icon name="check" size={16} /></span>
        <span>{label}<span className="sr-only"> completed</span></span>
      </li>)}</ol>
  </nav>;
}

type Checkpoint = {
  label: string;
  icon: IconName;
  complete?: boolean;
  current?: boolean;
  working?: boolean;
  detail: string;
  showDetail?: boolean;
  contact?: string | null;
  timestamp?: string | null;
};

type CheckoutConfirmationProps = {
  order: OrderSummary;
  payment: PaymentSummary | null;
  tracking: boolean;
  signedIn: boolean;
  showSignIn: boolean;
  busy: boolean;
  receiptBusy: boolean;
  receiptDownloadStarted: boolean;
  receiptError: string;
  lastStatusCheck?: string;
  onRefreshOrder: () => void;
  onDownloadReceipt: () => void;
  onDismissReceiptError: () => void;
  onViewOrder: () => void;
};

export function CheckoutConfirmation({
  order, payment, tracking, signedIn, showSignIn, busy, receiptBusy, receiptDownloadStarted, receiptError, lastStatusCheck,
  onRefreshOrder, onDownloadReceipt, onDismissReceiptError, onViewOrder,
}: CheckoutConfirmationProps) {
  const orderDetails = useRef<HTMLDetailsElement>(null);
  const signInHeading = useRef<HTMLHeadingElement>(null);
  const [motionPaused, setMotionPaused] = useState(() => {
    try { return window.sessionStorage.getItem(motionPreferenceKey) === '1'; } catch { return false; }
  });
  const paid = order.kind === 'paid';
  const couponConfirmed = Boolean(order.coupon_confirmed_at);
  const capturedPayment = paid && !couponConfirmed && payment?.order_id === order.id && payment.status === 'captured' && payment.amount_minor > 0 ? payment : null;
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
  const manuallySent = delivery.some(item => item.status === 'manually_sent');
  const issues = pending.filter(item => item.needsAttention);
  const needsAttention = issues.length > 0 && !closed && !testPayment;
  const awaitingReceipt = pending.length > 0 && pending.every(item => item.status === 'accepted');
  const inProgress = delivery.some(item => item.complete || item.working || item.status === 'accepted' || item.status === 'awaiting_manual_delivery');
  const nextDelivery = ready && !closed && !needsAttention
    ? pending.find(item => item.working) ?? pending.find(item => item.status !== 'accepted') ?? pending[0] : undefined;
  const statusLabel = closed ?? (testPayment ? 'Delivery paused'
    : sent ? (manuallySent ? (delivery.length === 2 ? 'Sent to both contacts' : 'Sent') : 'Delivered')
    : needsAttention ? 'Delivery needs attention'
    : awaitingReceipt ? 'Awaiting delivery confirmation'
    : inProgress ? 'Delivery in progress'
    : ready && !delivery.length ? 'Delivery status unavailable'
    : ready ? 'Ready for delivery'
    : preparing ? 'Currently preparing' : 'Awaiting confirmation');
  const confirmation = !paid || couponConfirmed ? 'Gift confirmed'
    : testPayment ? 'Test payment confirmed'
    : confirmed ? 'Payment confirmed' : 'Order received';
  const checkpoints: Checkpoint[] = [
    { label: confirmation, icon: 'clock', complete: confirmed, detail: confirmed ? 'Completed' : 'Pending' },
    { label: tracking ? 'Preparing your gift' : 'Gift preparation', icon: 'gift', complete: ready, current: preparing,
      detail: testPayment ? 'Paused' : ready ? 'Completed' : preparing ? 'In progress' : closed ? 'Closed' : 'Up next',
      working: preparing, showDetail: ready || Boolean(closed) },
    ...delivery.map(({ key, label, icon, status, event, contact, complete, working }) => ({
      label: `${label} delivery`,
      icon,
      complete: !testPayment && complete,
      current: key === nextDelivery?.key,
      working: !closed && !testPayment && working,
      detail: testPayment ? 'Paused'
        : closed && !complete ? 'Closed'
        : status ? deliveryLabels[status] ?? 'Status unavailable'
        : ready ? 'Awaiting delivery status' : 'Up next',
      contact, showDetail: Boolean(status || closed || ready),
      timestamp: testPayment ? undefined : event?.delivered_at || event?.manual_sent_at || event?.failed_at || event?.accepted_at,
    })),
  ];
  const timelineStyle = { '--step-count': checkpoints.length } as CSSProperties;
  const contacts = delivery.filter(item => item.contact);
  const deliveryLabel = contacts.map(item => item.label).join(' and ');

  useEffect(() => {
    if (showSignIn) signInHeading.current?.focus();
  }, [showSignIn]);

  function viewOrder() {
    if (showSignIn) signInHeading.current?.focus();
    else if (tracking && orderDetails.current) {
      orderDetails.current.open = true;
      orderDetails.current.querySelector('summary')?.focus();
    } else onViewOrder();
  }

  function toggleMotion() {
    const paused = !motionPaused;
    setMotionPaused(paused);
    try { window.sessionStorage.setItem(motionPreferenceKey, paused ? '1' : '0'); } catch { /* Keep the preference for this view. */ }
  }

  const receiptFeedback = <>
    {capturedPayment && <p className="receipt-feedback" role="status">{receiptDownloadStarted && <>
      <Icon name="check" size={15} />Receipt download started.
    </>}</p>}
    {receiptError && <div className="receipt-error" role="alert">
      <p>{receiptError}</p>
      <button className="text-button" type="button" aria-label="Dismiss receipt error" onClick={onDismissReceiptError}><Icon name="close" /></button>
    </div>}
  </>;
  const signIn = showSignIn && <section className="journey-login" id="order-sign-in" aria-labelledby="order-sign-in-heading">
    <h2 id="order-sign-in-heading" ref={signInHeading} tabIndex={-1}>Sign in to view your order</h2>
    <p>Sign in to save this order to your account and see delivery updates.</p>
    <SignInForm />
  </section>;
  const statusFeedback = lastStatusCheck && <p className="status-feedback" role="status">
    Status checked at <time dateTime={lastStatusCheck}>{new Date(lastStatusCheck).toLocaleTimeString()}</time>
  </p>;
  const deliveryHelp = needsAttention && <Link className="text-button" to="/help#contact-support">
    Get delivery help<Icon name="arrow" size={17} />
  </Link>;

  if (!tracking) {
    const celebrate = paid && confirmed && !couponConfirmed && !testPayment && !closed;
    const awaitingDelivery = confirmed && !closed && !testPayment && !needsAttention && (preparing || pending.length > 0);
    const showContacts = !testPayment && !closed;
    const variant = testPayment ? 'test' : closed ? 'closed' : paid ? 'gift' : 'free';
    const arrival = sent ? (manuallySent ? 'has been sent.' : 'has arrived.') : 'is on its way.';
    const heading = testPayment ? 'Test payment confirmed.' : closed ?? (
      couponConfirmed ? 'Your gift is confirmed for ₹0.' : !confirmed ? confirmation
        : needsAttention ? 'Your gift is confirmed.'
        : <>{paid ? 'A little joy' : 'Your free gift'} <em>{arrival}</em></>
    );
    const subtitle = testPayment ? 'No money was charged for this test payment.'
      : closed ? order.product_title
      : needsAttention ? 'View your order for the latest delivery details.'
      : sent ? `${order.product_title} has been sent.`
      : inProgress ? `Follow the delivery of ${order.product_title} below.`
      : ready ? `${order.product_title} is ready for delivery.`
      : couponConfirmed ? 'Your coupon covered the full price. We’re preparing your gift.'
      : preparing ? `We’re preparing ${order.product_title} for delivery.`
      : 'We’ll prepare your gift once payment is confirmed.';
    const deliveryContents = paid ? 'your gift link and QR code (if included)' : 'your gift link';
    const updates = delivery.filter(item => !item.needsAttention).map(({ label, status, working }) => {
      if (status === 'delivered') return `${label} delivered.`;
      if (status === 'manually_sent') return `${label} message sent.`;
      if (status === 'accepted') return `${label} sent. We’re waiting for delivery confirmation.`;
      if (working) return `${label} delivery is in progress.`;
      return `${label} delivery is pending.`;
    }).join(' ');
    const deliveryMessage = closed ? 'Delivery is no longer active for this gift.'
      : testPayment ? 'Test payments don’t send a gift.'
      : !confirmed ? 'Delivery starts after payment is confirmed.'
      : !deliveryChannels ? 'Delivery updates will appear here.'
      : needsAttention ? updates || 'Please include your order reference when you contact us.'
      : sent ? `We sent ${deliveryContents} by ${deliveryChannels}.`
      : inProgress ? updates
      : `We’ll send ${deliveryContents} by ${deliveryChannels}.`;

    return <div className="checkout-success-page" data-motion-paused={motionPaused || undefined}>
      <header className="checkout-success-intro" data-variant={variant}>
        {awaitingDelivery && <span className="delivery-glow" aria-hidden="true" />}
        <div className="confirmation-status">
          <div className="confirmation-mark-row" key={order.id}>
            <span className="confirmation-mark" data-celebrate={celebrate} aria-hidden="true">
              <Icon name={testPayment || closed ? 'lock' : !paid ? 'gift' : confirmed ? 'check' : 'clock'} size={28} />
              {celebrate && <span className="success-sparks"><span /><span /><span /><span /><span /><span /></span>}
            </span>
            {celebrate && <PaymentConfirmationSound orderId={order.id} />}
          </div>
          {!testPayment && <span>{confirmation}</span>}
        </div>
        <h1 id="screen-heading" tabIndex={-1}>{heading}</h1>
        <p className="confirmation-subtitle">
          {preparing && <span className="activity-dot" aria-hidden="true" />}{subtitle}
        </p>
        <div className="confirmation-actions">
          <button type="button" className="primary-button" disabled={busy} onClick={viewOrder}
            aria-expanded={!signedIn ? showSignIn : undefined} aria-controls={showSignIn ? 'order-sign-in' : undefined}>
            View your order<Icon name="arrow" size={18} />
          </button>
          {capturedPayment && <button type="button" className="text-button" onClick={onDownloadReceipt}
            disabled={receiptBusy} aria-busy={receiptBusy}>
            <Icon name="download" size={18} />{receiptBusy ? 'Preparing your receipt…' : 'Download receipt'}
          </button>}
        </div>
        {receiptFeedback}
      </header>
      {signIn}
      <section className="gift-progress" aria-labelledby="progress-heading">
        <div className="gift-progress-heading">
          <div>
            <h2 id="progress-heading">{closed ? 'Delivery status'
              : testPayment ? 'Gift delivery is paused.'
              : issues.length === 1 ? `${issues[0].label} delivery needs attention.`
              : needsAttention ? 'Delivery needs attention.'
              : sent ? 'Your gift has been sent.'
              : !paid ? 'Here’s what happens next.'
              : 'The surprise is one step closer.'}</h2>
            <p>{deliveryMessage}</p>
            {awaitingDelivery && <p className="delivery-reassurance">You can close this page while we take care of delivery.</p>}
          </div>
          {!testPayment && <div className="progress-tools">
            {deliveryHelp || <p className="progress-status" role="status">
              <Icon name={closed ? 'lock' : sent ? 'check' : 'clock'} size={19} />{statusLabel}
            </p>}
            {awaitingDelivery && <button type="button" className="text-button motion-toggle" onClick={toggleMotion}>
              {motionPaused ? 'Resume motion' : 'Pause motion'}
            </button>}
          </div>}
        </div>
        {!testPayment && <ol className="gift-progress-timeline" style={timelineStyle} role="list" aria-label="Gift progress" aria-live="polite">
          {checkpoints.map(({ label, icon, complete, current, working, detail, contact, showDetail }) =>
            <li key={label} className={complete ? 'is-complete' : current ? 'is-current' : undefined}
              aria-current={current ? 'step' : undefined} data-working={working || undefined}>
              <span className="gift-checkpoint-marker" aria-hidden="true">
                <span className="checkpoint-icon"><Icon name={complete ? 'check' : icon} size={20} /></span>
              </span>
              <div className="gift-checkpoint-copy">
                <p className="checkpoint-label">{label}</p>
                {showContacts && contact && <p className="checkpoint-contact">{contact}</p>}
                <p className={showDetail ? 'checkpoint-detail' : 'sr-only'}>{detail}</p>
              </div>
            </li>)}
        </ol>}
        {statusFeedback}
      </section>
    </div>;
  }

  return <div className="success-page">
    <header className="success-intro">
      <span className="success-mark"><Icon name="check" size={22} /></span>
      <p className="eyebrow">Order tracking</p>
      <h1 id="screen-heading" tabIndex={-1}>Track your gift.</h1>
      <p className="success-subtitle">{testPayment ? 'No money was charged for this test payment.'
        : deliveryChannels ? `See the latest status for ${deliveryChannels} delivery.` : 'See the latest updates for your gift.'}</p>
    </header>

    <section className="progress-card" aria-labelledby="progress-heading">
      <div className="progress-heading">
        <div>
          <p className="eyebrow">Order progress</p>
          <h2 id="progress-heading">{testPayment ? 'Gift delivery is paused.' : 'From your heart, to theirs.'}</h2>
        </div>
        <div className="progress-badge" role="status">
          <Icon name={closed || testPayment ? 'lock' : needsAttention ? 'help' : sent ? 'check' : 'clock'} size={17} />{statusLabel}
        </div>
      </div>
      <ol className="progress-timeline" style={timelineStyle} role="list" aria-label="Gift progress" aria-live="polite">
        {checkpoints.map(({ label, complete, current, detail, timestamp }, index) =>
          <li key={label} className={complete ? 'is-complete' : current ? 'is-current' : undefined}
            aria-current={current ? 'step' : undefined}>
            <span className="checkpoint-marker" aria-hidden="true">{complete ? <Icon name="check" size={17} /> : current ? <span /> : index + 1}</span>
            <div className="checkpoint-copy">
              <p>{label}</p>
              <p className="checkpoint-detail">{detail}</p>
              {timestamp && <time dateTime={timestamp}>{new Date(timestamp).toLocaleString()}</time>}
            </div>
          </li>)}
      </ol>
      {deliveryHelp}
      {statusFeedback}
    </section>

    <div className="success-bottom">
      {!testPayment && contacts.length > 0 && <div className="delivery-summary">
        <span className="delivery-icon"><Icon name={contacts.length === 1 && contacts[0].label === 'WhatsApp' ? 'whatsapp' : 'mail'} size={22} /></span>
        <div>
          <p>{deliveryLabel} delivery · {paid ? 'Gift link and QR code for eligible paid gifts' : 'Gift link only'}</p>
          <ul className="delivery-contacts" aria-label="Delivery contacts" role="list">
            {contacts.map(({ label, contact }) => <li key={label}><span className="sr-only">{label} </span>{contact}</li>)}
          </ul>
        </div>
      </div>}
      <div className="success-actions">
        <button type="button" className="primary-button" disabled={busy} onClick={viewOrder}>
          View your order<Icon name="arrow" size={18} />
        </button>
        {capturedPayment && <button type="button" className="secondary-button" onClick={onDownloadReceipt} disabled={receiptBusy} aria-busy={receiptBusy}>
          {receiptBusy ? 'Preparing your receipt…' : 'Download receipt'}<Icon name="download" size={18} />
        </button>}
      </div>
    </div>
    {receiptFeedback}
    {signIn}
    <details className="order-details" ref={orderDetails} open>
      <summary><Icon name="gift" size={18} /><span>Order details</span><Icon name="chevron" size={17} /></summary>
      <dl>
        <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
        <div><dt>Gift</dt><dd>{order.product_title}</dd></div>
        {order.coupon && <>
          <div><dt>Original price</dt><dd>{formatMoney(order.coupon.original_amount_minor, order.coupon.currency)}</dd></div>
          <div><dt>Discount ({order.coupon.code})</dt><dd>−{formatMoney(order.coupon.discount_minor, order.coupon.currency)}</dd></div>
        </>}
        {couponConfirmed && <div><dt>Order total</dt><dd>₹0</dd></div>}
        {paid && confirmed && !couponConfirmed && <>
          <div><dt>{testPayment ? 'Test amount' : 'Amount paid'}</dt><dd>{formatMoney(capturedPayment?.amount_minor ?? order.amount_minor, capturedPayment?.currency ?? order.currency)}</dd></div>
          <div><dt>Payment</dt><dd>{testPayment ? 'Test payment' : 'Confirmed'}</dd></div>
        </>}
        {!paid && <div><dt>Order type</dt><dd>Free gift</dd></div>}
      </dl>
      <button type="button" className="text-button refresh-button" onClick={onRefreshOrder} disabled={busy} aria-busy={busy}>
        {busy ? 'Checking order status…' : 'Refresh order status'}<Icon name="rotate" size={16} />
      </button>
    </details>
    {!signedIn && !showSignIn && <div className="account-invitation">
      <button type="button" className="text-button" disabled={busy} onClick={viewOrder}>Log in to view your order<Icon name="arrow" size={16} /></button>
    </div>}
  </div>;
}
