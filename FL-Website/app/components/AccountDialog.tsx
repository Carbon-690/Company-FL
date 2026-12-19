import { LoadingSkeleton } from './LoadingSkeleton';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest } from '../lib/backend';
import { CloseIcon } from './icons';
import { LetterJar, SpaceLabel } from './AccountPaper';
import { TopicIcon } from './HelpArtwork';
import { InkArrow } from './StorefrontArtwork';
import { SignInForm } from './SignInForm';
import { Avatar } from './Avatar';
import styles from './AccountDialog.module.css';

const destinations = [
  { id: 'dashboard', to: '/account#orders', topic: 'orders', title: 'My dashboard', detail: 'Orders, drafts and custom requests', signIn: 'Sign in to access your dashboard.' },
  { id: 'settings', to: '/account#account-settings', topic: 'account', title: 'Account settings', detail: 'Your profile and contact details', signIn: 'Sign in to access your account and personal details.' },
] as const;
type Destination = typeof destinations[number];

export function AccountDialog({ onClose, triggerRef, initialView = 'account', couponSignIn = false }: {
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  initialView?: 'account' | 'signin';
  couponSignIn?: boolean;
}) {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const providerName = user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  const displayName = profile?.display_name?.trim() || (typeof providerName === 'string' ? providerName.trim() : '') || '';
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'account' | 'signin'>(couponSignIn ? 'signin' : initialView);
  const previousView = useRef(`${view}:${user?.id ?? ''}`);
  const [destination, setDestination] = useState<Destination>();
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

  // Only a chosen shortcut should take an email sign-in away from this page.
  useEffect(() => {
    if (!user || view !== 'signin' || !destination) return;
    onClose();
    navigate(destination.to);
  }, [user, view, destination, onClose, navigate]);

  function openSignIn(next?: Destination) {
    setDestination(next);
    setView('signin');
  }

  return createPortal(<dialog ref={dialog} id="customer-account" data-paper-page className={styles.dialog} aria-label={couponSignIn ? 'Sign in to redeem' : 'Your account'}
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
      {!couponSignIn && !user && view === 'signin'
        ? <button type="button" className={styles.back} onClick={() => setView('account')}><InkArrow /> Your account</button>
        : <SpaceLabel />}
      <button ref={closeButton} type="button" className={styles.close} aria-label={couponSignIn ? 'Close sign-in' : 'Close account'} onClick={onClose}><CloseIcon /></button>
    </div>
    {loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : user || view === 'account' ? <>
      <div className={styles.intro}>
        <h2 ref={heading} tabIndex={-1}>{user ? <>Hi <em>{displayName || 'there'}</em></> : <>Your moments,<br /><em>all together.</em></>}</h2>
        {user && profile ? <Avatar id={profile.avatar_id} size={72} /> : <LetterJar />}
      </div>
      {!user && <>
        <p className={styles.description}>Find your gifts and pick up where you left off.</p>
        <button type="button" className={styles.primary} onClick={() => openSignIn()}>Sign in <InkArrow /></button>
      </>}
      <nav className={styles.destinations} aria-label="Customer account">
        {destinations.map(item => {
          const label = <>
            <TopicIcon topic={item.topic} />
            <span><strong>{user && item.id === 'dashboard' ? 'My orders' : item.title}</strong><small>{item.detail}</small></span>
            <InkArrow />
          </>;
          return user ? <Link key={item.id} to={item.to} onClick={onClose}>{label}</Link>
            : <button type="button" key={item.id} onClick={() => openSignIn(item)}>{label}</button>;
        })}
        {user && adminUserId === user.id && <Link to="/admin" onClick={onClose}>
          <TopicIcon topic="technical" />
          <span><strong>Admin workspace</strong><small>Catalogue, orders and support</small></span><InkArrow />
        </Link>}
      </nav>
      {user && <p className={styles.footnote}>Your gifts. Your details. Your own little corner.</p>}
    </> : <>
      <h2 ref={heading} tabIndex={-1}>A little closer.<br /><em>{couponSignIn ? 'Welcome.' : 'Welcome back.'}</em></h2>
      <p className={styles.description}>{couponSignIn ? 'Sign in to redeem your coupon. Your gift draft is saved.' : (destination ?? destinations[0]).signIn}</p>
      <SignInForm destination={destination?.to} />
    </>}
  </dialog>, document.body);
}
