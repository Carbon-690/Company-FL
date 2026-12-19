import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useEffect, useState } from 'react';
import { AccountPaper } from '../components/AccountPaper';
import { useAuth } from '../auth/AuthProvider';
import { SignInForm } from '../components/SignInForm';
import { AdminWorkspace } from '../components/AdminWorkspace';
import { backendRequest } from '../lib/backend';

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
  const checking = loading || (user && !checked && !error);
  return <AccountPaper admin title={checking ? 'Checking access…' : <>Admin access <em>required</em></>}>
    {checking ? <LoadingSkeleton variant="section" label="Checking administration access…" /> : !user ? <>
      <p>Sign in with your authorized Forever Link account.</p>
      <SignInForm />
    </> : error ? <>
      <p role="alert">{error}</p>
      <button type="button" onClick={() => setRevision(value => value + 1)}>Try again</button>
    </> : <p>Your account does not have administration access.</p>}
  </AccountPaper>;
}
