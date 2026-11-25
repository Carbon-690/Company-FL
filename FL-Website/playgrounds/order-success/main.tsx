import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from '../../app/components/personalisation/icons';
import { formatMoney, type OrderSummary, type PaymentSummary } from '../../app/lib/backend';
import { SuccessPage } from './SuccessPage';
import './success.css';

const params = new URLSearchParams(window.location.search);
const free = params.get('order') === 'free';
const test = params.get('order') === 'test';
const sessionKey = `order-success:${free ? 'free' : test ? 'test' : 'paid'}`;
const signedInKey = 'order-success:signed-in';
const sampleQuery = free ? '?order=free' : test ? '?order=test' : '';
const confirmationHref = `/${sampleQuery}`;
const ordersHref = `/account${sampleQuery}#orders`;
const sampleContacts = { email: 'buyer@example.com', whatsapp: '+91 •••••• 1234' };

type SampleJourney = {
  confirmedAt: string;
  checkedAt?: string;
  preparedAt?: string;
  emailDeliveredAt?: string;
  whatsappDeliveredAt?: string;
  signedIn?: boolean;
};

function readJourney(): SampleJourney {
  try {
    const saved = window.sessionStorage.getItem(sessionKey);
    if (saved) {
      const journey: SampleJourney = JSON.parse(saved);
      if (journey?.confirmedAt) return journey;
    }
  } catch {
    // The preview still works in memory if browser storage is unavailable.
  }
  return { confirmedAt: new Date().toISOString() };
}

function previewHref(view: string) {
  const url = new URL(confirmationHref, window.location.origin);
  url.searchParams.set('view', view);
  return url.href;
}

function readSignedIn(journey: SampleJourney) {
  try {
    return window.sessionStorage.getItem(signedInKey) === '1' || journey.signedIn === true;
  } catch {
    return journey.signedIn === true;
  }
}

function isAccountPage() {
  return window.location.pathname === '/account';
}

const previewTitles = new Map([
  ['gifts', 'Sample gift collection'],
  ['help', 'Sample help page'],
]);

function Playground() {
  const [journey, setJourney] = useState(readJourney);
  const [signedIn, setSignedIn] = useState(() => readSignedIn(journey));
  const [accountOpen, setAccountOpen] = useState(isAccountPage);
  const [signInOpen, setSignInOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptDownloadStarted, setReceiptDownloadStarted] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const accountHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(sessionKey, JSON.stringify(journey));
    } catch {
      // Browser storage is optional for the local simulation.
    }
  }, [journey]);

  useEffect(() => {
    if (!signedIn) return;
    try {
      window.sessionStorage.setItem(signedInKey, '1');
    } catch {
      // The preview can still navigate while signed in for this page session.
    }
  }, [signedIn]);

  useEffect(() => {
    const syncPage = () => setAccountOpen(isAccountPage());
    window.addEventListener('popstate', syncPage);
    return () => window.removeEventListener('popstate', syncPage);
  }, []);

  useEffect(() => {
    document.title = accountOpen
      ? `${signedIn ? 'My orders' : 'Sign in'} — Forever Link playground`
      : 'Order success playground — Forever Link';
    if (accountOpen) accountHeading.current?.focus();
  }, [accountOpen, signedIn]);

  const order: OrderSummary = {
    id: 'sample-order',
    reference: 'FL-SAMPLE-001',
    product_id: 'sample-product',
    product_title: 'Valentine Edition',
    kind: free ? 'free' : 'paid',
    status: free ? 'submitted' : 'paid',
    amount_minor: free ? 0 : 12900,
    currency: 'INR',
    payment_mode: test ? 'test' : 'live',
    created_at: journey.confirmedAt,
    paid_at: free ? null : journey.confirmedAt,
    ready_at: journey.preparedAt ?? null,
    released_at: journey.preparedAt ?? null,
    delivered_at: journey.emailDeliveredAt && journey.whatsappDeliveredAt ? journey.whatsappDeliveredAt : null,
    expires_at: null,
    delivery: sampleContacts,
    delivery_status: journey.preparedAt ? [
      { channel: 'email', status: journey.emailDeliveredAt ? 'delivered' : 'queued',
        delivered_at: journey.emailDeliveredAt, destination_masked: 'b***@example.com' },
      { channel: 'whatsapp', status: journey.whatsappDeliveredAt ? 'delivered' : 'queued',
        delivered_at: journey.whatsappDeliveredAt, destination_masked: sampleContacts.whatsapp },
    ] : [],
  };
  const payment: PaymentSummary | null = free ? null : {
    id: 'sample-payment',
    order_id: order.id,
    amount_minor: 12900,
    currency: 'INR',
    status: 'captured',
    purpose: 'order',
    provider_mode: order.payment_mode,
    receipt_reference: test ? 'TEST-SAMPLE-001' : 'FL-RECEIPT-SAMPLE-001',
    captured_at: journey.confirmedAt,
  };

  function refreshOrder() {
    const checkedAt = new Date().toISOString();
    setJourney(current => {
      const next = { ...current, checkedAt };
      if (test) return next;

      if (!next.preparedAt) next.preparedAt = checkedAt;
      else if (!next.emailDeliveredAt) next.emailDeliveredAt = checkedAt;
      else if (!next.whatsappDeliveredAt) next.whatsappDeliveredAt = checkedAt;
      return next;
    });
  }

  function openOrders() {
    if (!isAccountPage()) window.history.pushState(null, '', ordersHref);
    setAccountOpen(true);
    window.scrollTo(0, 0);
  }

  function confirmSignIn() {
    setSignedIn(true);
    setSignInOpen(false);
    openOrders();
  }

  function startAnother() {
    setJourney({ confirmedAt: new Date().toISOString() });
    setSignInOpen(false);
    setReceiptDownloadStarted(false);
    setReceiptError('');
    window.history.replaceState(null, '', '#success');
    window.scrollTo(0, 0);
  }

  async function downloadReceipt() {
    if (!payment || receiptBusy) return;
    setReceiptBusy(true);
    setReceiptDownloadStarted(false);
    setReceiptError('');
    try {
      const { createOrderReceipt } = await import('../../app/lib/order-receipt.client');
      const { blob, filename } = await createOrderReceipt(order, payment);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setReceiptDownloadStarted(true);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (failure) {
      setReceiptError(failure instanceof Error ? failure.message : 'Your receipt could not be prepared. Please try again.');
    } finally {
      setReceiptBusy(false);
    }
  }

  const previewTitle = previewTitles.get(params.get('view') || '');
  if (previewTitle) return <main className="success-page placeholder-page">
    <h1>{previewTitle}</h1>
    <p>This is a placeholder for the screen that follows checkout.</p>
    <a className="text-button" href={confirmationHref}>Back to confirmation</a>
  </main>;

  return <div className="order-journey">
    <header className="journey-header">
      <div className="journey-header-bar">
        <span className="journey-wordmark">Forever Link<span aria-hidden="true">.</span></span>
        <button type="button" className="text-button" aria-expanded={helpOpen} aria-controls="gift-help"
          onClick={() => setHelpOpen(open => !open)}>
          <Icon name="help" size={17} />Help with your gift
        </button>
      </div>
      <aside id="gift-help" className="help-panel" aria-labelledby="help-heading" hidden={!helpOpen}>
        <h2 id="help-heading">Help with your gift</h2>
        <p>Sign in to see your order details and check each delivery. This playground uses sample orders and contacts.</p>
        <a className="text-button" href={previewHref('help')}>Get help with your gift<Icon name="arrow" size={16} /></a>
      </aside>
    </header>
    {accountOpen ? <main className="account-preview">
      <a className="text-button" href={confirmationHref}><Icon name="back" size={17} />Back to confirmation</a>
      <h1 tabIndex={-1} ref={accountHeading}>{signedIn ? 'My orders' : 'Sign in to view your orders'}</h1>
      {signedIn ? <article className="sample-order" aria-labelledby="sample-order-title">
        <div className="sample-order-heading">
          <div>
            <h2 id="sample-order-title">{order.product_title}</h2>
            <p>{order.reference} · {test ? 'Test payment' : payment ? formatMoney(payment.amount_minor, payment.currency) : 'Free gift'}</p>
          </div>
          <p role="status">{test ? 'Delivery paused'
            : order.delivered_at ? 'Delivered'
            : journey.emailDeliveredAt ? 'Email delivered'
            : order.released_at ? 'Ready for delivery'
            : 'Preparing your gift'}</p>
        </div>
        <button type="button" className="text-button" onClick={refreshOrder}>
          Refresh order status<Icon name="rotate" size={16} />
        </button>
        {journey.checkedAt && <p className="status-feedback" role="status">
          Status checked at <time dateTime={journey.checkedAt}>{new Date(journey.checkedAt).toLocaleTimeString()}</time>
        </p>}
      </article> : <div className="journey-login">
        <p>Sign-in is simulated in this playground.</p>
        <button type="button" className="primary-button" onClick={confirmSignIn}>Continue as sample buyer</button>
      </div>}
    </main> : <>
      <SuccessPage order={order} payment={payment} signedIn={signedIn}
        showSignIn={!signedIn && signInOpen}
        receiptBusy={receiptBusy} receiptDownloadStarted={receiptDownloadStarted} receiptError={receiptError} lastStatusCheck={journey.checkedAt}
        onDownloadReceipt={downloadReceipt} onDismissReceiptError={() => setReceiptError('')}
        onSignIn={() => setSignInOpen(true)} onConfirmSignIn={confirmSignIn} onViewOrder={openOrders}
      />
      <footer className="journey-footer">
        <button type="button" className="text-button" disabled={receiptBusy} onClick={startAnother}>Create another gift</button>
        <a className="text-button" href={previewHref('gifts')}>Explore more gifts<Icon name="arrow" size={16} /></a>
      </footer>
    </>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<Playground />);
