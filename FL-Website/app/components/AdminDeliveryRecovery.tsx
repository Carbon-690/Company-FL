import { LoadingIndicator } from './LoadingSkeleton';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import styles from './AdminPanels.module.css';

export function AdminDeliveryRecovery({ job, ambiguous, disabled, insideTask = false, markLabel = 'Mark as sent', onConfirming, onSaved }: {
  job: { id: string; order_id?: string; channel?: string; delivery_mode?: string; can_mark_sent?: boolean; manual_sent_at?: string | null; whatsapp_task?: boolean };
  markLabel?: string; onConfirming?: (busy: boolean) => void;
  ambiguous: boolean; disabled: boolean; insideTask?: boolean; onSaved: (notice: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'consent' | 'reconcile' | null>(null);
  const [evidence, setEvidence] = useState(''), [outcome, setOutcome] = useState('not_sent');
  const [reference, setReference] = useState(''), [acceptedAt, setAcceptedAt] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function markSent() {
    if (busy || disabled || !job.can_mark_sent) return;
    setBusy(true); onConfirming?.(true); setError('');
    try {
      await backendRequest('admin.delivery.mark_sent', { job_id: job.id });
      await onSaved('WhatsApp marked as sent manually. Recipient delivery has not been independently confirmed.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The manual send could not be recorded.'); }
    finally { setBusy(false); onConfirming?.(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || disabled || !mode) return;
    setBusy(true); setError('');
    try {
      if (mode === 'consent') {
        await backendRequest('admin.delivery.consent', { order_id: job.order_id, evidence });
        await onSaved('Recipient opt-in recorded. Eligible WhatsApp delivery can resume.');
      } else {
        await backendRequest('admin.delivery.reconcile', { job_id: job.id, outcome, evidence, ...(outcome === 'accepted' ? { provider_reference: reference, accepted_at: new Date(acceptedAt).toISOString() } : {}) });
        await onSaved('Provider outcome recorded. Delivery status has been reconciled.');
      }
      setMode(null); setEvidence(''); setReference(''); setAcceptedAt('');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The verified evidence could not be saved.'); }
    finally { setBusy(false); }
  }
  return <>
    <div className={styles.recordActions}>
      {job.delivery_mode === 'manual_whatsapp' && job.can_mark_sent && (
        job.whatsapp_task && !insideTask
          ? <Link className={styles.secondary} to={`/admin?deliveryJob=${job.id}#whatsapp`}>Review delivery</Link>
          : <button type="button" className={styles.secondary} disabled={disabled || busy} onClick={() => void markSent()}>{busy ? <LoadingIndicator>Saving…</LoadingIndicator> : markLabel}</button>
      )}
      {job.order_id && job.channel === 'whatsapp' && job.delivery_mode !== 'manual_whatsapp' && <button type="button" className={styles.secondary} disabled={disabled || busy} onClick={() => { setMode('consent'); setEvidence(''); setError(''); }}>Record WhatsApp opt-in</button>}
      {ambiguous && <button type="button" className={styles.secondary} disabled={disabled || busy} onClick={() => { setMode('reconcile'); setEvidence(''); setError(''); }}>Reconcile provider outcome</button>}
    </div>
    {job.delivery_mode === 'manual_whatsapp' && (job.manual_sent_at || !job.whatsapp_task) && <p className={styles.footnote}>{job.manual_sent_at ? `Sent manually · ${new Date(job.manual_sent_at).toLocaleString()}` : 'Check the current contact in Operations, then use the request email to open the purchaser’s chat in Forever Link’s WhatsApp Business account. Mark as sent only after pressing Send in WhatsApp.'}</p>}
    {mode && <form className={styles.settingForm} onSubmit={save}>
      {mode === 'consent' ? <label>Opt-in evidence reference<input value={evidence} required minLength={10} maxLength={500} disabled={busy} onChange={event => setEvidence(event.target.value)} placeholder="Recipient request or support ticket reference" /></label> : <>
        <label>Verified provider outcome<select aria-label="Verified provider outcome" value={outcome} disabled={busy} onChange={event => setOutcome(event.target.value)}><option value="not_sent">Provider confirmed no message was accepted</option><option value="accepted">Provider confirmed message acceptance</option></select></label>
        {outcome === 'accepted' && <><label>Provider message reference<input value={reference} required maxLength={300} disabled={busy} onChange={event => setReference(event.target.value)} /></label><label>Provider acceptance time<input type="datetime-local" required value={acceptedAt} disabled={busy} onChange={event => setAcceptedAt(event.target.value)} /></label></>}
        <label>Reconciliation evidence reference<input value={evidence} required minLength={10} maxLength={500} disabled={busy} onChange={event => setEvidence(event.target.value)} /></label>
      </>}
      <p className={styles.footnote}>{mode === 'consent' ? 'Record only recipient permission you have verified. A purchaser entering someone’s number is insufficient.' : 'Check provider records before saving. Marking an accepted message as unsent can cause a duplicate.'}</p>
      <button className={styles.secondary} disabled={busy || disabled}>{busy ? <LoadingIndicator>Saving…</LoadingIndicator> : mode === 'consent' ? 'Save verified opt-in' : 'Save reconciliation'}</button>
      <button type="button" className={styles.secondary} disabled={busy} onClick={() => setMode(null)}>Cancel</button>
    </form>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </>;
}
