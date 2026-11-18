import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { AccountWorkspace } from '../components/AccountWorkspace';
import { SignInForm } from '../components/SignInForm';
import styles from './account.module.css';

export const meta = () => [
  { title: 'Your account — Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
];

export default function AccountPage() {
  const { user, loading } = useAuth();
  if (user && !loading) return <AccountWorkspace />;
  return <section className={styles.page}>
    <Link className={styles.returnLink} to="/gifts">← Back to the gift store</Link>
    <div className={styles.card}>
      <span className={styles.eyebrow}>YOUR SPACE</span>
      <h1>A little closer.<br /><em>Welcome.</em></h1>
      <p className={styles.description}>Sign in or create your Forever Link account with Google or a one-time email code.</p>
      {loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : <SignInForm />}
    </div>
  </section>;
}
