import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { OrderSummary } from '../app/lib/backend.ts';
import { orderDeliveryState } from '../app/lib/order-delivery-state.ts';

const paidAt = Date.parse('2026-11-15T08:00:00Z');
const order = (changes: Partial<OrderSummary> = {}): OrderSummary => ({
  id: 'order', reference: '100090', product_id: 'gift', product_title: 'Melody Secret',
  kind: 'paid', status: 'PAYMENT_PENDING', fulfilment_status: 'submitted', amount_minor: 100,
  currency: 'INR', created_at: new Date(paidAt).toISOString(), paid_at: null, ready_at: null,
  delivered_at: null, expires_at: null, role: 'purchaser_owner', ...changes,
});

test('unfinished personalisation and submitted but unpaid checkout both remain drafts', () => {
  for (const fulfilment_status of ['draft', 'submitted']) assert.equal(orderDeliveryState(order({ fulfilment_status }), paidAt).stage, 'draft');
});

test('verified payment prepares for three minutes then delivers for two minutes', () => {
  const paid = order({ paid_at: new Date(paidAt).toISOString() });
  assert.equal(orderDeliveryState(paid, paidAt).stage, 'preparing');
  assert.equal(orderDeliveryState(paid, paidAt + 179999).stage, 'preparing');
  assert.equal(orderDeliveryState(paid, paidAt + 180000).stage, 'delivering');
  assert.equal(orderDeliveryState(paid, paidAt + 299999).stage, 'delivering');
  assert.equal(orderDeliveryState(paid, paidAt + 300000).stage, 'delayed');
});

test('every selected channel must finish before the order is delivered', () => {
  const paid = order({ paid_at: new Date(paidAt).toISOString(), delivered_at: new Date(paidAt + 300000).toISOString(),
    delivery: { email: 'buyer@example.invalid', whatsapp: '+919876543210' },
    delivery_status: [{ channel: 'email', status: 'delivered' }, { channel: 'whatsapp', status: 'awaiting_manual_delivery' }] });
  assert.equal(orderDeliveryState(paid, paidAt + 300001).stage, 'delayed');
  paid.delivery_status![1].status = 'manually_sent';
  assert.equal(orderDeliveryState(paid, paidAt + 300001).stage, 'delivered');
  paid.delivery_status = [{ channel: 'email', status: 'delivered' }];
  assert.notEqual(orderDeliveryState(paid, paidAt + 300001).stage, 'delivered');
});

test('provider failure explains the delay and never becomes delivered just from elapsed time', () => {
  const failed = order({ paid_at: new Date(paidAt).toISOString(), delivery_status: [{ channel: 'email', status: 'failed' }] });
  assert.equal(orderDeliveryState(failed, paidAt + 200000).stage, 'delayed');
  assert.match(orderDeliveryState(failed, paidAt + 999999).helper, /technical problem on our side/i);
});

test('test payments are never represented as a real completed gift or deletable draft', () => {
  const testOrder = order({ payment_mode: 'test' });
  assert.equal(orderDeliveryState(testOrder, paidAt, true).stage, 'test');
});

test('a zero-total coupon starts delivery from order confirmation without a captured payment', () => {
  const confirmed = order({ amount_minor: 0, coupon_confirmed_at: new Date(paidAt).toISOString() });
  assert.equal(orderDeliveryState(confirmed, paidAt + 179999).stage, 'preparing');
  assert.match(orderDeliveryState(confirmed, paidAt + 180000).helper, /after order confirmation/i);
  assert.equal(orderDeliveryState(confirmed, paidAt + 300000).stage, 'delayed');
});

test('an active coupon checkout awaits payment without entering delivery', () => {
  assert.equal(orderDeliveryState(order({ coupon_state: 'pending' }), paidAt).stage, 'payment');
});

test('old expired gifts without delivery receipts explain hosting closure rather than a new technical delay', () => {
  assert.equal(orderDeliveryState(order({ paid_at: new Date(paidAt).toISOString(), content_deleted_at: '2026-11-01T08:00:00Z' }), paidAt).stage, 'closed');
});

test('saved delivery receipts remain authoritative when channel details are unavailable', () => {
  const delivered = order({ paid_at: new Date(paidAt).toISOString(), delivered_at: new Date(paidAt + 300000).toISOString(),
    delivery: { email: 'buyer@example.invalid' }, delivery_status: [] });
  assert.equal(orderDeliveryState(delivered, paidAt + 300001).stage, 'delivered');
});

test('manual sends complete the workflow without claiming a provider delivery receipt', () => {
  const sent = order({ paid_at: new Date(paidAt).toISOString(), delivery: { whatsapp: '+919876543210' },
    delivery_status: [{ channel: 'whatsapp', status: 'manually_sent' }] });
  const state = orderDeliveryState(sent, paidAt + 300001);
  assert.equal(state.stage, 'delivered');
  assert.equal(state.label, 'Sent');
  assert.equal(state.helper, 'Your gift has been sent to all selected contacts.');
});
