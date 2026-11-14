import { useState } from 'react';
import { Field } from './PersonalisationStep';
import { gifts, formatPrice, type Draft } from './samples';
import { Icon } from './icons';
import type { Route, Session } from './state';

export function DeliveryStep({ draft, onChange, errors, locked }: { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean }) {
  const patch = (change: Partial<Draft['delivery']>) => onChange({ ...draft, delivery: { ...draft.delivery, ...change } });
  const d = draft.delivery;
  return <div className="delivery-fields">
    <section className="form-section">
      <div className="channel-list">
        <label className={`channel-option ${d.emailEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.emailEnabled} disabled={locked} onChange={e => patch({ emailEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="mail" size={24} /></span><span><strong>Email</strong><small>A little something lovely in your inbox</small></span><span className="channel-check">{d.emailEnabled && <Icon name="check" size={14} />}</span></label>
        {d.emailEnabled && <div className="channel-field"><Field label="Your delivery email" name="email" errors={errors}><input id="email" type="email" autoComplete="email" value={d.email} placeholder="you@example.com" disabled={locked} onChange={e => patch({ email: e.target.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'error-email' : undefined} /></Field></div>}
        <label className={`channel-option ${d.whatsappEnabled ? 'selected' : ''}`}><input type="checkbox" checked={d.whatsappEnabled} disabled={locked} onChange={e => patch({ whatsappEnabled: e.target.checked })} /><span className="channel-icon"><Icon name="whatsapp" size={25} /></span><span><strong>WhatsApp</strong><small>Your gift, right in your messages</small></span><span className="channel-check">{d.whatsappEnabled && <Icon name="check" size={14} />}</span></label>
        {d.whatsappEnabled && <div className="channel-field"><Field label="Your WhatsApp number" name="whatsapp" errors={errors} hint="Include your country code, for example +91."><input id="whatsapp" type="tel" autoComplete="tel" value={d.whatsapp} placeholder="+91 98765 43210" disabled={locked} onChange={e => patch({ whatsapp: e.target.value })} aria-invalid={Boolean(errors.whatsapp)} aria-describedby={errors.whatsapp ? 'error-whatsapp' : undefined} /></Field><p className="channel-note"><Icon name="clock" size={16} />Our team sends WhatsApp gifts manually after preparation.</p></div>}
      </div>
      {errors.delivery && <p className="field-error" role="alert">{errors.delivery}</p>}
    </section>
    <div className="privacy-line"><Icon name="lock" size={17} /><p>These should be your own contact details. They aren’t shown inside the gift.</p></div>
  </div>;
}

export function PaymentStep({ session, edit }: { session: Session; edit: (route: Route) => void }) {
  const d = session.draft, gift = gifts.find(g => g.key === d.giftKey)!;
  const [letterOpen, setLetterOpen] = useState(false);
  return <div className="payment-review">
    <section className="review-section"><div className="review-section-heading"><span className="review-number">1</span><h2>Your personalisation</h2><button type="button" className="text-button" onClick={() => edit('personalisation')}>{session.locked ? 'View' : 'Edit'}<Icon name="chevron" size={14} /></button></div>
      <div className="review-section-body"><p className="review-gift-name">{gift.title}</p>{d.recipient && <p>For <strong>{d.recipient}</strong>{d.sender && <> · From <strong>{d.sender}</strong></>}</p>}<div className="review-details">{gift.photoCount > 0 && <span><Icon name="image" size={15} />{d.photos.filter(Boolean).length} photo memories</span>}{d.message && <span><Icon name="mail" size={15} />Your personal letter</span>}{d.promises.some(Boolean) && d.giftKey === 'promises-i-made' && <span>Five personal promises</span>}{d.musicNames.length > 0 && <span><Icon name="music" size={15} />{d.musicNames.length} song{d.musicNames.length > 1 ? 's' : ''}</span>}{d.pin && <span><Icon name="lock" size={15} />PIN added</span>}</div>{d.message && <><button type="button" className="quiet-button" aria-expanded={letterOpen} onClick={() => setLetterOpen(!letterOpen)}>{letterOpen ? 'Close letter' : 'Read your letter'}<Icon name="chevron" size={14} /></button>{letterOpen && <div className="review-letter">{d.message}</div>}</>}</div>
    </section>
    <section className="review-section"><div className="review-section-heading"><span className="review-number">2</span><h2>Your delivery details</h2><button type="button" className="text-button" onClick={() => edit('delivery')}>{session.locked ? 'View' : 'Edit'}<Icon name="chevron" size={14} /></button></div><div className="review-section-body delivery-summary">{d.delivery.emailEnabled && <p><Icon name="mail" size={19} /><span>{d.delivery.email}</span></p>}{d.delivery.whatsappEnabled && <p><Icon name="whatsapp" size={19} /><span>{d.delivery.whatsapp}</span></p>}<small>Delivered to you, ready to share.</small></div></section>
    <section className="price-section"><h2>A little gift. A lasting feeling.</h2><div className="price-line"><span>{gift.title}</span><span>{d.kind === 'free' ? 'Free' : formatPrice(gift.price)}</span></div><div className="price-line subdued"><span>{d.kind === 'free' ? '24 hours' : '6 months'} of hosting</span><span>Included</span></div><div className="price-total"><strong>{d.kind === 'free' ? 'Total' : 'Total to pay'}</strong><strong>{formatPrice(d.kind === 'free' ? 0 : gift.price)}</strong></div><p className="field-hint">Hosting starts when your gift is released.</p></section>
    {session.payment === 'pending' ? <div className="notice pending-notice" role="status"><span className="spinner" /><div><strong>Your payment is awaiting confirmation.</strong><p>Your gift is saved. Check its status before trying another payment.</p></div></div> : session.payment === 'failed' ? <div className="notice error-notice" role="status"><Icon name="shield" /><div><strong>That payment didn’t go through.</strong><p>Your finalised gift is safe. You can try payment again.</p></div></div> : null}
    {!session.locked && <p className="field-hint">Personalisation becomes final when you {d.kind === 'free' ? 'confirm your gift' : 'place this order'}.</p>}
    <div className="privacy-line"><Icon name="shield" size={18} /><p>{d.kind === 'free' ? 'No payment needed. Your free-gift allowance is checked when you confirm.' : 'Secure payment is the final step. Your gift is prepared after payment is confirmed.'}</p></div>
  </div>;
}

export function Receipt({ session }: { session: Session }) {
  const gift = gifts.find(g => g.key === session.draft.giftKey)!;
  function download() {
    const contents = ['FOREVER LINK — SAMPLE RECEIPT', 'PLAYGROUND ONLY — NO PAYMENT WAS COLLECTED', '', `Order: ${session.reference}`, `Gift: ${gift.title}`, `Sample amount: ${formatPrice(gift.price)}`, `Status: Simulated payment confirmed`, `Date: ${new Date(session.createdAt).toLocaleString('en-IN')}`].join('\n');
    const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${session.reference}-sample-receipt.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <details className="receipt"><summary><Icon name="download" size={18} /><span>View & download receipt</span><Icon name="chevron" size={17} /></summary><div className="receipt-inner"><div><span>Order reference</span><strong>{session.reference}</strong></div><div><span>Gift</span><strong>{gift.title}</strong></div><div><span>Sample amount</span><strong>{formatPrice(gift.price)}</strong></div><div><span>Payment</span><strong>Simulated · Confirmed</strong></div><button type="button" className="text-button" onClick={download}><Icon name="download" size={16} />Download sample receipt</button></div></details>;
}
