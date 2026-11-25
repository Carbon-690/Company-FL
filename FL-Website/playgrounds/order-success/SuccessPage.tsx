import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../../app/components/personalisation/icons';
import type { OrderSummary, PaymentSummary } from '../../app/lib/backend';

const deliveryLabels: Record<string, string> = {
  queued: 'Queued', pending: 'Queued', prepared: 'Preparing message', running: 'Preparing message',
  sending: 'Sending', accepted: 'Sent; awaiting delivery confirmation', delivered: 'Delivered',
  failed: 'Needs attention', uncertain: 'Provider outcome needs review', cancelled: 'Cancelled',
  awaiting_consent: 'Recipient opt-in needed', blocked_opt_in: 'Recipient opt-in needed',
  awaiting_configuration: 'Delivery setup needed', blocked: 'Needs attention',
  awaiting_manual_delivery: 'Awaiting manual WhatsApp delivery', manually_sent: 'Sent manually',
};

const paymentSoundKey = 'order-success:payment-sound-played';
const motionPreferenceKey = 'order-success:motion-paused';

function playPaymentSound(audio: HTMLAudioElement, confirmedAt: string) {
  audio.volume = 0.65;
  void audio.play().then(() => {
    try {
      window.sessionStorage.setItem(paymentSoundKey, confirmedAt);
    } catch {
      // Playback is available even if session storage is blocked.
    }
  }).catch(() => {
    // Browsers may require the visitor to use the play button first.
  });
}

function PaymentConfirmationSound({ confirmedAt }: { confirmedAt: string }) {
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;

    let played = false;
    try {
      played = window.sessionStorage.getItem(paymentSoundKey) === confirmedAt;
    } catch {
      // Try playback when session storage is unavailable.
    }

    if (!played) playPaymentSound(player, confirmedAt);
    return () => player.pause();
  }, [confirmedAt]);

  function replay() {
    const player = audio.current;
    if (!player) return;
    player.currentTime = 0;
    playPaymentSound(player, confirmedAt);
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

type Checkpoint = {
  label: string;
  icon: IconName;
  complete?: boolean;
  current?: boolean;
  working?: boolean;
  detail: string;
  contact?: string | null;
  showDetail?: boolean;
};

type SuccessPageProps = {
  order: OrderSummary;
  payment: PaymentSummary | null;
  signedIn: boolean;
  showSignIn: boolean;
  receiptBusy: boolean;
  receiptDownloadStarted: boolean;
  receiptError: string;
  lastStatusCheck: string | undefined;
  onDownloadReceipt: () => void;
  onDismissReceiptError: () => void;
  onSignIn: () => void;
  onConfirmSignIn: () => void;
  onViewOrder: () => void;
};

export function SuccessPage({
  order, payment, signedIn, showSignIn, receiptBusy, receiptDownloadStarted, receiptError, lastStatusCheck,
  onDownloadReceipt, onDismissReceiptError, onSignIn, onConfirmSignIn, onViewOrder,
}: SuccessPageProps) {
  const signInHeading = useRef<HTMLHeadingElement>(null);
  const [motionPaused, setMotionPaused] = useState(() => {
    try {
      return window.sessionStorage.getItem(motionPreferenceKey) === '1';
    } catch {
      return false;
    }
  });
  const paid = order.kind === 'paid';
  const hasReceipt = paid && payment?.status === 'captured';
  const paymentConfirmed = hasReceipt || Boolean(order.paid_at);
  const testPayment = order.payment_mode === 'test' || payment?.provider_mode === 'test';
  const closed = order.content_deleted_at ? 'Gift content removed'
    : order.expires_at && Date.parse(order.expires_at) < Date.now() ? 'Gift hosting ended' : null;
  const ready = !testPayment && Boolean(order.released_at);
  const preparing = !closed && !testPayment && !ready;
  const channels = order.delivery_status ?? [];
  const emailDelivered = channels.some(item => item.channel === 'email' && item.status === 'delivered');
  const whatsapp = channels.find(item => item.channel === 'whatsapp');
  const delivered = emailDelivered && whatsapp?.status === 'delivered';
  const sentToBoth = delivered || (emailDelivered && whatsapp?.status === 'manually_sent');
  const awaitingDelivery = !closed && !testPayment && !sentToBoth;
  const status = closed ?? (testPayment ? 'Delivery paused'
    : delivered ? 'Delivered'
    : sentToBoth ? 'Sent to both contacts'
    : emailDelivered ? 'Email delivered'
    : ready ? 'Ready for delivery' : 'Preparing your gift');
  const confirmation = paid ? (testPayment ? 'Test payment confirmed' : paymentConfirmed ? 'Payment confirmed' : 'Order confirmed')
    : 'Gift confirmed';
  const variant = testPayment ? 'test' : closed ? 'closed' : paid ? 'gift' : 'free';
  const arrival = delivered ? 'has arrived.' : sentToBoth ? 'has been sent.' : 'is on its way.';
  const celebrate = paid && paymentConfirmed && !testPayment && !closed;
  const showContacts = !testPayment && !closed;
  const deliveryContents = paid ? 'your gift link and QR code' : 'your gift link';
  const deliveryMessage = closed ? 'Delivery is no longer active for this gift.'
    : testPayment ? 'Email and WhatsApp delivery are paused in test mode.'
    : sentToBoth ? `We sent ${deliveryContents} by email and WhatsApp.`
    : `We’ll send ${deliveryContents} by email and WhatsApp.`;
  const subtitle = testPayment ? 'No money was charged for this test payment.'
    : closed ? order.product_title
    : sentToBoth ? `Your ${order.product_title} gift has been sent.`
    : ready ? `Your ${order.product_title} gift is ready for delivery.`
    : `We’re preparing your ${order.product_title} gift for delivery.`;
  const confirmed = !paid || paymentConfirmed;
  const checkpoints: Checkpoint[] = [
    { label: confirmation, icon: 'clock', complete: confirmed, detail: confirmed ? 'Completed' : 'Pending' },
    { label: 'Gift preparation', icon: 'gift', complete: ready, current: preparing, working: preparing,
      detail: closed ? 'Closed' : testPayment ? 'Paused' : ready ? 'Ready' : 'In progress', showDetail: ready },
    ...(['email', 'whatsapp'] as const).map(channel => {
      const delivery = channels.find(item => item.channel === channel);
      const complete = !testPayment && (delivery?.status === 'delivered' || delivery?.status === 'manually_sent');
      return {
        label: channel === 'email' ? 'Email delivery' : 'WhatsApp delivery',
        icon: channel === 'email' ? 'mail' as const : 'whatsapp' as const,
        complete,
        current: !closed && ready && !complete && (channel === 'email' || emailDelivered),
        working: !closed && !testPayment && (delivery?.status === 'running' || delivery?.status === 'sending'),
        detail: testPayment ? 'Paused' : delivery ? deliveryLabels[delivery.status] ?? 'Status unavailable' : closed ? 'Closed' : 'Up next',
        contact: showContacts ? order.delivery?.[channel] : null,
        showDetail: Boolean(delivery) || testPayment || Boolean(closed),
      };
    }),
  ];

  useEffect(() => {
    if (showSignIn) signInHeading.current?.focus();
  }, [showSignIn]);

  function viewOrder() {
    if (!signedIn) {
      if (showSignIn) signInHeading.current?.focus();
      else onSignIn();
    } else {
      onViewOrder();
    }
  }

  function toggleMotion() {
    const paused = !motionPaused;
    setMotionPaused(paused);
    try {
      window.sessionStorage.setItem(motionPreferenceKey, paused ? '1' : '0');
    } catch {
      // Keep the preference in memory if browser storage is unavailable.
    }
  }

  return <main className="success-page" data-motion-paused={motionPaused || undefined}>
    <header className="success-intro" data-variant={variant}>
      {awaitingDelivery && <span className="delivery-glow" aria-hidden="true" />}
      <div className="confirmation-status">
        <div className="confirmation-mark-row" key={order.created_at}>
          <span className="success-mark" data-celebrate={celebrate} aria-hidden="true">
            <Icon name={testPayment ? 'lock' : variant === 'free' ? 'gift' : confirmed ? 'check' : 'clock'} size={28} />
            {celebrate && <span className="success-sparks"><span /><span /><span /><span /><span /><span /></span>}
          </span>
          {celebrate && <PaymentConfirmationSound confirmedAt={order.created_at} />}
        </div>
        {!testPayment && <span>{confirmation}</span>}
      </div>
      <h1>{testPayment ? 'Test payment confirmed.'
        : closed ? closed
        : <>{variant === 'free' ? 'Your free gift' : 'A little joy'} <em>{arrival}</em></>}</h1>
      <p className="success-subtitle">
        {preparing && <span className="activity-dot" aria-hidden="true" />}
        {subtitle}
      </p>
      <div className="success-actions">
        <button type="button" className="primary-button" onClick={viewOrder}
          aria-expanded={!signedIn ? showSignIn : undefined} aria-controls={showSignIn ? 'order-sign-in' : undefined}>
          View your order<Icon name="arrow" size={18} />
        </button>
        {hasReceipt && <button type="button" className="text-button receipt-button" onClick={onDownloadReceipt}
          disabled={receiptBusy} aria-busy={receiptBusy}>
          <Icon name="download" size={18} />{receiptBusy ? 'Preparing your receipt…' : 'Download receipt'}
        </button>}
      </div>
      {hasReceipt && <p className="receipt-feedback" role="status">{receiptDownloadStarted && <>
        <Icon name="check" size={15} />Receipt download started.
      </>}</p>}
      {receiptError && <div className="receipt-error" role="alert">
        <p>{receiptError}</p>
        <button className="text-button" type="button" aria-label="Dismiss error" onClick={onDismissReceiptError}><Icon name="close" /></button>
      </div>}
    </header>

    {showSignIn && <section className="journey-login" id="order-sign-in" aria-labelledby="order-sign-in-heading">
      <div>
        <h2 id="order-sign-in-heading" ref={signInHeading} tabIndex={-1}>Sign in to view your order</h2>
        <p>Sign-in is simulated in this playground.</p>
      </div>
      <button type="button" className="primary-button" onClick={onConfirmSignIn}>Continue as sample buyer</button>
    </section>}

    <section className="gift-progress" aria-labelledby="progress-heading">
      <div className="progress-heading">
        <div>
          <h2 id="progress-heading">{closed ? 'Delivery status'
            : testPayment ? 'Gift delivery is paused.'
            : sentToBoth ? 'Your gift has been sent.'
            : variant === 'free' ? 'Here’s what happens next.'
            : 'The surprise is one step closer.'}</h2>
          <p>{deliveryMessage}</p>
          {awaitingDelivery && <p className="delivery-reassurance">You can close this page while we take care of delivery.</p>}
        </div>
        {!testPayment && <div className="progress-tools">
          <p className="progress-status" role="status">
            <Icon name={closed ? 'lock' : sentToBoth ? 'check' : 'clock'} size={19} />{status}
          </p>
          {awaitingDelivery && <button type="button" className="text-button motion-toggle" onClick={toggleMotion}>
            {motionPaused ? 'Resume motion' : 'Pause motion'}
          </button>}
        </div>}
      </div>
      {!testPayment && <ol className="progress-timeline" role="list" aria-label="Gift progress" aria-live="polite">
        {checkpoints.map(({ label, icon, complete, current, working, detail, contact, showDetail }) =>
          <li key={label} className={complete ? 'is-complete' : current ? 'is-current' : undefined}
            aria-current={current ? 'step' : undefined} data-working={working || undefined}>
            <span className="checkpoint-marker" aria-hidden="true">
              <span className="checkpoint-icon"><Icon name={complete ? 'check' : icon} size={20} /></span>
            </span>
            <div className="checkpoint-copy">
              <p className="checkpoint-label">{label}</p>
              {contact && <p className="checkpoint-contact">{contact}</p>}
              <p className={showDetail ? 'checkpoint-detail' : 'visually-hidden'}>{detail}</p>
            </div>
          </li>)}
      </ol>}
      {lastStatusCheck && <p className="status-feedback" role="status">
        Status checked at <time dateTime={lastStatusCheck}>{new Date(lastStatusCheck).toLocaleTimeString()}</time>
      </p>}
    </section>
  </main>;
}
