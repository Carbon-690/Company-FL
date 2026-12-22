import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrderSummary, PaymentSummary } from '../../lib/backend';

// Both confirmation surfaces are keyed by order. Opening an existing order or
// saving a guest purchase must not start a second automatic PDF download.
export function useCheckoutReceipt(order: OrderSummary, payment: PaymentSummary | null, automatic: boolean) {
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false), attempted = useRef(false), mounted = useRef(false);
  const key = `foreverlink-receipt-auto-download-v1:${order.id}`;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const download = useCallback(async () => {
    if (inFlight.current || !payment) return;
    inFlight.current = true;
    setBusy(true); setError(''); setStarted(false);
    try {
      const { createOrderReceipt } = await import('../../lib/order-receipt.client');
      const { blob, filename } = await createOrderReceipt(order, payment);
      if (!mounted.current) return;
      const url = URL.createObjectURL(blob), anchor = document.createElement('a');
      anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStarted(true);
      try { window.localStorage.setItem(key, '1'); } catch { /* Manual download still works. */ }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : 'Could not prepare your receipt. Please try again.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [order, payment, key]);

  useEffect(() => {
    if (!automatic || !payment || attempted.current) return;
    attempted.current = true;
    try { if (window.localStorage.getItem(key) === '1') return; } catch { /* One attempt per view. */ }
    void download();
  }, [automatic, payment, key, download]);

  return { busy, started, error, download, dismiss: () => setError('') };
}
