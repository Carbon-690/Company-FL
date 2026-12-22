import { backendRequest, type BackendRequestOptions, type PaymentSummary } from './backend';

type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type CheckoutOptions = {
  key: string; order_id: string; amount: number; currency: string; name: string;
  image: string; theme: { color: string };
  description: string; prefill: { email?: string }; handler: (result: RazorpayResult) => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window { Razorpay?: new (options: CheckoutOptions) => { open: () => void; on: (event: string, handler: () => void) => void } }
}

export type PaymentMode = 'test' | 'live';
export type PaymentResult = { payment: PaymentSummary | null; mode: PaymentMode; pending?: boolean };
export type CheckoutSurfaceHandoff = () => (() => void) | void;
type BeginResult = PaymentResult & { key_id?: string; checkout_name?: string };
export class CheckoutInterrupted extends Error {
  constructor(public readonly reason: 'dismissed' | 'attempt_failed') {
    super(reason === 'dismissed' ? 'Checkout closed. Refresh payment status before trying again.' : 'A payment attempt did not complete. Refresh payment status before trying again.');
    this.name = 'CheckoutInterrupted';
  }
}

let checkoutScript: Promise<void> | undefined;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (checkoutScript) return checkoutScript;
  checkoutScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (message: string) => { window.clearTimeout(timeout); script.remove(); reject(new Error(message)); };
    const timeout = window.setTimeout(() => fail('Checkout could not load. Please try again.'), 15_000);
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.async = true;
    script.onload = () => { window.clearTimeout(timeout); if (window.Razorpay) resolve(); else fail('Checkout could not load. Please try again.'); };
    script.onerror = () => fail('Checkout could not connect. Please try again.');
    document.head.append(script);
  }).catch(failure => { checkoutScript = undefined; throw failure; });
  return checkoutScript;
}

function checkedResult(result: PaymentResult, orderId: string, mode: PaymentMode) {
  if (!['test', 'live'].includes(result.mode) || result.mode !== mode || (result.payment && (result.payment.provider_mode !== mode || result.payment.order_id !== orderId))) {
    throw new Error('Checkout could not be verified for this order. Refresh payment status before trying again.');
  }
  return result;
}

export async function refreshPayment(orderId: string, mode: PaymentMode, requestOptions?: BackendRequestOptions): Promise<PaymentResult> {
  return checkedResult(await backendRequest<PaymentResult>('payments.status', { order_id: orderId }, requestOptions), orderId, mode);
}

export async function payForOrder(orderId: string, mode: PaymentMode, description: string, email?: string, onStage?: (stage: 'opening' | 'confirming') => void, handOffSurface?: CheckoutSurfaceHandoff, requestOptions?: BackendRequestOptions): Promise<PaymentResult> {
  const begin = await backendRequest<BeginResult>('payments.begin', { order_id: orderId }, requestOptions);
  checkedResult(begin, orderId, mode);
  const { payment, key_id, checkout_name } = begin;
  if (!payment) throw new Error('Checkout is not available for this order.');
  if (payment.status === 'captured') return begin;
  if (begin.pending || payment.status === 'authorized' || ['creating', 'unknown'].includes(payment.setup_state || '')) return { ...begin, pending: true };
  if (payment.setup_state !== 'ready' || !payment.provider_order_id || !key_id || !new RegExp(`^rzp_${mode}_[A-Za-z0-9]+$`).test(key_id)) throw new Error('Checkout could not be verified for this order. Refresh payment status before trying again.');
  onStage?.('opening');
  await loadCheckout();
  let restoreSurface: (() => void) | undefined;
  try { return await new Promise<PaymentResult>((resolve, reject) => {
    let confirming = false, failedAttempt = false;
    const checkout = new window.Razorpay!({
      key: key_id, order_id: payment.provider_order_id!, amount: payment.amount_minor,
      currency: payment.currency, name: checkout_name || 'Forever Link', description, prefill: { email },
      image: new URL('/android-chrome-192x192.png', window.location.origin).href,
      theme: { color: '#8c3050' },
      handler: result => {
        if (confirming) return;
        confirming = true; onStage?.('confirming');
        void backendRequest<PaymentResult>('payments.verify', { order_id: orderId, ...result }, requestOptions)
          .then(verified => resolve(checkedResult(verified, orderId, mode))).catch(reject);
      },
      modal: { ondismiss: () => { if (!confirming) reject(new CheckoutInterrupted(failedAttempt ? 'attempt_failed' : 'dismissed')); } },
    });
    // Razorpay lets the customer retry a failed attempt within the same modal.
    // That attempt does not settle the order while checkout can still succeed.
    checkout.on('payment.failed', () => { failedAttempt = true; });
    const restore = handOffSurface?.();
    if (typeof restore === 'function') restoreSurface = restore;
    checkout.open();
  }); } finally { restoreSurface?.(); }
}
