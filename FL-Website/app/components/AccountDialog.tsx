import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { ArrowIcon, CloseIcon, GiftIcon, UserIcon } from './icons';
import { ProfileForm } from './ProfileForm';
import { SignInForm } from './SignInForm';
import styles from './AccountDialog.module.css';

type Destination = 'dashboard' | 'orders' | 'settings';
const destinations = [
  { id: 'dashboard', title: 'My dashboard', detail: 'Your gifts and custom creations, together.' },
  { id: 'orders', title: 'My orders', detail: 'Follow the moments you’re making.' },
  { id: 'settings', title: 'Account settings', detail: 'A little space for your personal details.' },
] as const;
const signInCopy: Record<Destination, string> = {
  dashboard: 'Sign in to access your dashboard.',
  orders: 'Sign in to find your orders and custom creations.',
  settings: 'Sign in to access your account and personal details.',
};

export function AccountDialog({ onClose, triggerRef, initialView = 'account' }: { onClose: () => void; triggerRef: RefObject<HTMLButtonElement | null>; initialView?: 'account' | 'signin' }) {
  const { user, loading } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'account' | 'signin'>(initialView);
  const previousView = useRef(`${view}:${user?.id ?? ''}`);
  const [destination, setDestination] = useState<Destination>('dashboard');

  useEffect(() => {
    const element = dialog.current!;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [triggerRef]);

  useEffect(() => {
    const currentView = `${view}:${user?.id ?? ''}`;
    if (previousView.current === currentView) return;
    previousView.current = currentView;
    heading.current?.focus();
  }, [view, user?.id]);

  function openSignIn(next: Destination) {
    setDestination(next);
    setView('signin');
  }

  return createPortal(<dialog ref={dialog} id="customer-account" className={styles.dialog} aria-label="Your account"
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]');
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <div className={styles.top}>
      {!user && view === 'signin' ? <button type="button" className={styles.back} onClick={() => setView('account')}><ArrowIcon /> Your account</button> : <span className={styles.eyebrow}>YOUR SPACE</span>}
      <button ref={closeButton} type="button" className={styles.close} aria-label="Close account" onClick={onClose}><CloseIcon /></button>
    </div>
    {loading ? <p className={styles.notice} role="status">Checking your account…</p> : user ? <>
      <span className={styles.avatar} aria-hidden="true"><UserIcon /></span>
      <h2 ref={heading} tabIndex={-1}>Make yourself<br /><em>at home.</em></h2>
      <p className={styles.description}>Your account and the details you choose to share.</p>
      <ProfileForm />
      <Link to="/account" className={styles.accountLink} onClick={onClose}>Open account settings <ArrowIcon /></Link>
    </> : view === 'account' ? <>
      <span className={styles.avatar} aria-hidden="true"><UserIcon /></span>
      <h2 ref={heading} tabIndex={-1}>Your moments,<br /><em>all together.</em></h2>
      <p className={styles.description}>A home for your gifts, orders, and the little things that make them yours.</p>
      <button type="button" className={styles.primary} onClick={() => openSignIn('dashboard')}>Sign in <ArrowIcon /></button>
      <nav className={styles.destinations} aria-label="Customer account">
        {destinations.map(item => <button type="button" key={item.id} onClick={() => openSignIn(item.id)}>
          <span className={styles.destinationIcon}>{item.id === 'settings' ? <UserIcon /> : <GiftIcon />}</span>
          <span><strong>{item.title}</strong><small>{item.detail}</small></span><ArrowIcon />
        </button>)}
      </nav>
      <p className={styles.footnote}>Your gifts. Your details. Your own little corner.</p>
    </> : <>
      <span className={styles.avatar} aria-hidden="true"><UserIcon /></span>
      <h2 ref={heading} tabIndex={-1}>A little closer.<br /><em>Welcome back.</em></h2>
      <p className={styles.description}>{signInCopy[destination]}</p>
      <SignInForm />
    </>}
  </dialog>, document.body);
}
