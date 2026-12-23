import type { BackendProduct, Catalog } from './backend';

export function deliveryFor(product: BackendProduct, capabilities: Catalog['capabilities']) {
  const paid = product.kind === 'paid';
  const months = product.hosting_months ?? 6;
  const unit = months === 1 ? 'month' : 'months';
  const duration = paid ? `${months} ${unit}` : '24 hours';
  const period = paid ? `${months} calendar ${unit}` : duration;
  const email = capabilities.delivery_channels?.email;
  const whatsapp = paid && capabilities.delivery_channels?.whatsapp;
  const channel = [whatsapp && 'WhatsApp', email && 'email'].filter(Boolean).join(' or ');
  const contact = whatsapp && email ? 'Choose WhatsApp or email for delivery'
    : whatsapp ? 'Enter your WhatsApp number' : 'Enter your email address';
  const enabled = capabilities.artifacts_enabled === true && Boolean(channel);
  const canOrder = enabled && (paid
    ? capabilities.payments_enabled && capabilities.payments_mode === 'live'
    : capabilities.free_claims_enabled);
  const ready = paid ? 'Usually ready within 15 minutes of confirmed payment' : 'Sign in to confirm. A daily free-gift limit applies.';
  return { paid, duration, period, channel, contact, enabled, canOrder, ready };
}
