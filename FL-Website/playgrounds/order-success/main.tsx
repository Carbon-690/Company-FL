import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from '../../app/components/personalisation/icons';
import type { OrderSummary, PaymentSummary } from '../../app/lib/backend';
import { SuccessPage } from './SuccessPage';
import './success.css';

const params = new URLSearchParams(window.location.search);
const free = params.get('order') === 'free';
const test = params.get('order') === 'test';
const sessionKey = `order-success:${free ? 'free' : test ? 'test' : 'paid'}`;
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
  const url = new URL(window.location.href);
  url.searchParams.set('view', view);
  url.hash = '';
  return url.href;
}

const previewTitles = new Map([
  ['gifts', 'Sample gift collection'],
  ['help', 'Sample help page'],
]);

function Playground() {
  const [journey, setJourney] = useState(readJourney);
  const [trackingRequested, setTrackingRequested] = useState(() => window.location.hash === '#tracking');
  const [signInOpen, setSignInOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptDownloadStarted, setReceiptDownloadStarted] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const signedIn = journey.signedIn === true;
  const tracking = signedIn && trackingRequested;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(sessionKey, JSON.stringify(journey));
    } catch {
      // Browser storage is optional for the local simulation.
    }
  }, [journey]);

  useEffect(() => {
    function syncView() {
      setTrackingRequested(window.location.hash === '#tracking');
    }
    window.addEventListener('hashchange', syncView);
    return () => window.removeEventListener('hashchange', syncView);
  }, []);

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

  function openTracking() {
    if (window.location.hash !== '#tracking') window.history.pushState(null, '', '#tracking');
    setTrackingRequested(true);
  }

  function confirmSignIn() {
    setJourney(current => ({ ...current, signedIn: true }));
    setSignInOpen(false);
    openTracking();
  }

  function startAnother() {
    setJourney({ confirmedAt: new Date().toISOString() });
    setSignInOpen(false);
    setReceiptDownloadStarted(false);
    setReceiptError('');
    setTrackingRequested(false);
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
    <a className="text-button" href={`${window.location.pathname}${free ? '?order=free' : test ? '?order=test' : ''}`}>Back to confirmation</a>
  </main>;

  return <div className="personalisation-journey">
    <nav className="stepper" aria-label="Checkout steps">
      <ol role="list">{['Personalisation', 'Delivery', free ? 'Confirm gift' : 'Payment'].map(label =>
        <li key={label}>
          <span className="step-circle"><Icon name="check" size={16} /></span>
          <span>{label}<span className="visually-hidden"> completed</span></span>
        </li>)}</ol>
    </nav>
    <SuccessPage order={order} payment={payment} tracking={tracking} signedIn={signedIn}
      showSignIn={!signedIn && (signInOpen || trackingRequested)}
      receiptBusy={receiptBusy} receiptDownloadStarted={receiptDownloadStarted} receiptError={receiptError} lastStatusCheck={journey.checkedAt}
      onRefreshOrder={refreshOrder} onDownloadReceipt={downloadReceipt} onDismissReceiptError={() => setReceiptError('')}
      onSignIn={() => setSignInOpen(true)} onConfirmSignIn={confirmSignIn} onViewOrder={openTracking}
    />
    <footer className="journey-footer">
      <div className="journey-links">
        {tracking && <a className="text-button" href="#success">Back to confirmation</a>}
        <button type="button" className="text-button" disabled={receiptBusy} onClick={startAnother}>Create another gift</button>
        <a className="text-button" href={previewHref('gifts')}>Explore more gifts</a>
        <button type="button" className="text-button" aria-expanded={helpOpen} onClick={() => setHelpOpen(!helpOpen)}>Help with your gift</button>
      </div>
      {helpOpen && <aside className="help-panel" aria-labelledby="help-heading">
        <h2 id="help-heading">Help with your gift</h2>
        <p>Sign in to see your order details and check each delivery. This playground uses sample orders and contacts.</p>
        <a className="text-button" href={previewHref('help')}>Get help with your gift</a>
      </aside>}
    </footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<Playground />);
