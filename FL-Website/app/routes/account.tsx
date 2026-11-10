import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { AccountOrders } from '../components/AccountOrders';
import backendStyles from '../styles/backend.module.css';
import { ProfileForm } from '../components/ProfileForm';
import { SignInForm } from '../components/SignInForm';
import styles from './account.module.css';

export const meta = () => [
  { title: 'Your account — Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
];

export default function AccountPage() {
  const { user, loading } = useAuth();
  return <section className={`${styles.page} ${user ? backendStyles.workspace : ''}`} style={user ? { width: 'min(1120px, calc(100% - 32px))' } : undefined}>
    <Link className={styles.returnLink} to="/gifts">← Back to the gift store</Link>
    <div className={styles.card}>
      <span className={styles.eyebrow}>YOUR SPACE</span>
      <h1>{user ? <>A little space<br /><em>for you.</em></> : <>A little closer.<br /><em>Welcome.</em></>}</h1>
      <p className={styles.description}>{user ? 'Your orders, custom requests, and account details, together.' : 'Sign in or create your Forever Link account with Google or a one-time email code.'}</p>
      {loading ? <p role="status">Checking your account…</p> : user ? <ProfileForm /> : <SignInForm />}
    </div>
    {user && !loading && <AccountOrders key={user.id} />}
  </section>;
}
