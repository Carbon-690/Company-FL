import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import styles from './AccountDialog.module.css';

export function SignInForm({ destination, onAuthenticate, emailIcon }: {
  destination?: string;
  onAuthenticate?: (started: boolean) => void;
  emailIcon?: ReactNode;
} = {}) {
  const { configured, loading, sendEmailCode, verifyEmailCode, signInWithGoogle } = useAuth();
  const id = useId();
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState<'google' | 'email' | 'verify' | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const disabled = !!pending || loading || !configured;

  useEffect(() => { if (emailOpen && !codeSent) emailInput.current?.focus(); }, [emailOpen, codeSent]);
  useEffect(() => {
    if (!codeSent || pending) return;
    codeInput.current?.focus();
    if (error) codeInput.current?.select();
  }, [codeSent, pending, error]);
  useEffect(() => {
    if (!resendAt || !codeSent) return;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) setResendAt(0);
    };
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [resendAt, codeSent]);

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    if (disabled || (codeSent && secondsLeft > 0)) return;
    setError('');
    setNotice('');
    setPending('email');
    try {
      const address = email.trim();
      await sendEmailCode(address);
      setEmail(address);
      setCodeSent(true);
      setCode('');
      setSecondsLeft(60);
      setResendAt(Date.now() + 60_000);
      setNotice(codeSent ? 'We sent a new code. Use the latest email.' : '');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'We couldn’t send your code. Please try again.');
    } finally { setPending(null); }
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
    setError('');
    setNotice('');
    setPending('verify');
    try { onAuthenticate?.(true); await verifyEmailCode(email, code.trim()); }
    catch (failure) { onAuthenticate?.(false); setError(failure instanceof Error ? failure.message : 'That code couldn’t be verified. Please try again.'); }
    finally { setPending(null); }
  }

  async function continueWithGoogle() {
    if (disabled) return;
    setError('');
    setPending('google');
    try { onAuthenticate?.(true); await signInWithGoogle(destination); }
    catch (failure) { onAuthenticate?.(false); setError(failure instanceof Error ? failure.message : 'Google sign-in couldn’t start. Please try again.'); }
    finally { setPending(null); }
  }

  return <div className={styles.authForm}>
    {!configured && <p className={styles.notice} role="status">Sign-in is being set up. Please try again later.</p>}
    {codeSent ? <>
      <form className={styles.emailForm} onSubmit={verifyCode}>
        <label htmlFor={`${id}-code`}>Your email code</label>
        <input ref={codeInput} id={`${id}-code`} name="code" type="text" inputMode="numeric" pattern="[0-9]{6,10}" minLength={6} maxLength={10} autoComplete="one-time-code" required value={code} onChange={event => { setCode(event.target.value.replace(/\D/g, '')); setError(''); }}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : `${id}-code-help`} disabled={!!pending} />
        {error ? <p className={styles.notice} id={`${id}-error`} role="alert">{error}</p>
          : <p id={`${id}-code-help`}>We sent a one-time code to <strong>{email}</strong>. Check your spam folder too.</p>}
        <button className={styles.primary} type="submit" disabled={disabled}>{pending === 'verify' ? <LoadingIndicator>Verifying…</LoadingIndicator> : 'Verify and sign in'}<InkArrow /></button>
      </form>
      <div className={styles.formActions}>
        <button type="button" className={styles.textButton} disabled={disabled || secondsLeft > 0} onClick={() => void sendCode()}>{pending === 'email' ? <LoadingIndicator>Sending…</LoadingIndicator> : secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}</button>
        <button type="button" className={styles.textButton} disabled={!!pending} onClick={() => { setCodeSent(false); setCode(''); setNotice(''); setError(''); }}>Use a different email</button>
      </div>
    </> : <>
      <button type="button" className={styles.google} onClick={() => void continueWithGoogle()} disabled={disabled}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92C17.13 18.02 14.1 18.64 12 18.64a6.64 6.64 0 1 1 4.68-11.39l3.15-3.15A10.98 10.98 0 1 0 12 23c6.36 0 10.56-4.47 10.56-10.75Z" />
        </svg>
        {pending === 'google' ? <LoadingIndicator>Opening Google…</LoadingIndicator> : 'Continue with Google'}
      </button>
      <div className={styles.divider}><span>or</span></div>
      {emailOpen ? <form className={styles.emailForm} onSubmit={sendCode}>
        <label htmlFor={`${id}-email`}>Your email address</label>
        <input ref={emailInput} id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} disabled={!!pending} />
        <p>Use a one-time code. No password to remember.</p>
        <button type="submit" className={styles.primary} disabled={disabled}>{pending === 'email' ? <LoadingIndicator>Sending code…</LoadingIndicator> : 'Send sign-in code'}<InkArrow /></button>
      </form> : <button type="button" className={styles.emailButton} disabled={disabled} onClick={() => setEmailOpen(true)}>{emailIcon ?? <OccasionIcon name="sorry" />}Continue with email</button>}
    </>}
    {!codeSent && error && <p className={styles.notice} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {!codeSent && <p className={styles.footnote}>New here? Signing in creates your account.</p>}
  </div>;
}
