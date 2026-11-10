import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { backendRequest, statusLabel } from '../lib/backend';
import styles from '../styles/backend.module.css';

type Job = { id: string; kind: string; status: string; attempts: number; available_at?: string; last_error?: string | null };
type Delivery = { id: string; order_id: string; channel: string; purpose: string; status: string; accepted_at: string | null; delivered_at?: string | null; failed_at?: string | null; created_at: string };
type Operations = { jobs: Job[]; delivery_attempts: Delivery[]; counters: Record<string, number>; settings: Record<string, unknown> };
export function AdminOperations() {
  const [data, setData] = useState<Operations | null>(null), [busyPeriod, setBusyPeriod] = useState(false), [pending, setPending] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const load = useCallback(async () => { const result = await backendRequest<Operations>('admin.operations'); setData(result); setBusyPeriod(result.settings.busy_period === true); }, []);
  useEffect(() => { let active = true; backendRequest<Operations>('admin.operations').then(result => { if (active) { setData(result); setBusyPeriod(result.settings.busy_period === true); } }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Operations could not be loaded.'); }); return () => { active = false; }; }, []);
  async function retry(jobId: string) {
    if (pending) return; setPending(jobId); setError(''); setNotice('');
    try { await backendRequest('admin.jobs.retry', { job_id: jobId }); await load(); setNotice('The job is queued for a safe retry.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This job could not be retried.'); }
    finally { setPending(''); }
  }
  async function saveSettings(event: FormEvent) {
    event.preventDefault(); if (pending) return; setPending('settings'); setError(''); setNotice('');
    try { await backendRequest('admin.settings.update', { busy_period: busyPeriod }); await load(); setNotice('Admission setting saved.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This setting could not be saved.'); }
    finally { setPending(''); }
  }
  return <>
    <p className={styles.notice}>Hosting starts at release. Paid orders keep their saved calendar-month entitlement; free gifts get exactly 24 hours. Access stops at expiry even if content cleanup is still retrying.</p>
    <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={() => { setError(''); void load().catch(failure => setError(failure instanceof Error ? failure.message : 'Operations could not be refreshed.')); }}>Refresh operations</button>
    {data && <>
      <div className={styles.grid}>{Object.entries(data.counters || {}).map(([key,value]) => <article key={key} className={styles.record}><h3>{statusLabel(key)}</h3><strong>{value}</strong></article>)}</div>
      <form className={styles.form} onSubmit={saveSettings}><label className={styles.check}><input type="checkbox" checked={busyPeriod} onChange={event => setBusyPeriod(event.target.checked)} disabled={Boolean(pending)} />Busy period</label><p className={styles.muted}>Free-gift admission remains unavailable while gift creation is unavailable. The allowance is reserved atomically when that flow is enabled.</p><button className={styles.secondary} disabled={Boolean(pending)}>Save admission setting</button></form>
      <h3>Background jobs</h3>{data.jobs.length ? <div className={styles.stack}>{data.jobs.map(job => <article key={job.id} className={styles.record}><span className={styles.reference}>{job.id}</span><div className={styles.row}><h3>{statusLabel(job.kind)}</h3><span className={styles.badge}>{statusLabel(job.status)}</span></div><p className={styles.muted}>{job.attempts} attempts{job.available_at ? ` · Available ${new Date(job.available_at).toLocaleString()}` : ''}</p>{job.last_error && <p className={styles.muted}>{job.last_error}</p>}{job.status === 'failed' && <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={() => void retry(job.id)}>Retry job</button>}</article>)}</div> : <p className={styles.muted}>No background jobs recorded.</p>}
      <h3>Delivery attempts</h3>{data.delivery_attempts.length ? <div className={styles.stack}>{data.delivery_attempts.map(attempt => <article key={attempt.id} className={styles.record}><h3>{statusLabel(attempt.channel)} · {statusLabel(attempt.purpose)}</h3><span className={styles.badge}>{statusLabel(attempt.status)}</span><p className={styles.muted}>{attempt.accepted_at ? `Provider accepted ${new Date(attempt.accepted_at).toLocaleString()}` : 'No provider acceptance recorded.'}</p>{attempt.delivered_at && <p className={styles.muted}>Delivery confirmed {new Date(attempt.delivered_at).toLocaleString()}.</p>}{attempt.failed_at && <p className={styles.muted}>Delivery failure reported {new Date(attempt.failed_at).toLocaleString()}.</p>}</article>)}</div> : <p className={styles.muted}>No delivery attempts recorded.</p>}
    </>}
    <p className={styles.muted}>Waitlist programmes remain inactive. Payment credentials are configured outside this page.</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
  </>;
}
