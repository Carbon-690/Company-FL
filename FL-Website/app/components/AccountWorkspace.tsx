import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest } from '../lib/backend';
import { AccountOrders } from './AccountOrders';
import { AccountReviews } from './AccountReviews';
import { ProfileForm } from './ProfileForm';
import { ArrowIcon, UserIcon } from './icons';
import styles from './AccountWorkspace.module.css';

const sections = [
  { id: 'orders', label: 'My orders', description: 'A little space for the gifts you’re making.', icon: 'orders' },
  { id: 'custom-requests', label: 'Custom requests', description: 'Your ideas, and the little steps that bring them to life.', icon: 'custom' },
  { id: 'payments', label: 'Payments', description: 'Your payment history, clearly kept in one place.', icon: 'payments' },
  { id: 'reviews', label: 'Reviews', description: 'A few words about the gifts that meant something.', icon: 'reviews' },
  { id: 'account-settings', label: 'Account settings', description: 'Your name, your details, your own little space.', icon: 'settings' },
] as const;

function SectionIcon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'orders' ? <><path d="M5 7h14l2 14H3L5 7Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" /></> : name === 'custom' ? <><path d="m4 16 12-12 4 4L8 20l-5 1 1-5Z" /><path d="m13 7 4 4" /></> : name === 'payments' ? <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></> : name === 'reviews' ? <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" /> : <><path d="m9 3-1 3-3 1-2 3 2 2-1 3 3 2 1 3h4l1-3 3-1 2-3-2-2 1-3-3-2-1-3H9Z" /><circle cx="10.5" cy="11.5" r="3" /></>}
  </svg>;
}

export function AccountWorkspace() {
  const { user, profile, signOut } = useAuth();
  const { hash } = useLocation();
  const section = sections.find(item => item.id === hash.slice(1)) ?? sections[0];
  const heading = useRef<HTMLHeadingElement>(null);
  const mobileNav = useRef<HTMLElement>(null);
  const previousSection = useRef(section.id);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [admin, setAdmin] = useState(false);
  const [viewingOrder, setViewingOrder] = useState(false);
  const orderDetail = section.id === 'orders' && viewingOrder;
  const previousOrderDetail = useRef(false);
  const providerName = user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  const name = profile?.display_name?.trim() || (typeof providerName === 'string' ? providerName.trim() : '') || 'there';

  useEffect(() => {
    let active = true;
    setAdmin(false);
    backendRequest<{ is_admin: boolean }>('admin.status').then(result => { if (active) setAdmin(result.is_admin); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (previousSection.current !== section.id) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
      previousSection.current = section.id;
    }
    mobileNav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [section.id]);

  useEffect(() => {
    if (previousOrderDetail.current !== orderDetail) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
      previousOrderDetail.current = orderDetail;
    }
  }, [orderDetail]);

  async function leave() {
    if (signingOut) return;
    setSigningOut(true); setSignOutError('');
    try { await signOut(); }
    catch (failure) { setSignOutError(failure instanceof Error ? failure.message : 'Sign-out failed. Please try again.'); }
    finally { setSigningOut(false); }
  }

  const identity = <div className={styles.identity}>
    <span className={styles.avatar}><UserIcon /></span>
    <div><p className={styles.greeting}>Hi <em>{name}</em></p><span className={styles.identityCaption}>Your space</span></div>
  </div>;
  const navigation = sections.map(item => <Link key={item.id} to={`/account#${item.id}`} preventScrollReset aria-current={section.id === item.id ? 'page' : undefined}>
    <SectionIcon name={item.icon} /><span>{item.label}</span>
  </Link>);
  const signOutButton = <button type="button" className={styles.signOut} disabled={signingOut} onClick={() => void leave()}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H4v16h5M9 12h12m-4-4 4 4-4 4" /></svg>{signingOut ? <LoadingIndicator>Signing out…</LoadingIndicator> : 'Sign out'}
  </button>;

  return <div className={styles.page}>
    <div className={styles.workspace}>
      <aside className={styles.sidebar}>
        {identity}
        <nav className={styles.navigation} aria-label="Account sections">{navigation}</nav>
        <div className={styles.sidebarBottom}>
          <div className={styles.help}><span className={styles.helpIcon}>?</span><div><span>Need a hand?</span><Link to="/help">Help &amp; Support</Link></div></div>
          {admin && <Link className={styles.adminLink} to="/admin">Open admin workspace <ArrowIcon /></Link>}
          {signOutButton}
        </div>
      </aside>
      <div className={styles.mobileTop}>
        {identity}
        <nav ref={mobileNav} className={styles.capsules} aria-label="Account sections">{navigation}</nav>
      </div>
      <div className={styles.content}>
        {!orderDetail && <Link className={styles.returnLink} to="/gifts"><ArrowIcon />Back to the gift store</Link>}
        <header className={`${styles.sectionHeader} ${orderDetail ? styles.orderDetailHeader : ''}`}>
          <div><h1 ref={heading} tabIndex={-1}>{orderDetail ? 'Order details' : section.label}</h1>{!orderDetail && <p>{section.description}</p>}</div>
          {section.id === 'orders' && !orderDetail && <Link className={styles.explore} to="/gifts">Explore gifts<ArrowIcon /></Link>}
        </header>
        {section.id === 'account-settings' ? <section className={styles.settingsPanel} aria-label="Personal details"><ProfileForm showSignOut={false} /></section> : section.id === 'reviews' ? <div className={styles.reviewPanel}><AccountReviews /></div> : <AccountOrders key={user?.id} section={section.id} onOrderViewChange={setViewingOrder} />}
        <footer className={styles.footer}>
          <p>Your gifts. Your details. Your own little corner.</p>
          <div className={styles.mobileUtilities}><Link to="/help">Help &amp; Support</Link>{admin && <Link to="/admin">Admin workspace</Link>}{signOutButton}</div>
          {signOutError && <p role="alert" className={styles.error}>{signOutError}</p>}
        </footer>
      </div>
    </div>
  </div>;
}
