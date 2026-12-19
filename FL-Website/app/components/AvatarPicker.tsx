import { useId, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { avatarNames, isAvatarId } from '../lib/avatars';
import { Avatar } from './Avatar';
import styles from './AvatarPicker.module.css';

export function AvatarPicker({ current, disabled }: { current?: number; disabled: boolean }) {
  const { saveProfile } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [choice, setChoice] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function open() {
    setError('');
    setSaved(false);
    setChoice(isAvatarId(current) ? current : 1);
    dialog.current?.showModal();
    requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('input:checked')?.focus());
  }

  async function save() {
    if (saving || disabled || choice === current) return;
    setSaving(true);
    setError('');
    try {
      await saveProfile({ avatarId: choice });
      dialog.current?.close();
      setSaved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t save your picture. Try again.');
    } finally { setSaving(false); }
  }

  return <div className={styles.picker}>
    <button type="button" className={styles.edit} aria-haspopup="dialog" aria-label="Change profile picture" onClick={open} disabled={disabled}>
      <Avatar id={current} size="100%" />
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M4 16 16 4q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1zM14 6l4 4M4 16l4 4" />
      </svg>
    </button>
    <span aria-live="polite" className={styles.status}>{saved ? 'Profile picture saved.' : ''}</span>
    <dialog className={styles.dialog} ref={dialog} aria-labelledby={heading}
      onCancel={event => { if (saving) event.preventDefault(); }}
      onClick={event => { if (event.target === event.currentTarget && !saving) event.currentTarget.close(); }}>
      <div className={styles.paper}>
        <header>
          <h2 id={heading}>Choose a picture</h2>
          <p>This appears on your profile and all your reviews.</p>
        </header>
        <div className={styles.grid} role="radiogroup" aria-label="Profile pictures">
          {avatarNames.map((name, i) => <label key={name}>
            <input type="radio" name="profile-picture" aria-label={name} checked={choice === i + 1}
              disabled={saving} onChange={() => { setChoice(i + 1); setError(''); }} />
            <Avatar id={i + 1} size="100%" />
          </label>)}
        </div>
        <footer>
          {error && <p role="alert">{error}</p>}
          <button type="button" disabled={saving} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" disabled={saving || disabled || choice === current} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save picture'}
          </button>
        </footer>
      </div>
    </dialog>
  </div>;
}
