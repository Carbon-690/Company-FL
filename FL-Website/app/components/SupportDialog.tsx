import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { getWhatsAppSupportUrl } from '../config/support';
import { backendRequest } from '../lib/backend';
import { CloseIcon } from './icons';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { Icon } from './personalisation/icons';
import { SignInForm } from './SignInForm';
import { InkArrow } from './StorefrontArtwork';
import styles from './SupportDialog.module.css';

type Action = 'contact' | 'issue' | 'tracking';
type Props = { action: Action; onClose: () => void };
const supportUrl = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER);
const titles = {
  tracking: <>Track your <em>order</em></>,
  contact: <>Contact <em>support</em></>,
  issue: <>Submit an <em>issue</em></>,
  review: <>Review your <em>request</em></>,
  saved: <>Your request is <em>saved</em></>,
};

export function SupportDialog({ action, onClose }: Props) {
  const { user, loading } = useAuth();
  // Keep a draft and its receipt private to the person who started the request.
  return <SupportSheet key={user?.id} action={action} onClose={onClose} userId={user?.id} email={user?.email} loading={loading} />;
}

function SupportSheet({ action, onClose, userId, email, loading }: Props & { userId?: string; email?: string; loading: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const requestKey = useRef<string | null>(null);
  const [draft, setDraft] = useState({ email: email ?? '', subject: '', message: '' });
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const view = reference ? 'saved' : reviewing ? 'review' : action;
  const issue = action === 'issue';

  useEffect(() => {
    const element = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    dialog.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  function reviewRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')) {
      if (!field.value.trim()) {
        field.setCustomValidity('Please fill in this field.');
        field.reportValidity();
        return;
      }
    }
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const next = { email: value('email'), subject: value('subject'), message: value('message') };
    if (next.email !== draft.email || next.subject !== draft.subject || next.message !== draft.message) requestKey.current = null;
    setDraft(next);
    setReviewing(true);
  }

  async function sendRequest() {
    if (!userId || sending) return;
    setSending(true);
    setError('');
    try {
      requestKey.current ??= crypto.randomUUID();
      const result = await backendRequest<{ reference: string }>('support.create', {
        request_key: requestKey.current, ...draft,
      }, { expectedUserId: userId });
      if (!result?.reference) throw new Error('We couldn’t confirm your request. Try again to get your reference.');
      setReference(result.reference);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'We couldn’t save your request. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="support-dialog-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget || sending) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
    }}>
    <div className={styles.top}>
      <h2 id="support-dialog-title" tabIndex={-1} ref={heading}>{titles[view]}</h2>
      <button type="button" className={styles.close} aria-label="Close support dialog" onClick={onClose}><CloseIcon /></button>
    </div>
    {action === 'tracking' ? <>
      <p>Open <strong>My orders</strong> to see the status of a gift linked to your account.</p>
      <Link className={styles.primary} to="/account#orders" replace>Open my orders <InkArrow /></Link>
      <div className={styles.guest}>
        <h3>Checked out as a guest?</h3>
        <p>Reopen the confirmation page in the browser you used at checkout. You’ll see delivery updates there. Choose <strong>Save &amp; manage my gift</strong> and sign in to add it to My orders.</p>
        <p>Can’t find it? <Link to="/help#contact-support" replace>Contact support</Link> with your order reference.</p>
      </div>
    </> : loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : !userId ? <>
      <p>Sign in to write to our team. You’ll get a reference to keep for any follow-up.</p>
      <div className={styles.signIn}><SignInForm /></div>
    </> : reference ? <>
      <div role="status" className={styles.receipt}>
        <p>Keep this reference for any follow-up about “{draft.subject}”.</p>
        <strong>{reference}</strong>
      </div>
      <button className={styles.primary} type="button" onClick={onClose}>Done</button>
    </> : reviewing ? <>
      <div className={styles.review}>
        <p>Reply to <strong>{draft.email}</strong></p>
        <h3>{draft.subject}</h3>
        <p>{draft.message}</p>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="button" className={styles.primary} disabled={sending} onClick={() => void sendRequest()}>
        {sending ? <LoadingIndicator>Sending…</LoadingIndicator> : <>{error ? 'Try again' : 'Send request'} <InkArrow /></>}
      </button>
      <button type="button" className={styles.edit} disabled={sending} onClick={() => { setError(''); setReviewing(false); }}>Edit request</button>
    </> : <form onSubmit={reviewRequest} className={styles.form} onInput={event => {
      const field = event.target;
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.setCustomValidity('');
    }}>
      <label>Your email<input name="email" type="email" autoComplete="email" defaultValue={draft.email} required pattern=".+@.+\..+" maxLength={254} /></label>
      <label>Subject<input name="subject" defaultValue={draft.subject} required maxLength={140} placeholder={issue ? 'My gift link won’t open' : 'What can we help with?'} /></label>
      <label htmlFor="support-message">{issue ? 'Describe the issue' : 'Your message'}</label>
      <textarea id="support-message" name="message" required defaultValue={draft.message} maxLength={3000} rows={4}
        placeholder={issue ? 'What happened? Include your device and browser.' : 'Include the order reference if you have one.'} />
      <p className={styles.privacy}>Leave out passwords, sign-in codes and payment details.</p>
      <button type="submit" className={styles.primary}>Review request <InkArrow /></button>
    </form>}
    {supportUrl && !reviewing && <a className={styles.whatsapp} href={supportUrl} target="_blank" rel="noopener noreferrer">
      <Icon name="whatsapp" size={21} />Contact us on WhatsApp
    </a>}
  </dialog>;
}
