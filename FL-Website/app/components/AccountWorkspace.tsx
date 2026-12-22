import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest } from '../lib/backend';
import { orderIdPattern } from '../auth/sign-in-return';
import { AccountOrders, CheckoutOrder } from './AccountOrders';
import { AccountReviews } from './AccountReviews';
import { LoadingIndicator } from './LoadingSkeleton';
import { ProfileForm } from './ProfileForm';
import { InkArrow } from './StorefrontArtwork';
import { Workspace } from './Workspace';
import styles from './AccountWorkspace.module.css';

const sections = [
  { id: 'orders', label: 'My orders', description: '' },
  { id: 'custom-requests', label: 'Custom requests', description: '' },
  { id: 'payments', label: 'Payments', description: '' },
  { id: 'reviews', label: 'Reviews', description: '' },
  { id: 'account-settings', label: 'Account settings', description: '' },
] as const;

export function AccountWorkspace() {
  const { user, profile, signOut } = useAuth();
  const { hash, state } = useLocation();
  const selection = state?.accountRecord;
  const section = sections.find(item => item.id === hash.slice(1)) ?? sections[0];
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [admin, setAdmin] = useState(false);
  const [record, setRecord] = useState<'orders' | 'custom-requests' | null>(null);
  const checkout = section.id === 'orders' && selection?.section === 'orders' && selection.from === 'checkout'
    && orderIdPattern.test(selection.id) && typeof selection.productId === 'string';
  const detail = checkout ? 'Order details' : record === section.id ? (record === 'orders' ? 'Order details' : 'Request details') : null;
  const providerName = user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  const name = profile?.display_name?.trim() || (typeof providerName === 'string' ? providerName.trim() : '') || 'there';

  useEffect(() => {
    let active = true;
    backendRequest<{ is_admin: boolean }>('admin.status').then(result => {
      if (active) setAdmin(result.is_admin === true);
    }).catch(() => {});
    return () => { active = false; };
  }, [user?.id]);

  async function leave() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try { await signOut(); }
    catch (failure) { setSignOutError(failure instanceof Error ? failure.message : 'Sign-out failed. Please try again.'); }
    finally { setSigningOut(false); }
  }

  return <Workspace kind="account" name={name} sections={sections}
    section={detail ? { ...section, label: detail } : section}
    utilities={<>
      <Link to="/help">Help &amp; Support <InkArrow /></Link>
      {admin && <Link to="/admin">Admin workspace <InkArrow /></Link>}
      <button type="button" disabled={signingOut} onClick={() => void leave()}>
        {signingOut ? <LoadingIndicator>Signing out…</LoadingIndicator> : 'Sign out'}
      </button>
      {signOutError && <p role="alert">{signOutError}</p>}
    </>}
    actions={section.id === 'orders' && !detail && <Link className={styles.explore} to="/gifts">Explore gifts <InkArrow /></Link>}>
    {section.id === 'account-settings'
      ? <section className={styles.settingsPanel} aria-label="Personal details"><ProfileForm showSignOut={false} /></section>
      : section.id === 'reviews' ? <AccountReviews />
      : checkout && user ? <CheckoutOrder key={selection.id} id={selection.id} userId={user.id}
        productId={selection.productId} saved={selection.saved === true} />
      : <AccountOrders section={section.id} onRecordChange={setRecord} />}
  </Workspace>;
}
