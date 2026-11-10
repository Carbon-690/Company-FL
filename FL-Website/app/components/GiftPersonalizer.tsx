import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowIcon, CloseIcon } from './icons';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, type OrderSummary } from '../lib/backend';
import { useCatalog } from '../lib/useCatalog';
import { SignInForm } from './SignInForm';
import { PersonalizationEditor } from './PersonalizationEditor';
import { OrderCheckout } from './OrderCheckout';
import backendStyles from '../styles/backend.module.css';
import styles from './GiftDetail.module.css';

export function GiftPersonalizer({ title, giftId, onClose }: { title: string; giftId: string; onClose: () => void }) {
  const { user, profile } = useAuth();
  const { catalog, error: catalogError } = useCatalog();
  const product = catalog?.products.find(item => item.id === giftId);
  const integratedV2 = product?.template_version === 2 && ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition'].includes(product.template_key);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeRef = useRef(false);
  const requestKey = useRef<string | null>(null);
  const id = useId();
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [contentLocked, setContentLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { setEmail(user?.email || ''); setWhatsapp(profile?.whatsapp_number || ''); }, [user?.id, profile?.whatsapp_number]);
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
    event.preventDefault(); if (!user || !product || busy) return;
    setBusy(true); setNotice('');
    try {
      requestKey.current ??= crypto.randomUUID();
      const result = await backendRequest<{ order: OrderSummary }>('orders.draft', { product_id: giftId, request_key: requestKey.current, delivery: { ...(email.trim() ? { email: email.trim() } : {}), ...(whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}) } });
      setOrder(result.order);
    } catch (failure) { setNotice(failure instanceof Error ? failure.message : 'Your draft could not be saved. Please try again.'); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={`${id}-title`} onCancel={closePersonalizer} onClick={event => { if (event.target === event.currentTarget) closePersonalizer(); }}>
    <div className={styles.dialogInner}>
      <button type="button" className={styles.dialogClose} aria-label="Close personalization" onClick={closePersonalizer}><CloseIcon /></button>
      <p className={styles.draftLabel}>{title} · Personalization draft</p>
      <h2 id={`${id}-title`}>A little of you.<br /><em>A lot of feeling.</em></h2>
      {order ? <>
        <span className={backendStyles.reference}>Order reference {order.reference}</span>
        <PersonalizationEditor orderId={order.id} onLocked={() => setContentLocked(true)} />
        <OrderCheckout order={order} locked={contentLocked || Boolean(order.personalization_locked_at)} delivery={{ email, whatsapp }} handOffSurface={handOffCheckout} />
        <Link className={backendStyles.secondary} to="/account" onClick={closePersonalizer}>Continue from my account</Link>
      </> : !user ? <div className={backendStyles.panel}><p className={styles.dialogLead}>Sign in to save your words and private files to your account.</p><SignInForm /></div> : <form className={backendStyles.form} onSubmit={createDraft}>
        <p className={styles.dialogLead}>Save a private draft, add your words and files, then review your content.</p>
        <p className={styles.draftNote}>{product ? product.price_minor === 0 ? 'Free gift · 24 hours of hosting from release.' : `${formatMoney(product.price_minor, product.currency)} · Hosting starts at release.` : catalogError || 'Checking gift availability…'}</p>
        <label>Your delivery email<input type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={busy} /></label>
        <label>Your WhatsApp number <span>(optional)</span><input type="tel" maxLength={32} value={whatsapp} onChange={event => setWhatsapp(event.target.value)} placeholder="+919876543210" disabled={busy} /></label>
        <p className={styles.draftNote}>Use contacts you control. You receive your gift first and choose when to share it.</p>
        <button type="submit" className={styles.primary} disabled={busy || !product || (!email.trim() && !whatsapp.trim())}>{busy ? 'Saving draft…' : 'Start my personalization'}<ArrowIcon /></button>
        <p className={styles.draftNote}>{integratedV2 ? 'A draft does not take payment, release your gift or start hosting. Lock your reviewed content to continue, or return to it from your account.' : 'Payment collection and gift creation are not available yet. A draft does not purchase, create or release a gift.'}</p>
      </form>}
      {notice && <p className={backendStyles.error} role="alert">{notice}</p>}
    </div>
  </dialog>;
}
