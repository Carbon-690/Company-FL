import { LoadingIndicator } from './LoadingSkeleton';
import { useState, type FormEvent } from 'react';
import { backendRequest } from '../lib/backend';
import styles from '../styles/backend.module.css';

export function OrderTransfer({ orderId, onChanged }: { orderId: string; onChanged: () => void }) {
  const [transfer, setTransfer] = useState<{ code: string; expires_at: string } | null>(null);
  const [pending, setPending] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function issue() {
    if (pending) return; setPending(true); setError(''); setNotice('');
    try { const result = await backendRequest<{ transfer: { expires_at: string }; code: string }>('transfers.create', { order_id: orderId }); setTransfer({ code: result.code, expires_at: result.transfer.expires_at }); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'A transfer code could not be issued.'); }
    finally { setPending(false); }
  }
  async function revoke() {
    if (pending) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('transfers.revoke', { order_id: orderId }); setTransfer(null); setNotice('The transfer code is revoked.'); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'The transfer code could not be revoked.'); }
    finally { setPending(false); }
  }
  return <div><p className={styles.muted}>The signed-in person who redeems this secret code becomes the owner. Send it privately to your intended recipient. Your original purchase history stays with you.</p>{transfer ? <><label className={styles.form}>One-time transfer code<input readOnly value={transfer.code} onFocus={event => event.currentTarget.select()} autoComplete="off" /></label><p className={styles.muted}>Expires {new Date(transfer.expires_at).toLocaleString()}. This code is shown only here; keep it private.</p></> : <button className={styles.secondary} type="button" onClick={() => void issue()} disabled={pending}>Create private transfer code</button>}<div className={styles.actions}><button className={styles.secondary} type="button" onClick={() => void revoke()} disabled={pending}>Revoke active transfer code</button></div>{pending && <p className={styles.muted}><LoadingIndicator>Updating transfer code…</LoadingIndicator></p>}{error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}</div>;
}
export function RedeemTransfer({ onChanged }: { onChanged: () => void }) {
  const [code, setCode] = useState(''), [pending, setPending] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function redeem(event: FormEvent) {
    event.preventDefault(); if (pending || !code.trim()) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('transfers.redeem', { code: code.trim() }); setCode(''); setNotice('Gift ownership has been transferred to your account.'); onChanged(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This transfer code could not be redeemed.'); }
    finally { setPending(false); }
  }
  return <section className={styles.panel}><h2>Received an ownership code?</h2><form className={styles.form} onSubmit={redeem}><label>Private transfer code<input type="password" value={code} autoComplete="off" maxLength={128} onChange={event => setCode(event.target.value)} required disabled={pending} /></label><button className={styles.secondary} disabled={pending}>{pending ? <LoadingIndicator>Checking code…</LoadingIndicator> : 'Claim gift ownership'}</button></form>{error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}</section>;
}
