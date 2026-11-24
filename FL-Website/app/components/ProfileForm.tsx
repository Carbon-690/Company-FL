import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { whatsAppNumberForInput } from '../lib/whatsapp-number';
import styles from './AccountDialog.module.css';

export function ProfileForm({ showSignOut = true }: { showSignOut?: boolean } = {}) {
  const { user, profile, profileLoading, error: profileError, saveProfile, refreshProfile, signOut } = useAuth();
  const id = useId();
  const [username, setUsername] = useState(profile?.username?.startsWith('fl_') && profile.username.length === 35 ? '' : profile?.username ?? '');
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(() => whatsAppNumberForInput(profile?.whatsapp_number));
  const [pending, setPending] = useState<'save' | 'signout' | 'retry' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setUsername(profile?.username?.startsWith('fl_') && profile.username.length === 35 ? '' : profile?.username ?? '');
    setDisplayName(profile?.display_name ?? '');
    setWhatsappNumber(whatsAppNumberForInput(profile?.whatsapp_number));
  }, [profile?.id, profile?.username, profile?.display_name, profile?.whatsapp_number]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending || profileLoading || !profile) return;
    setPending('save');
    setError('');
    setNotice('');
    try { await saveProfile({ username, displayName, whatsappNumber }); setNotice('Your details have been saved.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your details couldn’t be saved. Please try again.'); }
    finally { setPending(null); }
  }

  async function retry() {
    setPending('retry');
    setError('');
    try { await refreshProfile(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your details couldn’t be loaded. Please try again.'); }
    finally { setPending(null); }
  }

  async function leaveAccount() {
    setPending('signout');
    setError('');
    setNotice('');
    try { await signOut(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Sign-out failed. Please try again.'); }
    finally { setPending(null); }
  }

  if (!user) return null;

  return <div className={styles.profile}>
    <div className={styles.identity}><span>Verified email</span><strong>{user.email}</strong></div>
    {profileLoading && <>{profile ? <LoadingIndicator>Updating your details…</LoadingIndicator> : <LoadingSkeleton variant="form" label="Loading your details…" />}</>}{profile ? <>
      <form className={styles.emailForm} onSubmit={save}>
        <label htmlFor={`${id}-username`}>Your username</label>
        <input id={`${id}-username`} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={24} required pattern="[A-Za-z][A-Za-z0-9_]{2,23}" value={username} onChange={event => { setUsername(event.target.value); setNotice(''); }} aria-describedby={`${id}-username-help`} disabled={!!pending || profileLoading} />
        <p id={`${id}-username-help`}>Choose 3–24 letters, numbers or underscores, starting with a letter. Usernames use lowercase letters and may appear beside your reviews.</p>
        <label htmlFor={`${id}-name`}>Your name <span className={styles.optional}>(optional)</span></label>
        <input id={`${id}-name`} name="displayName" autoComplete="name" maxLength={80} value={displayName} onChange={event => { setDisplayName(event.target.value); setNotice(''); }} disabled={!!pending || profileLoading} />
        <label className={styles.spacedLabel} htmlFor={`${id}-whatsapp`}>WhatsApp number <span className={styles.optional}>(optional)</span></label>
        <input id={`${id}-whatsapp`} name="whatsappNumber" type="tel" autoComplete="tel-national" maxLength={32} placeholder="98765 43210" value={whatsappNumber} onChange={event => { setWhatsappNumber(event.target.value); setNotice(''); }} aria-describedby={`${id}-whatsapp-help`} disabled={!!pending || profileLoading} />
        <p id={`${id}-whatsapp-help`}>You can leave this blank or remove it later. Saving a number does not verify it.</p>
        <button className={styles.primary} type="submit" disabled={!!pending || profileLoading}>{pending === 'save' ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save details'}</button>
      </form>
    </> : !profileLoading ? <>
      <p className={styles.notice} role="alert">{profileError || 'Your account is signed in, but your details couldn’t be loaded.'}</p>
      <button className={styles.emailButton} type="button" onClick={() => void retry()} disabled={!!pending || profileLoading}>{pending === 'retry' ? <LoadingIndicator>Loading…</LoadingIndicator> : 'Try loading details again'}</button>
    </> : null}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {showSignOut && <button type="button" className={styles.signOut} onClick={() => void leaveAccount()} disabled={!!pending || profileLoading}>{pending === 'signout' ? <LoadingIndicator>Signing out…</LoadingIndicator> : 'Sign out'}</button>}
  </div>;
}
