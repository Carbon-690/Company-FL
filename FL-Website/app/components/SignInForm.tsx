import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { ArrowIcon } from './icons';
import styles from './AccountDialog.module.css';

export function SignInForm() {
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
  useEffect(() => { if (codeSent) codeInput.current?.focus(); }, [codeSent]);
  useEffect(() => {
    if (!resendAt) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [resendAt]);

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
      setNotice('Your sign-in code has been sent. Check your inbox and spam folder.');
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
    try { await verifyEmailCode(email, code.trim()); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'That code couldn’t be verified. Please try again.'); }
    finally { setPending(null); }
  }

  async function continueWithGoogle() {
    if (disabled) return;
    setError('');
    setPending('google');
    try { await signInWithGoogle(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Google sign-in couldn’t start. Please try again.'); }
    finally { setPending(null); }
  }

  return <div className={styles.authForm}>
    {!configured && <p className={styles.notice} role="status">Sign-in is being set up. Please try again later.</p>}
    {codeSent ? <>
      <form className={styles.emailForm} onSubmit={verifyCode}>
        <label htmlFor={`${id}-code`}>Your email code</label>
        <input ref={codeInput} id={`${id}-code`} name="code" type="text" inputMode="numeric" pattern="[0-9]{6,10}" minLength={6} maxLength={10} autoComplete="one-time-code" required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} aria-describedby={`${id}-code-help`} disabled={!!pending} />
        <p id={`${id}-code-help`}>Enter the one-time code sent to <strong>{email}</strong>.</p>
        <button className={styles.primary} type="submit" disabled={disabled}>{pending === 'verify' ? <LoadingIndicator>Verifying…</LoadingIndicator> : 'Verify and sign in'}<ArrowIcon /></button>
      </form>
      <div className={styles.formActions}>
        <button type="button" className={styles.textButton} disabled={disabled || secondsLeft > 0} onClick={() => void sendCode()}>{pending === 'email' ? <LoadingIndicator>Sending…</LoadingIndicator> : secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}</button>
        <button type="button" className={styles.textButton} disabled={!!pending} onClick={() => { setCodeSent(false); setCode(''); setNotice(''); setError(''); }}>Use a different email</button>
      </div>
    </> : <>
      <button type="button" className={styles.google} onClick={() => void continueWithGoogle()} disabled={disabled}>
        <span className={styles.googleMark} aria-hidden="true">G</span>{pending === 'google' ? <LoadingIndicator>Opening Google…</LoadingIndicator> : 'Continue with Google'}
      </button>
      <div className={styles.divider}><span>or</span></div>
      {emailOpen ? <form className={styles.emailForm} onSubmit={sendCode}>
        <label htmlFor={`${id}-email`}>Your email address</label>
        <input ref={emailInput} id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} disabled={!!pending} />
        <p>Use a one-time code. No password to remember.</p>
        <button type="submit" className={styles.primary} disabled={disabled}>{pending === 'email' ? <LoadingIndicator>Sending code…</LoadingIndicator> : 'Send sign-in code'}<ArrowIcon /></button>
      </form> : <button type="button" className={styles.emailButton} disabled={disabled} onClick={() => setEmailOpen(true)}>Continue with email<ArrowIcon /></button>}
    </>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    <p className={styles.footnote}>New here? The same sign-in will create your account.</p>
  </div>;
}
