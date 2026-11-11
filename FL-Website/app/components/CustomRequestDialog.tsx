import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { ArrowIcon, CloseIcon, GiftIcon } from './icons';
import { SignInForm } from './SignInForm';
import { backendRequest, type CustomTicket } from '../lib/backend';
import { getWhatsAppSupportUrl } from '../config/support';
import styles from './CustomRequestDialog.module.css';

type RequestStep = 'account' | 'terms' | 'ticket' | 'handoff';
const steps: RequestStep[] = ['account', 'terms', 'ticket', 'handoff'];
const stepLabels = ['Account', 'Process', 'Ticket', 'Handoff'];

export function CustomRequestDialog({ onClose, trigger }: { onClose: () => void; trigger: HTMLButtonElement | null }) {
  const { user, loading } = useAuth();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const message = useRef<HTMLTextAreaElement>(null);
  const [step, setStep] = useState<RequestStep>('account');
  const [accepted, setAccepted] = useState(false);
  const [brief, setBrief] = useState('');
  const [ticket, setTicket] = useState<CustomTicket | null>(null);
  const [username, setUsername] = useState('');
  const [creating, setCreating] = useState(false);
  const requestKey = useRef<string | null>(null);
  const handoffMessage = ticket ? `${username ? `Username : ${username}\n` : ''}Request : ${ticket.reference}` : '';
  const whatsAppUrl = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER, handoffMessage);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const exitAnimation = useRef<Animation | null>(null);
  const previousStep = useRef(step);
  const stepIndex = steps.indexOf(step);

  useEffect(() => {
    const element = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus();
    return () => {
      exitAnimation.current?.cancel();
      element.close();
      document.body.style.overflow = previousOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [trigger]);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    heading.current?.focus();
    dialog.current?.scrollTo({ top: 0 });
  }, [step]);

  function goTo(next: RequestStep) {
    setDirection(steps.indexOf(next) < stepIndex ? 'back' : 'forward');
    setNotice('');
    setCopied(false);
    setStep(next);
  }

  function requestClose() {
    if (exitAnimation.current) return;
    const element = dialog.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    element.dataset.closing = 'true';
    const animation = element.animate([
      { opacity: 1, transform: 'translateY(0) scale(1)' },
      { opacity: 0, transform: 'translateY(8px) scale(.99)' },
    ], { duration: 180, easing: 'ease-in', fill: 'forwards' });
    exitAnimation.current = animation;
    animation.onfinish = onClose;
  }

  async function createTicket() {
    if (!accepted || !brief.trim() || !user || creating) return;
    setCreating(true); setNotice('');
    try {
      requestKey.current ??= crypto.randomUUID();
      const result = await backendRequest<{ ticket: CustomTicket; username: string | null }>('custom.create', { request_key: requestKey.current, terms_version: '2026-11-09', accepted: true, brief: brief.trim() });
      setTicket(result.ticket); setUsername(result.username || ''); goTo('ticket');
    } catch (failure) { setNotice(failure instanceof Error ? failure.message : 'Your request could not be saved. Please try again.'); }
    finally { setCreating(false); }
  }

  async function copyMessage() {
    setNotice('');
    setCopied(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(handoffMessage);
      setCopied(true);
      setNotice('Message copied. It has not been sent.');
    } catch {
      setNotice('Couldn’t copy automatically. Select and copy the message below.');
      message.current?.focus();
      message.current?.select();
    }
  }

  return <dialog ref={dialog} className={styles.dialog} aria-label="Start a custom order" aria-describedby={`${id}-preview-note`}
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose();
    }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]');
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
    <div className={styles.top}>
      <span className={styles.previewLabel}><span aria-hidden="true" />CUSTOM REQUEST</span>
      <button ref={close} className={styles.close} type="button" aria-label="Close custom order request" onClick={requestClose}><CloseIcon /></button>
    </div>
    <p id={`${id}-preview-note`} className={styles.previewNote}>Your request is saved to your account after you accept the terms and create a ticket.</p>
    <ol className={styles.progress} aria-label="Request progress">
      {steps.map((item, index) => <li key={item} aria-current={step === item ? 'step' : undefined} data-complete={index < stepIndex}>
        <span className={styles.stepNumber} aria-hidden="true">{index < stepIndex ? '✓' : index + 1}</span><span>{stepLabels[index]}</span>
      </li>)}
    </ol>
    <div key={step} className={styles.content} data-direction={direction}>
      {step !== 'account' && <button className={styles.back} type="button" onClick={() => goTo(steps[stepIndex - 1])}><ArrowIcon />Back</button>}
      {step === 'account' ? <>
        <span className={styles.illustration} aria-hidden="true"><GiftIcon /></span>
        <p className={styles.eyebrow}>MADE JUST FOR YOU</p>
        <h2 ref={heading} tabIndex={-1}>A little closer<br /><em>to your idea.</em></h2>
        <p className={styles.description}>Custom orders begin with an account, so your request and its progress have a home.</p>
        <div className={styles.accountActions}>
          {loading ? <p role="status">Checking your account…</p> : user ? <>
            <p className={styles.description}>Signed in as <strong>{user.email}</strong>.</p>
            <Link className={styles.accountButton} to="/account" onClick={requestClose}>Manage your account<ArrowIcon /></Link>
          </> : <SignInForm />}
        </div>
        <p className={styles.localExplanation}>Sign in to keep your request, agreed scope, payments, and progress together.</p>
      </> : step === 'terms' ? <>
        <p className={styles.eyebrow}>BEFORE YOUR IDEA TAKES SHAPE</p>
        <h2 ref={heading} tabIndex={-1}>A few things,<br /><em>before we begin.</em></h2>
        <p className={styles.description}>Here’s how a custom creation comes together.</p>
        <p className={styles.summaryLabel}>Read the process below and the linked terms before creating your ticket.</p>
        <ul className={styles.process}>
          <li><strong>First, a conversation.</strong><span>Discuss your idea on WhatsApp. Scope, price, timing and revisions are agreed for your ticket.</span></li>
          <li><strong>Then, an agreed scope.</strong><span>Review and accept your quote and revision terms in your account. Payment collection and gift creation are being prepared; a request does not purchase or create a gift.</span></li>
          <li><strong>Your approval comes first.</strong><span>When a real design is ready, record your approval in your account before it can be released.</span></li>
          <li><strong>A little time, together.</strong><span>Hosting starts when your finished gift is released, for the period agreed in your order.</span></li>
        </ul>
        <label className={styles.brief}>Tell us about your idea<textarea maxLength={3000} rows={4} required value={brief} onChange={event => setBrief(event.target.value)} placeholder="The occasion, recipient, feeling and anything you would like included…" /></label>
        <label className={styles.acceptance}><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} /><span>I agree to the process above and the <Link to="/terms-and-conditions.html" target="_blank" rel="noreferrer">Terms and Conditions</Link>.</span></label>
      </> : step === 'ticket' ? <>
        <span className={styles.ticketMark} aria-hidden="true">✓</span>
        <p className={styles.eyebrow}>YOUR REQUEST IS SAVED</p>
        <h2 ref={heading} tabIndex={-1}>Your idea has<br /><em>a little reference.</em></h2>
        <p className={styles.description}>Your ticket connects this request with your WhatsApp conversation. You can return to it from your account.</p>
        <div className={styles.ticket}><span>YOUR TICKET</span><strong>{ticket?.reference}</strong>{username && <small>Username: {username}</small>}</div>
        <p className={styles.messageIntro}>Use this message to begin your consultation.</p>
      </> : <>
        <p className={styles.eyebrow}>FROM AN IDEA TO A CONVERSATION</p>
        <h2 ref={heading} tabIndex={-1}>Your conversation<br /><em>starts here.</em></h2>
        <p className={styles.description}>Continue to the official Forever Link WhatsApp chat with your username and ticket ready to send.</p>
        <p className={styles.handoffNote}>{whatsAppUrl ? 'Opening WhatsApp prepares the message. You choose when to send it.' : 'The WhatsApp contact is being configured. Your ticket is saved in your account.'}</p>{whatsAppUrl && <a className={styles.accountButton} href={whatsAppUrl} target="_blank" rel="noopener noreferrer">Open WhatsApp<ArrowIcon /></a>}<Link className={styles.accountButton} to="/account#custom-requests" onClick={requestClose}>View my requests<ArrowIcon /></Link>
      </>}
      {(step === 'ticket' || step === 'handoff') && <div className={styles.messageArea}>
        <label htmlFor={`${id}-message`}>WhatsApp message</label>
        <textarea ref={message} id={`${id}-message`} value={handoffMessage} readOnly spellCheck={false} rows={3} />
        <button className={styles.copyButton} type="button" onClick={copyMessage} data-copied={copied}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{copied ? <path d="m5 12 4 4L19 6" /> : <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>}</svg>{copied ? 'Copied' : 'Copy message'}</button>
      </div>}
      <p className={styles.notice} role="status">{notice}</p>
      {step === 'account' ? <button className={styles.primary} type="button" disabled={!user || loading} onClick={() => { if (user) goTo('terms'); }}>Continue to process<ArrowIcon /></button>
        : step === 'terms' ? <button className={styles.primary} type="button" disabled={!accepted || !brief.trim() || creating || !user} onClick={() => void createTicket()}>{creating ? 'Saving your request…' : 'Create my ticket'}<ArrowIcon /></button>
        : step === 'ticket' ? <button className={styles.primary} type="button" onClick={() => goTo('handoff')}>Continue on WhatsApp<ArrowIcon /></button>
        : <button className={styles.primary} type="button" onClick={requestClose}>Back to custom gifts<ArrowIcon /></button>}
      <p className={styles.footnote}>{ticket ? 'Your ticket stays in your account when you close this window.' : 'No payment is required to create a consultation ticket.'}</p>
    </div>
  </dialog>;
}
