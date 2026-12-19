import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowIcon, CloseIcon } from './icons';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, type OrderSummary } from '../lib/backend';
import { useCatalog } from '../lib/useCatalog';
import { normalizeWhatsAppNumber, whatsAppNumberError, whatsAppNumberForInput } from '../lib/whatsapp-number';
import { SignInForm } from './SignInForm';
import { PersonalizationEditor } from './PersonalizationEditor';
import { OrderCheckout } from './OrderCheckout';
import styles from './GiftPersonalizer.module.css';

export function GiftPersonalizer({ title, giftId, onClose }: { title: string; giftId: string; onClose: () => void }) {
  const { user, profile, loading: authLoading } = useAuth();
  const { catalog, error: catalogError } = useCatalog();
  const product = catalog?.products.find(item => item.id === giftId);
  const whatsappAvailable = product?.kind !== 'free' && catalog?.capabilities.delivery_channels?.whatsapp !== false;
  const freeAdmissionOpen = product?.kind !== 'free' || catalog?.capabilities.free_claims_enabled !== false;
  const integratedV2 = product?.template_version === 2 && ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition', 'night-sky-love', 'our-evening'].includes(product.template_key);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeRef = useRef(false);
  const requestKey = useRef<string | null>(null);
  const id = useId();
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const whatsappDestination = whatsappAvailable ? normalizeWhatsAppNumber(whatsapp) : null;
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [contentLocked, setContentLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { setEmail(user?.email || ''); setWhatsapp(whatsAppNumberForInput(profile?.whatsapp_number)); }, [user?.id, profile?.whatsapp_number]);
  useEffect(() => {
    activeRef.current = true;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; dialog?.showModal();
    return () => { activeRef.current = false; dialog?.close(); document.body.style.overflow = previousOverflow; previousFocus?.focus({ preventScroll: true }); };
  }, []);
  function closePersonalizer() { activeRef.current = false; onClose(); }
  function handOffCheckout() {
    const dialog = dialogRef.current;
    if (!activeRef.current || !dialog?.open || !dialog.matches(':modal')) return;
    const scrollTop = dialog.scrollTop;
    const previousFocus = document.activeElement as HTMLElement | null;
    // A modal dialog makes Razorpay's body-level overlay inert. Yield the
    // browser top layer only once the provider is ready to open its checkout.
    dialog.close();
    return () => {
      if (!activeRef.current || !dialog.isConnected || dialogRef.current !== dialog || dialog.open) return;
      dialog.showModal();
      dialog.scrollTop = scrollTop;
      if (previousFocus?.isConnected && dialog.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    };
  }
  async function createDraft(event: FormEvent) {
    event.preventDefault(); if (!user || !product || busy || !freeAdmissionOpen) return;
    setBusy(true); setNotice('');
    try {
      if (whatsappAvailable && whatsapp.trim() && !whatsappDestination) throw new Error(whatsAppNumberError);
      requestKey.current ??= crypto.randomUUID();
      const result = await backendRequest<{ order: OrderSummary }>('orders.draft', { product_id: giftId, request_key: requestKey.current, delivery: { ...(email.trim() ? { email: email.trim() } : {}), ...(whatsappDestination ? { whatsapp: whatsappDestination } : {}) } });
      setOrder(result.order);
    } catch (failure) { setNotice(failure instanceof Error ? failure.message : 'Your draft could not be saved. Please try again.'); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={`${id}-title`} onCancel={closePersonalizer} onClick={event => { if (event.target === event.currentTarget) closePersonalizer(); }}>
    <div className={styles.dialogInner}>
      <button type="button" className={styles.dialogClose} aria-label="Close personalization" onClick={closePersonalizer}><CloseIcon /></button>
      <p className={styles.product}>{title}</p>
      <h2 id={`${id}-title`}>Make it personal.</h2>
      <p className={styles.intro}>{order ? 'Your words, your memories. All yours to give.' : 'A thoughtful gift starts with a little of you.'}</p>
      {order ? <>
        <PersonalizationEditor orderId={order.id} onLocked={() => setContentLocked(true)} />
        <OrderCheckout order={order} locked={contentLocked || Boolean(order.personalization_locked_at)} delivery={{ email, whatsapp: whatsappDestination ?? undefined }} handOffSurface={handOffCheckout} />
        <footer className={styles.accountLink}><Link to="/account" onClick={closePersonalizer}>Continue from my account <span aria-hidden="true">↗</span></Link><span>{order.reference}</span></footer>
      </> : authLoading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : !user ? <div className={styles.signIn}><p>Sign in to keep your words and private files in one place.</p><SignInForm /></div> : <form className={styles.entryForm} onSubmit={createDraft}>
        <div className={styles.sectionHeading}><h3>Where should we send your gift?</h3><p>Enter your own contact or the recipient’s. We send the gift link to each contact you provide after release.</p></div>
        <label>Delivery email<input type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={busy} placeholder="recipient@example.com" /></label>
        {whatsappAvailable && <label>Delivery WhatsApp number <span>(optional)</span><input type="tel" maxLength={32} value={whatsapp} onChange={event => setWhatsapp(event.target.value)} placeholder="98765 43210" disabled={busy} /></label>}
        <div className={styles.startActions}>
          <p className={styles.price}>{product ? product.price_minor === 0 ? 'Free gift · 24 hours of hosting from release.' : <><strong>{formatMoney(product.price_minor, product.currency)}</strong><span>Hosting starts at release.</span></> : catalogError || <LoadingIndicator>Checking gift availability…</LoadingIndicator>}</p>
          <button type="submit" className={styles.primary} disabled={busy || !product || !freeAdmissionOpen || (!email.trim() && (!whatsappAvailable || !whatsapp.trim()))}>{busy ? <LoadingIndicator>Saving draft…</LoadingIndicator> : 'Start my personalization'}<ArrowIcon /></button>
          {!freeAdmissionOpen && <p className={styles.note}>Free gifts are temporarily unavailable. Please check back soon.</p>}
          <p className={styles.note}>{integratedV2 ? 'Start with a private draft. No payment or hosting starts here.' : 'A private draft saves your content. Payment and gift creation are not available yet.'}</p>
        </div>
      </form>}
      {notice && <p className={styles.error} role="alert">{notice}</p>}
    </div>
  </dialog>;
}
