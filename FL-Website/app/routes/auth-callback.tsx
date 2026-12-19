import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { signInReturn } from '../auth/sign-in-return';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { AccountPaper } from '../components/AccountPaper';

export const meta = () => [
  { title: 'Signing you in — Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
  { name: 'referrer', content: 'no-referrer' },
];

export default function AuthCallbackPage() {
  const { finishGoogleSignIn } = useAuth();
  const navigate = useNavigate();
  const exchange = useRef<Promise<void> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!exchange.current) {
      const parameters = new URLSearchParams(window.location.search);
      const code = parameters.get('code');
      // Remove authorization codes and provider details from browser history.
      window.history.replaceState(window.history.state, '', '/auth/callback');
      exchange.current = code && !parameters.has('error')
        ? finishGoogleSignIn(code)
        : Promise.reject(new Error('Sign-in was not completed. Please try again.'));
    }
    exchange.current.then(() => {
      if (active) {
        let returnTo = '/account';
        try {
          const saved = window.sessionStorage.getItem('foreverlink:auth-return');
          window.sessionStorage.removeItem('foreverlink:auth-return');
          if (saved) returnTo = signInReturn(saved) ?? returnTo;
        } catch { /* Account is a safe fallback if storage is unavailable. */ }
        navigate(returnTo, { replace: true });
      }
    }).catch(() => {
      if (active) setError('Google sign-in couldn’t be completed. Please start again from your account.');
    });
    return () => { active = false; };
  }, [finishGoogleSignIn, navigate]);

  return <AccountPaper title={error ? <>Let’s try<br /><em>that again.</em></> : <>A moment,<br /><em>just for you.</em></>}>
    {error ? <>
      <p role="alert">{error}</p>
      <Link to="/account" replace>Return to sign in</Link>
    </> : <LoadingSkeleton variant="form" count={2} label="Finishing your sign-in…" />}
  </AccountPaper>;
}
