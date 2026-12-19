import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { CloseIcon } from './icons';
import { SignInForm } from './SignInForm';
import { ProcessIllustration, TicketArtwork } from './CustomRequestArtwork';
import { getWhatsAppSupportUrl } from '../config/support';
import { clearCustomRequestSession, getCustomRequestSession, pendingCustomRequest, saveCustomRequest, type CustomRequestSession } from '../lib/custom-request-session.client';
import styles from './CustomRequestDialog.module.css';

type View = 'process' | 'fading' | 'ticket' | 'confirmation' | 'error';
const process = [
  { kind: 'conversation', title: 'Share your idea.', detail: 'Tell us what you have in mind on WhatsApp.' },
  { kind: 'plan', title: 'Agree the details.', detail: 'We confirm the scope, price, timing, and revisions together.' },
  { kind: 'create', title: 'Create and review.', detail: 'Pay on Forever Link, then review the design on WhatsApp.' },
  { kind: 'gift', title: 'Receive and share.', detail: 'After approval and release, find your gift in your dashboard.' },
] as const;
function preparedMessage(session: CustomRequestSession) {
  return `Hi Forever Link! I’d like to discuss a custom gift.\nRequest: ${session.reference}${session.username ? `\nUsername: @${session.username}` : ''}`;
}
function WhatsAppIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm.029 18.88c-1.161 0-2.305-.292-3.318-.844l-3.677.964.984-3.595c-.607-1.052-.927-2.246-.926-3.468.001-3.825 3.113-6.937 6.937-6.937 1.856.001 3.598.723 4.907 2.034 1.31 1.311 2.031 3.054 2.03 4.908-.001 3.825-3.113 6.938-6.937 6.938z" /></svg>;
}
function TermsSheet({ onClose, onAccept, trigger }: { onClose: () => void; onAccept: () => void; trigger: HTMLButtonElement | null }) {
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = sheet.current!; element.showModal(); return () => { element.close(); trigger?.focus(); }; }, [trigger]);
  return <dialog ref={sheet} className={styles.termsSheet} aria-label="Terms and Conditions" onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }} onKeyDown={event => {
    event.stopPropagation();
    if (event.key !== 'Tab') return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]');
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }}>
    <div className={styles.termsHeading}><h2>Terms &amp; <em>Conditions</em></h2><button className={styles.close} type="button" aria-label="Close terms" onClick={onClose}><CloseIcon /></button></div>
    <div className={styles.termsCopy}>
      <p><strong>1. No upfront payment:</strong> Creating a custom gift request ticket is free. Scope, price, timing, and payment are agreed before design begins.</p>
      <p><strong>2. Collaborative review:</strong> We agree the included revisions and approval process with you before creating your gift.</p>
      <p><strong>3. WhatsApp consultation:</strong> Continue to WhatsApp with your saved reference to discuss your idea. You choose when to send the prepared message.</p>
      <Link to="/terms-and-conditions.html" target="_blank" rel="noreferrer">Read full Terms and Conditions</Link>
    </div>
    <div className={styles.termsActions}><button className={styles.primary} type="button" onClick={onAccept}>Agree &amp; Close</button><button className={styles.outline} type="button" onClick={onClose}>Close</button></div>
  </dialog>;
}
export function CustomRequestDialog({ onClose, trigger }: { onClose: () => void; trigger: HTMLButtonElement | null }) {
  const { user, profile, loading } = useAuth();
  const userId = user?.id;
  const activeUser = useRef(userId);
  activeUser.current = userId;
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const referenceInput = useRef<HTMLInputElement>(null);
  const termsButton = useRef<HTMLButtonElement>(null);
  const [owner, setOwner] = useState<string>();
  const [view, setView] = useState<View>('process');
  const [accepted, setAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [session, setSession] = useState<CustomRequestSession | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [slowSave, setSlowSave] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFallback, setCopyFallback] = useState(false);
  const run = useRef(0);
  const busy = useRef(false);
  const timers = useRef<Set<number>>(new Set());
  const exitAnimation = useRef<Animation | null>(null);
  const dismissed = useRef(false);
  const account = loading || !user;
  const currentView = owner === userId ? view : 'process';
  const ticketView = currentView === 'ticket' || currentView === 'error';
  const labels = account ? ['Sign in', 'Terms', 'Ticket', 'WhatsApp'] : ['Terms', 'Ticket', 'WhatsApp'];
  const currentIndex = account ? 0 : currentView === 'confirmation' ? 2 : ticketView ? 1 : 0;
  const whatsAppUrl = session?.reference ? getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER, preparedMessage(session)) : null;
  function cancelTransition() {
    run.current++;
    busy.current = false;
    timers.current.forEach(window.clearTimeout);
    timers.current.clear();
  }
  function schedule(callback: () => void, delay: number) {
    const timer = window.setTimeout(() => { timers.current.delete(timer); callback(); }, delay);
    timers.current.add(timer);
  }
  useEffect(() => {
    const element = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    dismissed.current = false;
    element.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus();
    return () => {
      dismissed.current = true; cancelTransition(); exitAnimation.current?.cancel(); element.close();
      document.body.style.overflow = previousOverflow; trigger?.focus({ preventScroll: true });
    };
  }, [trigger]);
  useEffect(() => {
    cancelTransition();
    setOwner(userId); setAccepted(false); setTermsOpen(false); setError(''); setNotice(''); setCopied(false); setCopyFallback(false); setRevealed(false); setSlowSave(false);
    if (!userId) { setSession(null); setView('process'); return; }
    const saved = getCustomRequestSession(userId);
    setSession(saved); setView(saved?.reference ? 'confirmation' : 'process');
    // Recover pending saves without restarting automatic navigation after a dismissal.
    const pending = pendingCustomRequest(userId);
    if (!pending) return;
    let active = true;
    setAccepted(true); setView('ticket');
    pending.then(value => { if (active) { setSession(value); setView('confirmation'); } }).catch(failure => {
      if (active) { setError(failure instanceof Error ? failure.message : 'Please try saving again.'); setView('error'); }
    });
    return () => { active = false; };
  }, [userId]);
  const previousScreen = useRef(account ? 'account' : currentView);
  useEffect(() => {
    const screen = account ? 'account' : currentView;
    if (screen === previousScreen.current) return;
    previousScreen.current = screen;
    if (screen !== 'fading') { heading.current?.focus({ preventScroll: true }); viewport.current?.scrollTo({ top: 0 }); }
  }, [account, currentView]);
  function requestClose() {
    if (dismissed.current) return;
    dismissed.current = true; cancelTransition();
    const element = dialog.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
    element.dataset.closing = 'true';
    const animation = element.animate([{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: 'translateY(8px) scale(.99)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
    exitAnimation.current = animation; animation.onfinish = onClose;
  }
  async function createTicket() {
    if (!userId || !accepted || busy.current || dismissed.current) return;
    cancelTransition(); busy.current = true;
    const attempt = run.current;
    const started = performance.now();
    const valid = () => run.current === attempt && !dismissed.current && activeUser.current === userId;
    setRevealed(false); setSlowSave(false); setError(''); setNotice('');
    if (currentView === 'error') {
      setView('ticket');
    } else {
      setView('fading');
      schedule(() => { if (valid()) setView('ticket'); }, 500);
    }
    schedule(() => { if (valid()) setSlowSave(true); }, 3000);
    try {
      const saved = await saveCustomRequest(userId);
      if (!valid()) return;
      setSession(saved);
      schedule(() => {
        if (!valid()) return;
        setRevealed(true); setSlowSave(false);
        schedule(() => {
          if (!valid()) return;
          busy.current = false; setView('confirmation');
          const url = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER, preparedMessage(saved));
          if (url && document.visibilityState === 'visible') {
            try { window.location.assign(url); } catch { setNotice('Your ticket is saved. Use Open WhatsApp to continue.'); }
          }
        }, Math.max(1000, 4000 - (performance.now() - started)));
      }, Math.max(0, 3000 - (performance.now() - started)));
    } catch (failure) {
      if (!valid()) return;
      cancelTransition(); setError(failure instanceof Error ? failure.message : 'Please try saving again.'); setView('error');
    }
  }
  async function copyReference() {
    if (!session?.reference) return;
    setNotice(''); setCopied(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(session.reference);
      setCopied(true); setCopyFallback(false); setNotice('Ticket reference copied.');
    } catch { setCopyFallback(true); setNotice('Couldn’t copy automatically. Select and copy your reference below.'); }
  }
  useEffect(() => { if (copyFallback) { referenceInput.current?.focus(); referenceInput.current?.select(); } }, [copyFallback]);
  function closeTerms() { setTermsOpen(false); }
  return <dialog ref={dialog} className={styles.dialog} aria-label="Start a custom order"
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) requestClose();
    }}
    onKeyDown={event => {
      if (event.key !== 'Tab' || termsOpen) return;
      const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], textarea:not(:disabled)')].filter(element => element.getClientRects().length && !element.closest('[inert]'));
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
    <header className={styles.header}>
      <div className={styles.top}><span className={styles.eyebrowLabel}>Custom gift request</span><button ref={close} className={styles.close} type="button" aria-label="Close custom order request" onClick={requestClose}><CloseIcon /></button></div>
      <ol className={styles.progress} aria-label="Request progress">{labels.map((label, index) => <li key={label} aria-current={index === currentIndex ? 'step' : undefined} data-complete={index < currentIndex}><span className={styles.stepNumber} aria-hidden="true">{index < currentIndex ? '✓' : index + 1}</span><span>{label}</span></li>)}</ol>
    </header>
    <div ref={viewport} className={styles.viewport}>
      {account ? <section className={styles.account}>
        <h2 ref={heading} tabIndex={-1}>Sign in to <em>get started</em></h2>
        <p className={styles.description}>We’ll save your free request to your account so you can return to it and follow your gift’s progress.</p>
        <div className={styles.signIn}>{loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : <SignInForm />}</div>
      </section> : currentView === 'process' || currentView === 'fading' ? <section className={styles.processView} data-exiting={currentView === 'fading'} inert={currentView === 'fading'}>
        <h2 ref={heading} tabIndex={-1}>Your idea, <em>brought to life.</em></h2>
        <ol className={styles.process} aria-label="How your custom gift is made">{process.map(item => <li key={item.kind}><span className={styles.processArt}><ProcessIllustration kind={item.kind} /></span><div><h3>{item.title}</h3><p>{item.detail}</p></div></li>)}</ol>
        <div className={styles.acceptance}><input id={`${id}-terms`} type="checkbox" aria-label="I agree to the Terms and Conditions" checked={accepted} onChange={event => setAccepted(event.target.checked)} /><span><label htmlFor={`${id}-terms`}>I agree to the </label><button ref={termsButton} type="button" onClick={() => setTermsOpen(true)}>Terms and Conditions</button>.</span></div>
        <button className={styles.primary} type="button" disabled={!accepted || currentView === 'fading'} onClick={() => void createTicket()}><WhatsAppIcon />Continue on WhatsApp</button><p className={styles.footnote}>We’ll save your ticket for free and open WhatsApp. You choose when to send the message.</p>
      </section> : currentView === 'error' ? <section className={styles.retry}>
        <svg className={styles.pausedTicket} viewBox="0 0 96 68" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
          <path fill="#f9ebcd" d="M9 14 83 8l3 15a9 9 0 0 0 1 18l1 15-74 6-2-15a9 9 0 0 0-1-18Z" />
          <path d="m62 11 4 46" strokeDasharray="3 5" />
          <path d="m35 30 1 15m9-16 1 15" strokeWidth="4" />
          <path d="m22 9-5-7m-2 10-9-4" />
        </svg>
        <h2 ref={heading} tabIndex={-1}>Ticket creation <em>paused</em></h2>
        <p role="alert" className={styles.description}>{error}</p>
        <button className={styles.primary} type="button" onClick={() => void createTicket()}>Try Again</button>
        <p className={styles.footnote}>WhatsApp will open once your ticket is saved.</p>
      </section> : currentView === 'ticket' ? <section className={styles.ticketView} aria-busy={!revealed}>
        <TicketArtwork username={session?.username || profile?.username || ''} reference={session?.reference || null} revealed={revealed} saving={!revealed} />
        <div className={styles.ticketStatus} role="status">
          <h2 ref={heading} tabIndex={-1}>{revealed
            ? whatsAppUrl ? <LoadingIndicator>Opening WhatsApp…</LoadingIndicator> : 'Your ticket is saved.'
            : <LoadingIndicator>Creating your request ticket…</LoadingIndicator>}
          </h2>
          <p>{revealed ? `Reference ${session?.reference} saved to your account` : slowSave ? 'Still saving your reference, just a moment…' : 'Saving your custom request to your account'}</p>
        </div>
      </section> : <section className={styles.confirmation}>
        <span className={styles.badge} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 13 4 4L19 7" /></svg></span><p className={styles.eyebrow}>TICKET SAVED</p><h2 ref={heading} tabIndex={-1}>Ready to <em>chat with us.</em></h2><p className={styles.description}>Your request is saved. We’ve added your reference to the WhatsApp message. Add your idea and send it when you’re ready.</p>
        <div className={styles.savedReference}><div><span>Saved Reference</span><strong>{session?.reference}</strong></div><button className={styles.copy} type="button" aria-label="Copy ticket reference" onClick={() => void copyReference()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>{copied ? 'Copied' : 'Copy'}</button></div>
        {whatsAppUrl ? <a className={styles.primary} href={whatsAppUrl} referrerPolicy="no-referrer"><WhatsAppIcon />Open WhatsApp</a> : <p className={styles.contactNotice}>The WhatsApp contact is being configured. Your ticket is saved in your account.</p>}
        <p className={styles.footnote}>Returning or retrying reuses <span className={styles.inlineReference}>{session?.reference}</span>.</p>
        {copyFallback && <label className={styles.fallbackReference}>Saved reference<input ref={referenceInput} value={session?.reference || ''} readOnly /></label>}
        <p className={styles.notice} role="status">{notice}</p>
        <div className={styles.confirmationLinks}><Link to="/account#custom-requests" onClick={requestClose}>View my requests</Link><button type="button" onClick={() => { if (userId) clearCustomRequestSession(userId); setSession(null); setAccepted(false); setRevealed(false); setCopied(false); setCopyFallback(false); setNotice(''); setView('process'); }}>Start a new request</button></div>
      </section>}
    </div>
    {termsOpen && <TermsSheet trigger={termsButton.current} onClose={closeTerms} onAccept={() => { setAccepted(true); closeTerms(); }} />}
  </dialog>;
}
