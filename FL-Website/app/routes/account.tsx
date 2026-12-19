import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useLocation } from 'react-router';
import { AccountPaper } from '../components/AccountPaper';
import { useAuth } from '../auth/AuthProvider';
import { AccountWorkspace } from '../components/AccountWorkspace';
import { SignInForm } from '../components/SignInForm';

export const meta = () => [
  { title: 'Your account — Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
];

export default function AccountPage() {
  const { hash } = useLocation();
  const { user, loading } = useAuth();
  if (user && !loading) return <AccountWorkspace key={user.id} />;
  return <AccountPaper title={<>A little closer.<br /><em>Welcome.</em></>}>
    {loading ? <LoadingSkeleton variant="form" count={2} label="Checking your account…" /> : <>
      <p>{hash === '#account-settings' ? 'Sign in to manage your profile and contact details.' :
        'Sign in with the email you used for your gifts to find your orders and drafts.'}</p>
      <SignInForm />
    </>}
  </AccountPaper>;
}
