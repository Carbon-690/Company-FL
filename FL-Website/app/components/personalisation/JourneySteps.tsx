import { hasGiftEditor } from '../../lib/personalization';
import { localGiftCheckoutEnabled } from '../LocalGiftCheckout';
import { LoadingIndicator } from '../LoadingSkeleton';
import type { ReactNode } from 'react';
import { ErrorText, Field } from './PersonalisationStep';
import type { Draft, DeliveryAvailability } from './model';
import { formatMoney, type BackendProduct, type CouponQuote } from '../../lib/backend';
import { coverSources } from '../../lib/cover-sources';
import { whatsAppNumberHint } from '../../lib/whatsapp-number';
import { Icon } from './icons';

export function DeliveryStep({ draft, onChange, errors, locked, availability }: { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean; availability: DeliveryAvailability }) {
  const patch = (change: Partial<Draft['delivery']>) => onChange({ ...draft, delivery: { ...draft.delivery, ...change } });
  const d = draft.delivery;
  const canChooseDelivery = availability.email || availability.whatsapp;
  const methodError = canChooseDelivery ? errors.delivery : undefined;
  return <div className="delivery-fields">
    <section className="form-section">
      {canChooseDelivery && <p className="section-description">We’ll send it to you to share</p>}
      <div className="channel-list" role="group" aria-label="Delivery methods" tabIndex={methodError ? -1 : undefined}
        aria-invalid={Boolean(methodError)} aria-describedby={methodError ? 'error-delivery' : undefined}>
        {availability.email && <><label className={`channel-option ${d.emailEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.emailEnabled} disabled={locked} onChange={e => patch({ emailEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="mail" size={24} /></span><span><strong>Email</strong><small>A little something lovely in your inbox</small></span><span className="channel-check">{d.emailEnabled && <Icon name="check" size={14} />}</span></label>
        {d.emailEnabled && <div className="channel-field"><Field label="Your delivery email" name="email" errors={errors}><input id="email" type="email" maxLength={254} autoComplete="email" value={d.email} placeholder="you@example.com" disabled={locked} onChange={e => patch({ email: e.target.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'error-email' : undefined} /></Field></div>}
        </>}{availability.whatsapp && <><label className={`channel-option ${d.whatsappEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.whatsappEnabled} disabled={locked} onChange={e => patch({ whatsappEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="whatsapp" size={25} /></span><span><strong>WhatsApp</strong><small>Your gift, right in your messages</small></span><span className="channel-check">{d.whatsappEnabled && <Icon name="check" size={14} />}</span></label>
        {d.whatsappEnabled && <div className="channel-field"><Field label="Your WhatsApp number" name="whatsapp" errors={errors} hint={whatsAppNumberHint}><input id="whatsapp" type="tel" maxLength={32} autoComplete="tel" value={d.whatsapp} placeholder="98765 43210" disabled={locked} onChange={e => patch({ whatsapp: e.target.value })} aria-invalid={Boolean(errors.whatsapp)} /></Field></div>}
        </>}{!canChooseDelivery && <p className="notice" role="status">Gift delivery is temporarily unavailable. Please try again later.</p>}
      </div>
      <ErrorText field="delivery" message={methodError} />
    </section>
    <div className="privacy-line"><Icon name="lock" size={17} /><p>These should be your own contact details. They aren’t shown inside the gift.</p></div>
  </div>;
}

export function PaymentStep({ draft: d, product, locked, paymentState, coupon, couponNeedsSignIn, couponControls, action }: {
  draft: Draft; product: BackendProduct; locked: boolean; paymentState: 'idle' | 'pending' | 'failed' | 'paid';
  coupon?: CouponQuote; couponNeedsSignIn?: boolean; couponControls?: ReactNode; action?: ReactNode;
}) {
  const artwork = coverSources(product.cover_image?.url || product.image_url, product.cover_image, '(max-width: 760px) 64px, 76px');
  const simulated = localGiftCheckoutEnabled && hasGiftEditor(product.template_key) && product.id === 'local-' + product.template_key;
  const noPayment = d.kind === 'free' || coupon?.amount_minor === 0;
  const months = product.hosting_months || 6;
  const hosting = d.kind === 'free' ? '24 hours' : `${months} ${months === 1 ? 'month' : 'months'}`;
  const amount = d.kind === 'free' ? 0 : coupon?.amount_minor ?? product.price_minor;

  return <section className="payment-card" aria-label="Order summary">
    <div className="payment-product">
      {artwork && <img className="payment-thumbnail" {...artwork} alt="" width="76" height="76" decoding="async" />}
      <div className="payment-product-copy">
        <h2>{product.title}</h2>
        <p className="payment-hosting">{hosting} of hosting included</p>
        <p className="payment-hosting-note">Starts when your gift is released.</p>
      </div>
    </div>
    {couponControls}
    <dl className="payment-totals" aria-label="Price breakdown">
      <div className="payment-total">
        <dt>{couponNeedsSignIn ? 'Estimated total' : coupon ? 'Final Price' : 'Total'}</dt>
        <dd>{coupon ? <span className="payment-discounted-total">
          <s><span className="sr-only">Original price </span>{formatMoney(coupon.original_amount_minor, coupon.currency)}</s>
          <span>{formatMoney(amount, coupon.currency)}</span>
        </span> : formatMoney(amount, product.currency)}</dd>
      </div>
    </dl>
    {paymentState === 'pending' ? <div className="notice pending-notice" role="status"><div><strong><LoadingIndicator>Your payment is awaiting confirmation.</LoadingIndicator></strong><p>Your gift is saved. Check its status before trying another payment.</p></div></div> : paymentState === 'failed' ? <div className="notice error-notice" role="status"><Icon name="shield" /><div><strong>That payment didn’t go through.</strong><p>Your finalised gift is safe. You can try payment again.</p></div></div> : null}
    {action && <div className="payment-actions">
      {!locked && !couponNeedsSignIn && <p className="payment-finality" id="payment-finality">Personalisation is final once you {noPayment ? 'confirm your gift' : 'continue to payment'}.</p>}
      {action}
      {!couponNeedsSignIn && <p className="payment-assurance" id="payment-assurance">{simulated ? 'Local test only. No money will be charged.' : d.kind === 'free' ? 'No payment needed. Your free-gift allowance is checked when you confirm.' : noPayment ? 'Your coupon covers the full price.' : 'Secure payment via Razorpay'}</p>}
    </div>}
  </section>;
}
