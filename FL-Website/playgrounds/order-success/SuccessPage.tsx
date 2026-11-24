import { useEffect, useRef } from 'react';
import { Icon } from '../../app/components/personalisation/icons';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../../app/lib/backend';

const deliveryLabels: Record<string, string> = {
  queued: 'Queued', pending: 'Queued', prepared: 'Preparing message', running: 'Preparing message',
  sending: 'Sending', accepted: 'Sent; awaiting delivery confirmation', delivered: 'Delivered',
  failed: 'Needs attention', uncertain: 'Provider outcome needs review', cancelled: 'Cancelled',
  awaiting_consent: 'Recipient opt-in needed', blocked_opt_in: 'Recipient opt-in needed',
  awaiting_configuration: 'Delivery setup needed', blocked: 'Needs attention',
  awaiting_manual_delivery: 'Awaiting manual WhatsApp delivery', manually_sent: 'Sent manually',
};

type Checkpoint = {
  label: string;
  complete?: boolean;
  current?: boolean;
  detail: string;
  timestamp?: string | null;
};

type SuccessPageProps = {
  order: OrderSummary;
  payment: PaymentSummary | null;
  tracking: boolean;
  signedIn: boolean;
  showSignIn: boolean;
  receiptBusy: boolean;
  receiptDownloadStarted: boolean;
  receiptError: string;
  lastStatusCheck: string | undefined;
  onRefreshOrder: () => void;
  onDownloadReceipt: () => void;
  onDismissReceiptError: () => void;
  onSignIn: () => void;
  onConfirmSignIn: () => void;
  onViewOrder: () => void;
};

export function SuccessPage({
  order, payment, tracking, signedIn, showSignIn, receiptBusy, receiptDownloadStarted, receiptError, lastStatusCheck,
  onRefreshOrder, onDownloadReceipt, onDismissReceiptError, onSignIn, onConfirmSignIn, onViewOrder,
}: SuccessPageProps) {
  const orderDetails = useRef<HTMLDetailsElement>(null);
  const signInHeading = useRef<HTMLHeadingElement>(null);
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
  const status = closed ?? (testPayment ? 'Delivery paused'
    : delivered ? 'Delivered'
    : emailDelivered && whatsapp?.status === 'manually_sent' ? 'Sent to both contacts'
    : ready ? 'Ready for delivery' : 'Currently preparing');
  const confirmation = paid ? (testPayment ? 'Test payment confirmed' : paymentConfirmed ? 'Payment confirmed' : 'Order confirmed')
    : 'Gift confirmed';
  const heading = tracking ? 'Track your gift.'
    : testPayment ? 'Test payment confirmed.'
    : paid ? confirmation : 'Your free gift is confirmed.';
  const eyebrow = tracking ? 'Order tracking' : testPayment ? 'Test mode' : paid ? null : 'Free gift';
  const subtitle = testPayment ? 'No money was charged for this test payment.'
    : tracking ? 'See the latest status for email and WhatsApp delivery.'
    : 'No need to do anything else — we’ll take it from here.';
  const checkpoints: Checkpoint[] = [
    { label: confirmation, complete: !paid || paymentConfirmed, detail: !paid || paymentConfirmed ? 'Completed' : 'Pending' },
    { label: 'Preparing your gift', complete: ready, current: preparing,
      detail: testPayment ? 'Paused' : ready ? 'Completed' : preparing ? 'In progress' : 'Closed' },
    ...(['email', 'whatsapp'] as const).map(channel => {
      const delivery = channels.find(item => item.channel === channel);
      return {
        label: channel === 'email' ? 'Email delivery' : 'WhatsApp delivery',
        complete: !testPayment && (delivery?.status === 'delivered' || delivery?.status === 'manually_sent'),
        detail: testPayment ? 'Paused' : delivery ? deliveryLabels[delivery.status] ?? 'Status unavailable' : closed ? 'Closed' : 'Up next',
        timestamp: testPayment ? undefined : delivery?.delivered_at ?? delivery?.manual_sent_at,
      };
    }),
  ];

  useEffect(() => {
    if (showSignIn) signInHeading.current?.focus();
    if (tracking) orderDetails.current?.querySelector('summary')?.focus();
  }, [showSignIn, tracking]);

  function viewOrder() {
    if (!signedIn) {
      if (showSignIn) signInHeading.current?.focus();
      else onSignIn();
    } else if (tracking && orderDetails.current) {
      orderDetails.current.open = true;
      orderDetails.current.querySelector('summary')?.focus();
    } else {
      onViewOrder();
    }
  }

  return <main className="success-page">
    <header className="success-intro">
      <span className="success-mark"><Icon name="check" size={22} /></span>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{heading}</h1>
      <p className="success-subtitle">{subtitle}</p>
    </header>

    <section className="progress-card" aria-labelledby="progress-heading">
      <div className="progress-heading">
        <div>
          <p className="eyebrow">Order progress</p>
          <h2 id="progress-heading">{testPayment ? 'Gift delivery is paused.' : 'From your heart, to theirs.'}</h2>
        </div>
        <div className="progress-badge" role="status">
          <Icon name={closed || testPayment ? 'lock' : delivered ? 'check' : 'clock'} size={17} />{status}
        </div>
      </div>
      {(!testPayment || tracking) && <ol className="progress-timeline" role="list" aria-label="Gift progress" aria-live="polite">
        {checkpoints.map(({ label, complete, current, detail, timestamp }, index) =>
          <li key={label} className={complete ? 'is-complete' : current ? 'is-current' : undefined}
            aria-current={current ? 'step' : undefined}>
            <span className="checkpoint-marker" aria-hidden="true">{complete ? <Icon name="check" size={17} /> : current ? <span /> : index + 1}</span>
            <div className="checkpoint-copy">
              <p>{label}</p>
              <p className="checkpoint-detail">{detail}</p>
              {tracking && timestamp && <time dateTime={timestamp}>{new Date(timestamp).toLocaleString()}</time>}
            </div>
          </li>)}
      </ol>}
      {lastStatusCheck && <p className="status-feedback" role="status">
        Status checked at <time dateTime={lastStatusCheck}>{new Date(lastStatusCheck).toLocaleTimeString()}</time>
      </p>}
    </section>

    <div className="success-bottom">
      {!testPayment && (order.delivery?.email || order.delivery?.whatsapp) && <div className="delivery-summary">
        <span className="delivery-icon"><Icon name="mail" size={22} /></span>
        <div>
          <p>Email and WhatsApp delivery · {paid ? 'Gift link and QR code' : 'Gift link only'}</p>
          <ul className="delivery-contacts" aria-label="Delivery contacts" role="list">
            {order.delivery.email && <li><span className="visually-hidden">Email </span>{order.delivery.email}</li>}
            {order.delivery.whatsapp && <li><span className="visually-hidden">WhatsApp </span>{order.delivery.whatsapp}</li>}
          </ul>
        </div>
      </div>}
      <div className="success-actions">
        <button type="button" className="primary-button" onClick={viewOrder}>
          View your order<Icon name="arrow" size={18} />
        </button>
        {hasReceipt && <button type="button" className="secondary-button" onClick={onDownloadReceipt} disabled={receiptBusy} aria-busy={receiptBusy}>
          {receiptBusy ? 'Preparing your receipt…' : 'Download receipt'}<Icon name="download" size={18} />
        </button>}
      </div>
    </div>
    {hasReceipt && <p className="receipt-feedback" role="status">{receiptDownloadStarted && <>
      <Icon name="check" size={15} />Receipt download started.
    </>}</p>}
    {receiptError && <div className="receipt-error" role="alert">
      <p>{receiptError}</p>
      <button className="text-button" type="button" aria-label="Dismiss error" onClick={onDismissReceiptError}><Icon name="close" /></button>
    </div>}

    {showSignIn && <section className="journey-login" aria-labelledby="order-sign-in-heading">
      <h2 id="order-sign-in-heading" ref={signInHeading} tabIndex={-1}>Sign in to view your order</h2>
      <p>Sign-in is simulated in this playground.</p>
      <button type="button" className="primary-button" onClick={onConfirmSignIn}>Continue as sample buyer</button>
    </section>}
    {tracking && <details className="order-details" ref={orderDetails} open>
      <summary><Icon name="gift" size={18} /><span>Order details</span><Icon name="chevron" size={17} /></summary>
      <dl>
        <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
        <div><dt>Gift</dt><dd>{order.product_title}</dd></div>
        {hasReceipt && <>
          <div><dt>{testPayment ? 'Test amount' : 'Amount paid'}</dt><dd>{formatMoney(payment.amount_minor, payment.currency)}</dd></div>
          <div><dt>Payment</dt><dd>{testPayment ? 'Test payment' : 'Confirmed'}</dd></div>
        </>}
        {!paid && <div><dt>Order type</dt><dd>Free gift</dd></div>}
      </dl>
      <button type="button" className="text-button refresh-button" onClick={onRefreshOrder}>
        Refresh order status<Icon name="rotate" size={16} />
      </button>
    </details>}
    {!signedIn && !showSignIn && <div className="account-invitation">
      <button type="button" className="text-button" onClick={viewOrder}>Log in to view your order<Icon name="arrow" size={16} /></button>
    </div>}
  </main>;
}
