import { useEffect, useRef } from 'react';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../../lib/backend';
import { deliveryLabels } from '../../lib/order-delivery-state';
import { SignInForm } from '../SignInForm';
import { Icon } from './icons';
import './checkout-confirmation.css';

const channels = [
  { key: 'email', label: 'Email' },
  { key: 'whatsapp', label: 'WhatsApp' },
] as const;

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
  complete?: boolean;
  current?: boolean;
  detail: string;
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
  const paid = order.kind === 'paid';
  const capturedPayment = paid && payment?.order_id === order.id && payment.status === 'captured' ? payment : null;
  const confirmed = !paid || Boolean(capturedPayment || order.paid_at);
  const testPayment = order.payment_mode === 'test' || payment?.provider_mode === 'test';
  const lifecycle = `${order.status} ${order.fulfilment_status || ''}`;
  const hostingEnded = order.released_at && order.hosting_active === false
    || order.expires_at && Date.parse(order.expires_at) <= Date.now();
  const closed = /refund/i.test(lifecycle) ? 'Order refunded'
    : /cancel/i.test(lifecycle) ? 'Order cancelled'
    : order.content_deleted_at ? 'Gift content removed'
    : hostingEnded ? 'Gift hosting ended' : null;
  const ready = !testPayment && Boolean(order.ready_at || order.released_at);
  const preparing = confirmed && !closed && !testPayment && !ready;

  const delivery = channels.map(({ key, label }) => {
    const event = order.delivery_status?.find(item => item.channel === key);
    // A closed job can still carry an earlier confirmed delivery outcome.
    const status = event?.delivered_at ? 'delivered' : event?.manual_sent_at ? 'manually_sent' : event?.status;
    return { label, status, event, contact: order.delivery?.[key] || event?.destination_masked };
  });
  const selected = delivery.filter(item => item.contact || item.status);
  const sent = selected.length > 0 && selected.every(item => item.status === 'delivered' || item.status === 'manually_sent');
  const manuallySent = selected.some(item => item.status === 'manually_sent');
  const needsAttention = selected.some(item => ['failed', 'uncertain', 'blocked', 'awaiting_configuration', 'awaiting_consent', 'blocked_opt_in', 'cancelled'].includes(item.status || ''));
  const statusLabel = closed ?? (testPayment ? 'Delivery paused'
    : sent ? (manuallySent ? (selected.length === 2 ? 'Sent to both contacts' : 'Sent') : 'Delivered')
    : needsAttention ? 'Delivery needs attention'
    : ready ? 'Ready for delivery'
    : preparing ? 'Currently preparing' : 'Awaiting confirmation');
  const confirmation = !paid ? 'Gift confirmed'
    : testPayment ? 'Test payment confirmed'
    : confirmed ? 'Payment confirmed' : 'Order received';
  const heading = tracking ? 'Track your gift.'
    : testPayment ? 'Test payment confirmed.'
    : paid ? confirmation : 'Your free gift is confirmed.';
  const subtitle = testPayment ? 'No money was charged for this test payment.'
    : tracking ? 'See the latest status for email and WhatsApp delivery.'
    : 'No need to do anything else. We’ll take it from here.';
  const checkpoints: Checkpoint[] = [
    { label: confirmation, complete: confirmed, detail: confirmed ? 'Completed' : 'Pending' },
    { label: 'Preparing your gift', complete: ready, current: preparing,
      detail: testPayment ? 'Paused' : ready ? 'Completed' : preparing ? 'In progress' : closed ? 'Closed' : 'Up next' },
    ...delivery.map(({ label, status, event, contact }) => ({
      label: `${label} delivery`,
      complete: !testPayment && (status === 'delivered' || status === 'manually_sent'),
      detail: testPayment ? 'Paused'
        : status ? deliveryLabels[status] ?? 'Status unavailable'
        : closed ? 'Closed' : !contact ? 'Not selected' : ready ? 'Awaiting delivery status' : 'Up next',
      timestamp: testPayment ? undefined : event?.delivered_at || event?.manual_sent_at || event?.failed_at || event?.accepted_at,
    })),
  ];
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

  return <div className="success-page">
    <header className="success-intro">
      <span className="success-mark"><Icon name="check" size={22} /></span>
      {(tracking || testPayment || !paid) && <p className="eyebrow">{tracking ? 'Order tracking' : testPayment ? 'Test mode' : 'Free gift'}</p>}
      <h1 id="screen-heading" tabIndex={-1}>{heading}</h1>
      <p className="success-subtitle">{subtitle}</p>
    </header>

    <section className="progress-card" aria-labelledby="progress-heading">
      <div className="progress-heading">
        <div>
          <p className="eyebrow">Order progress</p>
          <h2 id="progress-heading">{testPayment ? 'Gift delivery is paused.' : 'From your heart, to theirs.'}</h2>
        </div>
        <div className="progress-badge" role="status">
          <Icon name={closed || testPayment ? 'lock' : sent ? 'check' : 'clock'} size={17} />{statusLabel}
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
    {capturedPayment && <p className="receipt-feedback" role="status">{receiptDownloadStarted && <>
      <Icon name="check" size={15} />Receipt download started.
    </>}</p>}
    {receiptError && <div className="receipt-error" role="alert">
      <p>{receiptError}</p>
      <button className="text-button" type="button" aria-label="Dismiss receipt error" onClick={onDismissReceiptError}><Icon name="close" /></button>
    </div>}

    {showSignIn && <section className="journey-login" aria-labelledby="order-sign-in-heading">
      <h2 id="order-sign-in-heading" ref={signInHeading} tabIndex={-1}>Sign in to view your order</h2>
      <p>Sign in to save this order to your account and see delivery updates.</p>
      <SignInForm />
    </section>}
    {tracking && <details className="order-details" ref={orderDetails} open>
      <summary><Icon name="gift" size={18} /><span>Order details</span><Icon name="chevron" size={17} /></summary>
      <dl>
        <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
        <div><dt>Gift</dt><dd>{order.product_title}</dd></div>
        {paid && confirmed && <>
          <div><dt>{testPayment ? 'Test amount' : 'Amount paid'}</dt><dd>{formatMoney(capturedPayment?.amount_minor ?? order.amount_minor, capturedPayment?.currency ?? order.currency)}</dd></div>
          <div><dt>Payment</dt><dd>{testPayment ? 'Test payment' : 'Confirmed'}</dd></div>
        </>}
        {!paid && <div><dt>Order type</dt><dd>Free gift</dd></div>}
      </dl>
      <button type="button" className="text-button refresh-button" onClick={onRefreshOrder} disabled={busy} aria-busy={busy}>
        {busy ? 'Checking order status…' : 'Refresh order status'}<Icon name="rotate" size={16} />
      </button>
    </details>}
    {!signedIn && !showSignIn && <div className="account-invitation">
      <button type="button" className="text-button" disabled={busy} onClick={viewOrder}>Log in to view your order<Icon name="arrow" size={16} /></button>
    </div>}
  </div>;
}
