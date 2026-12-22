import { backendRequest, type OrderSummary, type PaymentSummary } from './backend';

// History selects a record. Only the account API can grant access to it.
export async function readPurchasedOrder(orderId: string, productId: string, userId: string) {
  const { order, payments } = await backendRequest<{ order: OrderSummary; payments: PaymentSummary[] }>(
    'orders.get', { order_id: orderId }, { expectedUserId: userId });
  if (order.id !== orderId || order.product_id !== productId || !['purchaser_owner', 'purchaser'].includes(order.role || '')) {
    throw new Error('Order not found or access denied.');
  }
  const purchases = payments.filter(item => item.order_id === orderId && item.purpose === 'purchase');
  return { order, payment: purchases.find(item => item.status === 'captured') ?? purchases[0] ?? null };
}
