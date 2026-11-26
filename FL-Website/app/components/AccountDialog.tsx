import { LoadingSkeleton } from './LoadingSkeleton';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest } from '../lib/backend';
import { ArrowIcon, CloseIcon, GiftIcon, UserIcon } from './icons';
import { SignInForm } from './SignInForm';
import styles from './AccountDialog.module.css';

type Destination = 'dashboard' | 'settings';
const destinations = [
  { id: 'dashboard', title: 'My dashboard', detail: 'Your gifts and custom creations, together.' },
  { id: 'settings', title: 'Account settings', detail: 'A little space for your personal details.' },
] as const;
const signInCopy: Record<Destination, string> = {
  dashboard: 'Sign in to access your dashboard.',
  settings: 'Sign in to access your account and personal details.',
};

export function AccountDialog({ onClose, triggerRef, initialView = 'account', couponSignIn = false }: {
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  initialView?: 'account' | 'signin';
  couponSignIn?: boolean;
}) {
  const { user, profile, loading } = useAuth();
  const providerName = user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  const displayName = profile?.display_name?.trim() || (typeof providerName === 'string' ? providerName.trim() : '') || '';
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'account' | 'signin'>(couponSignIn ? 'signin' : initialView);
  const previousView = useRef(`${view}:${user?.id ?? ''}`);
  const [destination, setDestination] = useState<Destination>('dashboard');
  const [adminUserId, setAdminUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setAdminUserId(null);
    if (!user) return;
    const userId = user.id;
    backendRequest<{ is_admin: boolean }>('admin.status')
      .then(result => { if (active && result.is_admin === true) setAdminUserId(userId); })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.id]);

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

  return createPortal(<dialog ref={dialog} id="customer-account" className={styles.dialog} aria-label={couponSignIn ? 'Sign in to redeem' : 'Your account'}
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
      {!couponSignIn && !user && view === 'signin' ? <button type="button" className={styles.back} onClick={() => setView('account')}><ArrowIcon /> Your account</button> : <span className={styles.eyebrow}>YOUR SPACE</span>}
      <button ref={closeButton} type="button" className={styles.close} aria-label={couponSignIn ? 'Close sign-in' : 'Close account'} onClick={onClose}><CloseIcon /></button>
    </div>
    {loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : user ? <>
      <div className={styles.signedInGreeting}>
        <span className={styles.avatar} aria-hidden="true"><UserIcon /></span>
        <h2 ref={heading} tabIndex={-1}><span className={styles.greetingHi}>Hi</span>{' '}{displayName ? <span className={styles.greetingName}>{displayName}</span> : 'there'}</h2>
      </div>
      <nav className={styles.destinations} aria-label="Customer account">
        <Link to="/account#orders" onClick={onClose}>
          <span className={styles.destinationIcon}><GiftIcon /></span>
          <span><strong>My orders</strong><small>Your gifts and custom creations, together.</small></span><ArrowIcon />
        </Link>
        <Link to="/account#account-settings" onClick={onClose}>
          <span className={styles.destinationIcon}><UserIcon /></span>
          <span><strong>Account settings</strong><small>A little space for your personal details.</small></span><ArrowIcon />
        </Link>
        {adminUserId === user.id && <Link to="/admin" onClick={onClose}>
          <span className={styles.destinationIcon}><UserIcon /></span>
          <span><strong>Admin workspace</strong><small>Manage your Forever Link workspace.</small></span><ArrowIcon />
        </Link>}
      </nav>
      <p className={styles.footnote}>Your gifts. Your details. Your own little corner.</p>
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
      {!couponSignIn && <span className={styles.avatar} aria-hidden="true"><UserIcon /></span>}
      <h2 ref={heading} tabIndex={-1}>A little closer.<br /><em>{couponSignIn ? 'Welcome.' : 'Welcome back.'}</em></h2>
      <p className={styles.description}>{couponSignIn
        ? 'Sign in or create your Forever Link account with Google or a one-time email code.'
        : signInCopy[destination]}</p>
      <SignInForm />
    </>}
  </dialog>, document.body);
}
