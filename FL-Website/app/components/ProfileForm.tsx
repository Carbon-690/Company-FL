import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { whatsAppNumberForInput } from '../lib/whatsapp-number';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import { TopicIcon } from './HelpArtwork';
import { AvatarPicker } from './AvatarPicker';
import styles from './ProfileForm.module.css';

export function ProfileForm({ showSignOut = true }: { showSignOut?: boolean } = {}) {
  const { user, profile, profileLoading, error: profileError, saveProfile, refreshProfile, signOut } = useAuth();
  const id = useId();
  const savedUsername = profile?.username?.startsWith('fl_') && profile.username.length === 35 ? '' : profile?.username ?? '';
  const savedName = profile?.display_name ?? '';
  const savedNumber = whatsAppNumberForInput(profile?.whatsapp_number);
  const [username, setUsername] = useState(savedUsername);
  const [displayName, setDisplayName] = useState(savedName);
  const [whatsappNumber, setWhatsappNumber] = useState(savedNumber);
  const changed = username !== savedUsername || displayName !== savedName || whatsappNumber !== savedNumber;
  const [pending, setPending] = useState<'save' | 'signout' | 'retry' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function resetFields() {
    setUsername(savedUsername);
    setDisplayName(savedName);
    setWhatsappNumber(savedNumber);
    setError('');
  }
  useEffect(resetFields, [profile?.id, savedUsername, savedName, savedNumber]);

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

  const identity = savedName.trim() || savedUsername || user.email?.split('@')[0] || 'Your account';
  return <div className={styles.profile}>
    <div className={styles.identity}>
      <AvatarPicker key={user.id} current={profile?.avatar_id} disabled={!profile || !!pending || profileLoading} />
      <div><h2>{identity}</h2><div className={styles.email}>
        <span>{user.email}</span>
        <strong>
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="8" fill="currentColor" />
            <path d="m4 8 3 3 5-6" stroke="#fff" strokeWidth="1.6" fill="none" />
          </svg> Verified email
        </strong>
      </div></div>
      <OccasionIcon name="sorry" />
    </div>
    {profileLoading && (profile ? <LoadingIndicator>Updating your details…</LoadingIndicator> : <LoadingSkeleton variant="form" label="Loading your details…" />)}
    {profile ? <>
      <form className={styles.form} onSubmit={save} onChange={() => { setNotice(''); setError(''); }}>
        <section>
          <div className={styles.intro}>
            <h3><OccasionIcon name="custom" />Public profile</h3>
            <p>Your picture and username appear beside your reviews.</p>
          </div>
          <div>
            <label htmlFor={`${id}-username`}>Your username</label>
            <input id={`${id}-username`} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={24} required pattern="[A-Za-z][A-Za-z0-9_]{2,23}" value={username} onChange={event => setUsername(event.target.value)} aria-describedby={`${id}-username-help`} disabled={!!pending || profileLoading} />
            <p id={`${id}-username-help`}>Start with a letter. Use 3–24 lowercase letters, numbers or underscores.</p>
          </div>
        </section>
        <section>
          <div className={styles.intro}>
            <h3><TopicIcon topic="account" />Personal details</h3>
            <p>Choose how we greet you and where we can reach you.</p>
          </div>
          <div>
            <label htmlFor={`${id}-name`}>Your name <span>(optional)</span></label>
            <input id={`${id}-name`} name="displayName" autoComplete="name" maxLength={80} value={displayName} onChange={event => setDisplayName(event.target.value)} disabled={!!pending || profileLoading} />
            <label htmlFor={`${id}-whatsapp`}>WhatsApp number <span>(optional)</span></label>
            <input id={`${id}-whatsapp`} name="whatsappNumber" type="tel" autoComplete="tel-national" maxLength={32} placeholder="98765 43210" value={whatsappNumber} onChange={event => setWhatsappNumber(event.target.value)} aria-describedby={`${id}-whatsapp-help`} disabled={!!pending || profileLoading} />
            <p id={`${id}-whatsapp-help`}>Clear the field to remove your number. Saving it won’t verify it.</p>
          </div>
        </section>
        <div className={styles.actions}>
          {changed && <button type="button" className={styles.reset} onClick={resetFields} disabled={!!pending || profileLoading}>Discard changes</button>}
          <button className={styles.primary} type="submit" disabled={!!pending || profileLoading}>{pending === 'save' ? <LoadingIndicator>Saving…</LoadingIndicator> : <>Save details <InkArrow /></>}</button>
        </div>
      </form>
    </> : !profileLoading ? <>
      <p className={styles.notice} role="alert">{profileError || 'Your account is signed in, but your details couldn’t be loaded.'}</p>
      <button className={styles.primary} type="button" onClick={() => void retry()} disabled={!!pending || profileLoading}>{pending === 'retry' ? <LoadingIndicator>Loading…</LoadingIndicator> : 'Try loading details again'}</button>
    </> : null}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {showSignOut && <button type="button" className={styles.reset} onClick={() => void leaveAccount()} disabled={!!pending || profileLoading}>{pending === 'signout' ? <LoadingIndicator>Signing out…</LoadingIndicator> : 'Sign out'}</button>}
  </div>;
}
