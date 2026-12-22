import type { OrderSummary } from './backend';

export const deliveryLabels: Record<string, string> = {
  queued: 'Queued', pending: 'Queued', prepared: 'Preparing message', running: 'Preparing message',
  sending: 'Sending', accepted: 'Sent, awaiting delivery confirmation', delivered: 'Delivered',
  failed: 'Needs attention', uncertain: 'Provider outcome needs review', cancelled: 'Cancelled',
  awaiting_consent: 'Recipient opt-in needed', blocked_opt_in: 'Recipient opt-in needed',
  awaiting_configuration: 'Delivery setup needed', blocked: 'Needs attention',
  awaiting_manual_delivery: 'Awaiting delivery', manually_sent: 'Sent',
};

export type OrderDeliveryStage = 'draft' | 'payment' | 'preparing' | 'delivering' | 'delivered' | 'delayed' | 'closed' | 'test';
export type OrderDeliveryState = { stage: OrderDeliveryStage; label: string; helper: string; tone: 'draft' | 'progress' | 'ready' | 'archived' | 'delayed' };

export function orderDeliveryState(order: OrderSummary, paymentCaptured = false): OrderDeliveryState {
  const lifecycle = `${order.status} ${order.fulfilment_status || ''}`.toLowerCase();
  if (/cancel|refund/.test(lifecycle)) return { stage: 'closed', label: /refund/.test(lifecycle) ? 'Refunded' : 'Cancelled', helper: 'Open your order for details.', tone: 'archived' };
  const captured = Boolean(order.paid_at || paymentCaptured);
  const couponConfirmed = Boolean(order.coupon_confirmed_at);
  if (order.payment_mode === 'test' && captured) return { stage: 'test', label: 'Test payment confirmed', helper: 'No real money was charged. Gift delivery has not started.', tone: 'progress' };
  const channels = order.delivery_status || [];
  const selected = (['email', 'whatsapp'] as const).filter(channel => order.delivery?.[channel]);
  const completed = channels.length ? selected.length ? selected.every(channel => channels.some(item => item.channel === channel && ['delivered', 'manually_sent'].includes(item.status)))
    : channels.every(item => ['delivered', 'manually_sent'].includes(item.status)) : Boolean(order.delivered_at);
  if (completed) return channels.some(item => item.status === 'manually_sent')
    ? { stage: 'delivered', label: 'Sent', helper: 'Your gift has been sent to all selected contacts.', tone: 'ready' }
    : { stage: 'delivered', label: 'Delivered', helper: 'Your gift has been delivered.', tone: 'ready' };
  if (order.content_deleted_at || order.released_at && order.hosting_active === false || /expired|archived/.test(lifecycle)) {
    return { stage: 'closed', label: 'Hosting ended', helper: 'Gift viewing has ended. Your order reference remains available for support.', tone: 'archived' };
  }
  if (!captured && !couponConfirmed && !order.released_at && (order.kind !== 'free' || !order.personalization_locked_at)) {
    if (order.coupon_state === 'open' || order.coupon_state === 'pending' || order.coupon_state === 'needs_attention' || order.coupon_state === 'confirmed') {
      return { stage: 'payment', label: 'Coupon checkout', helper: 'Open your order to check your checkout status.', tone: 'progress' };
    }
    return { stage: 'draft', label: 'Draft', helper: 'Your gift is saved. Continue when you’re ready.', tone: 'draft' };
  }
  const delayed = { stage: 'delayed', label: 'Delivery delayed', helper: 'Delivery is delayed due to a technical problem on our side.', tone: 'delayed' } as const;
  if (channels.some(item => ['failed', 'uncertain', 'blocked', 'awaiting_configuration'].includes(item.status))) return delayed;
  if (channels.some(item => item.status === 'awaiting_manual_delivery')) {
    return { stage: 'delivering', label: 'WhatsApp pending', helper: 'Your gift is ready and waiting to be sent on WhatsApp.', tone: 'progress' };
  }
  if (order.released_at || order.ready_at || channels.some(item => item.job_id || ['prepared', 'running', 'sending', 'accepted', 'delivered', 'manually_sent'].includes(item.status))) {
    return { stage: 'delivering', label: 'Delivering', helper: 'Your gift is ready. Check delivery status for updates.', tone: 'progress' };
  }
  return { stage: 'preparing', label: 'Preparing', helper: 'We’re preparing your gift for delivery.', tone: 'progress' };
}
