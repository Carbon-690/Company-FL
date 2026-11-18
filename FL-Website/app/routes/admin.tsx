import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { SignInForm } from '../components/SignInForm';
import { AdminWorkspace } from '../components/AdminWorkspace';
import { backendRequest } from '../lib/backend';
import styles from './admin.module.css';

export const meta = () => [{ title: 'Administration — Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }];

export default function AdminPage() {
  const { user, loading } = useAuth();
  const [access, setAccess] = useState<{ userId: string; allowed: boolean } | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setAccess(null); setError('');
    if (!user) return;
    backendRequest<{ is_admin: boolean }>('admin.status').then(result => { if (active) setAccess({ userId: user.id, allowed: result.is_admin === true }); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Administration access could not be checked. Please try again.'); });
    return () => { active = false; };
  }, [user?.id, revision]);
  const checked = access?.userId === user?.id;
  if (user && !loading && checked && access?.allowed) return <AdminWorkspace key={user.id} />;
  return <div className={styles.gate}>
    <Link className={styles.back} to="/account">← Back to your account</Link>
    {loading || (user && !checked && !error) ? <LoadingSkeleton variant="section" label="Checking administration access…" /> : <section className={styles.accessPanel}>
      <h1>Admin access required</h1>
      {!user ? <><p className={styles.muted}>Sign in with your authorized Forever Link account.</p><SignInForm /></> : error ? <><p role="alert" className={styles.muted}>{error}</p><button className={styles.retry} type="button" onClick={() => setRevision(value => value + 1)}>Try again</button></> : <p className={styles.muted}>Your account does not have administration access.</p>}
    </section>}
  </div>;
}
