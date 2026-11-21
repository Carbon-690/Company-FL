import { LoadingIndicator } from '../LoadingSkeleton';
import { useState } from 'react';
import { Field } from './PersonalisationStep';
import { gifts, type Draft, type DeliveryAvailability } from './model';
import { formatMoney, type BackendProduct } from '../../lib/backend';
import { Icon } from './icons';

export function DeliveryStep({ draft, onChange, errors, locked, availability }: { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean; availability: DeliveryAvailability }) {
  const patch = (change: Partial<Draft['delivery']>) => onChange({ ...draft, delivery: { ...draft.delivery, ...change } });
  const d = draft.delivery;
  return <div className="delivery-fields">
    <section className="form-section">
      <div className="channel-list">
        {availability.email && <><label className={`channel-option ${d.emailEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.emailEnabled} disabled={locked} onChange={e => patch({ emailEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="mail" size={24} /></span><span><strong>Email</strong><small>A little something lovely in your inbox</small></span><span className="channel-check">{d.emailEnabled && <Icon name="check" size={14} />}</span></label>
        {d.emailEnabled && <div className="channel-field"><Field label="Your delivery email" name="email" errors={errors}><input id="email" type="email" maxLength={254} autoComplete="email" value={d.email} placeholder="you@example.com" disabled={locked} onChange={e => patch({ email: e.target.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'error-email' : undefined} /></Field></div>}
        </>}{availability.whatsapp && <><label className={`channel-option ${d.whatsappEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.whatsappEnabled} disabled={locked} onChange={e => patch({ whatsappEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="whatsapp" size={25} /></span><span><strong>WhatsApp</strong><small>Your gift, right in your messages</small></span><span className="channel-check">{d.whatsappEnabled && <Icon name="check" size={14} />}</span></label>
        {d.whatsappEnabled && <div className="channel-field"><Field label="Your WhatsApp number" name="whatsapp" errors={errors} hint="Include your country code, for example +91."><input id="whatsapp" type="tel" maxLength={32} autoComplete="tel" value={d.whatsapp} placeholder="+91 98765 43210" disabled={locked} onChange={e => patch({ whatsapp: e.target.value })} aria-invalid={Boolean(errors.whatsapp)} aria-describedby={errors.whatsapp ? 'error-whatsapp' : undefined} /></Field><p className="channel-note"><Icon name="clock" size={16} />Our team sends WhatsApp gifts manually after preparation.</p></div>}
        </>}{!availability.email && !availability.whatsapp && <p className="notice" role="status">Gift delivery is temporarily unavailable. Please try again later.</p>}
      </div>
      {errors.delivery && <p className="field-error" role="alert">{errors.delivery}</p>}
    </section>
    <div className="privacy-line"><Icon name="lock" size={17} /><p>These should be your own contact details. They aren’t shown inside the gift.</p></div>
  </div>;
}

export function PaymentStep({ draft: d, product, locked, paymentState, edit }: { draft: Draft; product: BackendProduct; locked: boolean; paymentState: 'idle' | 'pending' | 'failed' | 'paid'; edit: (step: 'personalisation' | 'delivery') => void }) {
  const gift = gifts.find(g => g.key === d.giftKey)!;
  const [letterOpen, setLetterOpen] = useState(false);
  const words = d.giftKey === 'night-sky-love' ? d.story : d.message;
  const wordsLabel = d.giftKey === 'night-sky-love' ? 'story' : 'letter';
  const specialDates = d.specialDates?.filter(Boolean).length || 0;
  return <div className="payment-review">
    <section className="review-section"><div className="review-section-heading"><span className="review-number">1</span><h2>Your personalisation</h2><button type="button" className="text-button" onClick={() => edit('personalisation')}>{locked ? 'View' : 'Edit'}<Icon name="chevron" size={14} /></button></div>
      <div className="review-section-body"><p className="review-gift-name">{product.title}</p>{d.recipient && <p>For <strong>{d.recipient}</strong>{d.sender && <> · From <strong>{d.sender}</strong></>}</p>}<div className="review-details">{gift.photoCount > 0 && <span><Icon name="image" size={15} />{d.photos.filter(Boolean).length} photo memories</span>}{words && <span><Icon name="mail" size={15} />{d.giftKey === 'night-sky-love' ? 'Our Story' : 'Your personal letter'}</span>}{specialDates > 0 && <span>{specialDates} special {specialDates === 1 ? 'date' : 'dates'}</span>}{d.promises.some(Boolean) && d.giftKey === 'promises-i-made' && <span>Five personal promises</span>}{d.musicIds.filter(Boolean).length > 0 && <span><Icon name="music" size={15} />{d.musicIds.filter(Boolean).length} song{d.musicIds.filter(Boolean).length > 1 ? 's' : ''}</span>}{d.pin && <span><Icon name="lock" size={15} />PIN added</span>}</div>{words && <><button type="button" className="quiet-button" aria-expanded={letterOpen} onClick={() => setLetterOpen(!letterOpen)}>{letterOpen ? `Close ${wordsLabel}` : `Read your ${wordsLabel}`}<Icon name="chevron" size={14} /></button>{letterOpen && <div className="review-letter">{words}</div>}</>}</div>
    </section>
    <section className="review-section"><div className="review-section-heading"><span className="review-number">2</span><h2>Your delivery details</h2><button type="button" className="text-button" onClick={() => edit('delivery')}>{locked ? 'View' : 'Edit'}<Icon name="chevron" size={14} /></button></div><div className="review-section-body delivery-summary">{d.delivery.emailEnabled && <p><Icon name="mail" size={19} /><span>{d.delivery.email}</span></p>}{d.delivery.whatsappEnabled && <p><Icon name="whatsapp" size={19} /><span>{d.delivery.whatsapp}</span></p>}<small>Delivered to you, ready to share.</small></div></section>
    <section className="price-section"><h2>A little gift. A lasting feeling.</h2><div className="price-line"><span>{product.title}</span><span>{d.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)}</span></div><div className="price-line subdued"><span>{d.kind === 'free' ? '24 hours' : `${product.hosting_months || 6} months`} of hosting</span><span>Included</span></div><div className="price-total"><strong>{d.kind === 'free' ? 'Total' : 'Total to pay'}</strong><strong>{formatMoney(d.kind === 'free' ? 0 : product.price_minor, product.currency)}</strong></div><p className="field-hint">Hosting starts when your gift is released.</p></section>
    {paymentState === 'pending' ? <div className="notice pending-notice" role="status"><div><strong><LoadingIndicator>Your payment is awaiting confirmation.</LoadingIndicator></strong><p>Your gift is saved. Check its status before trying another payment.</p></div></div> : paymentState === 'failed' ? <div className="notice error-notice" role="status"><Icon name="shield" /><div><strong>That payment didn’t go through.</strong><p>Your finalised gift is safe. You can try payment again.</p></div></div> : null}
    {!locked && <p className="field-hint">Personalisation becomes final when you {d.kind === 'free' ? 'confirm your gift' : 'place this order'}.</p>}
    <div className="privacy-line"><Icon name="shield" size={18} /><p>{d.kind === 'free' ? 'No payment needed. Your free-gift allowance is checked when you confirm.' : 'Secure payment is the final step. Your gift is prepared after payment is confirmed.'}</p></div>
  </div>;
}
