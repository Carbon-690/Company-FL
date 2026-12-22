import { useState } from 'react';
import { formatMoney, statusLabel, type AccountRecords } from '../lib/backend';
import { RecordStatus } from './AccountStationery';
import { TopicIcon } from './HelpArtwork';
import { InkArrow } from './StorefrontArtwork';
import styles from './PaymentHistory.module.css';

const states = {
  replaced: ['Replaced', 'archived', 'You switched to coupon checkout. See the order for the current total.'],
  captured: ['Paid', 'ready', 'Payment confirmed. Check the order for delivery updates.'],
  authorized: ['Awaiting confirmation', 'progress', 'The payment is authorised. Wait for confirmation before trying again.'],
  created: ['Started', 'progress', 'Checkout started. Payment has not been confirmed.'],
  failed: ['Failed', 'delayed', 'This payment attempt failed. Check the order before trying again.'],
  refunded: ['Refunded', 'archived', 'A refund was recorded for this payment.'],
} as const;

function paymentState(status: string) {
  const key = status.toLowerCase();
  return Object.hasOwn(states, key) ? states[key as keyof typeof states]
    : [statusLabel(status), 'archived', 'Contact support if you have a question about this payment.'] as const;
}

export function PaymentHistory({ data, onViewOrder }: { data: AccountRecords; onViewOrder: (id: string) => void }) {
  const [filter, setFilter] = useState('');
  const payments = data.payments.map(payment => payment.purpose === 'superseded_purchase'
    ? { ...payment, purpose: 'purchase', status: 'replaced' } : payment);
  const statuses = [...new Set(payments.map(payment => payment.status))];
  const rows = filter && statuses.includes(filter) ? payments.filter(p => p.status === filter) : payments;
  if (!data.payments.length) return <section className={styles.empty} aria-label="Your payments">
    <TopicIcon topic="payments" /><h2>No payments recorded yet.</h2><p>Your payment history will appear here when you use checkout.</p>
  </section>;

  return <section className={styles.receipts} aria-label="Your payments">
    <header>
      <h2><TopicIcon topic="payments" />Payment history</h2>
      {statuses.length > 1 && <select value={filter} aria-label="Filter by payment status" onChange={e => setFilter(e.target.value)}>
        <option value="">All statuses</option>
        {statuses.map(status => <option value={status} key={status}>{paymentState(status)[0]}</option>)}
      </select>}
    </header>
    {data.payments.some(payment => payment.provider_mode === 'test') && <p className={styles.test}>
      <strong>Test mode</strong> · No real money was charged for test payments. They do not release a gift or start hosting.
    </p>}
    {rows.map(payment => {
      const order = data.orders.find(item => item.id === payment.order_id);
      const [label, tone, explanation] = paymentState(payment.status);
      const date = payment.created_at && !Number.isNaN(Date.parse(payment.created_at)) ? new Date(payment.created_at) : null;
      const test = payment.provider_mode === 'test';
      return <details className={styles.record} key={payment.id}>
        <summary>
          <span className={styles.day}>{date ? <time dateTime={payment.created_at}>{date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time> : 'Date unavailable'}</span>
          <span className={styles.gift}>
            <strong>{order?.product_title || statusLabel(payment.purpose)}</strong>
            {order && <span>Order #{order.reference} · {statusLabel(payment.purpose)}</span>}
          </span>
          <span className={styles.outcome}>
            <RecordStatus tone={tone}>{test ? 'Test · ' + statusLabel(payment.status) : label}</RecordStatus>
          </span>
          <strong className={styles.amount}>{formatMoney(payment.amount_minor, payment.currency)}</strong>
          <svg className={styles.chevron} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="m3 7 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </summary>
        <div className={styles.details}>
          <div>
            <p>{test ? 'Test transaction. No real money was charged.' : explanation}</p>
            {payment.receipt_reference && <p>Receipt · {payment.receipt_reference}</p>}
          </div>
          {order && <button type="button" onClick={() => onViewOrder(order.id)}>View order <InkArrow /></button>}
        </div>
      </details>;
    })}
  </section>;
}
