import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useCatalog } from '../lib/useCatalog';
import { backendRequest, statusLabel } from '../lib/backend';
import { AdminDeliveryRecovery } from './AdminDeliveryRecovery';
import styles from './AdminPanels.module.css';

type Job = { id: string; kind: string; status: string; attempts: number; order_id?: string; channel?: string; available_at?: string; last_error?: string | null; delivery_mode?: string; can_mark_sent?: boolean; manual_sent_at?: string | null; order_reference?: string; whatsapp_task?: boolean };
type Delivery = { id: string; job_id?: string; order_id: string; channel: string; purpose: string; status: string; provider_reference?: string | null; destination?: string | null; destination_masked?: string | null; accepted_at: string | null; delivered_at?: string | null; failed_at?: string | null; created_at: string; delivery_mode?: string };
type Operations = { jobs: Job[]; delivery_attempts: Delivery[]; counters: Record<string, number>; settings: Record<string, unknown> };

const counterDescriptions: Record<string, { label: string; detail: string }> = {
  failed: { label: 'Failed jobs', detail: 'Review errors before retrying' },
  blocked: { label: 'Blocked jobs', detail: 'Awaiting configuration or implementation' },
  overdue: { label: 'Overdue jobs', detail: 'Over 15 minutes past their scheduled time' },
};

function dateTime(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function statusTone(status: string) {
  if (status === 'failed') return 'danger';
  if (status === 'delivered' || status === 'completed') return 'success';
  if (status === 'awaiting_configuration' || status === 'awaiting_implementation' || status === 'uncertain') return 'warning';
  return 'neutral';
}

export function AdminOperations() {
  const [data, setData] = useState<Operations | null>(null);
  const { catalog } = useCatalog();
  const emailReady = catalog?.capabilities.delivery_channels?.email === true;
  const [freeEnabled, setFreeEnabled] = useState(false);
  const [busyPeriod, setBusyPeriod] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const result = await backendRequest<Operations>('admin.operations');
    setData(result);
    setBusyPeriod(result.settings.busy_period === true);
    setFreeEnabled(result.settings.registered_free_enabled === true);
  }, []);

  useEffect(() => {
    let active = true;
    backendRequest<Operations>('admin.operations').then(result => {
      if (active) {
        setData(result);
        setBusyPeriod(result.settings.busy_period === true);
        setFreeEnabled(result.settings.registered_free_enabled === true);
      }
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : 'Operations could not be loaded.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function refresh() {
    if (loading || pending) return;
    setLoading(true);
    setError('');
    try { await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Operations could not be refreshed.'); }
    finally { setLoading(false); }
  }

  async function retry(jobId: string) {
    if (pending || loading) return;
    setPending(jobId);
    setError('');
    setNotice('');
    try {
      await backendRequest('admin.jobs.retry', { job_id: jobId });
      setNotice('The job is queued for a safe retry.');
      try { await load(); }
      catch { setError('The job was queued, but operations could not be refreshed. Refresh to see its latest status.'); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This job could not be retried.'); }
    finally { setPending(''); }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (pending || loading) return;
    setPending('settings');
    setError('');
    setNotice('');
    try {
      await backendRequest('admin.settings.update', { busy_period: busyPeriod, ...(freeEnabled !== (data?.settings.registered_free_enabled === true) ? { registered_free_enabled: freeEnabled } : {}) });
      setNotice('Admission setting saved.');
      try { await load(); }
      catch { setError('The setting was saved, but operations could not be refreshed. Refresh to see the saved setting.'); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This setting could not be saved.'); }
    finally { setPending(''); }
  }

  const disabled = Boolean(pending) || loading;
  const jobs = data ? [...data.jobs].sort((a, b) => Number(b.status === 'failed') - Number(a.status === 'failed')) : [];

  return <div className={styles.panel}>
    <div className={styles.toolbar}>
      <p className={styles.intro}>Monitor background work, delivery receipts, and free-gift admission.</p>
      <button type="button" className={styles.secondary} disabled={disabled} onClick={() => void refresh()}>{loading ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh operations'}</button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}
    {loading && !data && <LoadingSkeleton variant="list" label="Loading operations…" />}
    {!loading && !data && <div className={styles.empty}><h2>Operations are unavailable</h2><p>Refresh operations to try loading the latest records again.</p></div>}
    {data && <>
      <dl className={styles.counterBand} aria-label="Background job counters">
        {Object.entries(data.counters || {}).map(([key, value]) => <div className={styles.counter} key={key}>
          <dt>{counterDescriptions[key]?.label || statusLabel(key)}</dt>
          <dd>{value.toLocaleString()}</dd>
          {counterDescriptions[key] && <dd className={styles.counterDetail}>{counterDescriptions[key].detail}</dd>}
        </div>)}
      </dl>

      <section className={styles.section} aria-labelledby="admission-heading">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>Admission</p><h2 id="admission-heading">Busy-period setting</h2></div><span className={styles.badge} data-tone={data.settings.busy_period === true ? 'warning' : 'neutral'}>{data.settings.busy_period === true ? 'Busy period on' : 'Busy period off'}</span></div>
        <form className={styles.settingForm} onSubmit={saveSettings}>
          <label className={styles.checkboxRow}><input type="checkbox" aria-label="Busy period" checked={busyPeriod} onChange={event => setBusyPeriod(event.target.checked)} disabled={disabled} /><span><strong>Busy period</strong><span>Applies the reduced free-gift allowance when admission is available.</span></span></label>
          <label className={styles.checkboxRow}><input type="checkbox" aria-label="Allow registered free gifts" checked={freeEnabled} onChange={event => setFreeEnabled(event.target.checked)} disabled={disabled || (!emailReady && !freeEnabled)} /><span><strong>Allow registered free gifts</strong><span>Open free claims with the existing daily allowance.</span></span></label>
          <button className={styles.button} disabled={disabled}>{pending === 'settings' ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save admission setting'}</button>
        </form>
        <p className={styles.footnote}>Free-gift admission: {data.settings.registered_free_enabled === true ? 'enabled' : 'unavailable'}. Email delivery must be configured and enabled before opening claims.</p>
      </section>

      <section className={styles.section} aria-labelledby="jobs-heading" aria-busy={loading}>
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>Background work</p><h2 id="jobs-heading">Job activity <span className={styles.count}>{data.jobs.length}</span></h2></div></div>
        <p className={styles.sectionDescription}>Failed jobs appear first. Review the recorded error before retrying.</p>
        {jobs.length ? <ul className={styles.recordList}>{jobs.map(job => <li key={job.id} className={styles.record}>
          <div className={styles.recordHeading}><h3>{statusLabel(job.kind)}</h3><span className={styles.badge} data-tone={statusTone(job.status)}>{statusLabel(job.status)}</span></div>
          <p className={styles.meta}>{job.attempts} {job.attempts === 1 ? 'attempt' : 'attempts'}{job.available_at && <> · Available <time dateTime={job.available_at}>{dateTime(job.available_at)}</time></>}</p>
          <p className={styles.reference}>Job {job.id}</p>
          {job.delivery_mode === 'manual_whatsapp' && <p className={styles.meta}>Manual WhatsApp delivery · Order {job.order_reference || job.order_id}{job.can_mark_sent ? ' · Awaiting manual sending' : ''}</p>}
          {job.last_error && <div className={styles.jobError}><span>Last recorded error</span><p>{job.last_error}</p></div>}
          {job.status === 'failed' && <div className={styles.recordActions}><button type="button" className={styles.secondary} disabled={disabled} onClick={() => void retry(job.id)}>{pending === job.id ? <LoadingIndicator>Queuing retry…</LoadingIndicator> : 'Retry job'}</button></div>}
          <AdminDeliveryRecovery job={job} ambiguous={data.delivery_attempts.some(attempt => attempt.job_id === job.id && ['sending', 'uncertain'].includes(attempt.status))} disabled={disabled} onSaved={async message => { setNotice(message); setError(''); try { await load(); } catch { setError('The evidence was saved. Refresh operations to see the latest status.'); } }} />
        </li>)}</ul> : <div className={styles.empty}><h3>No background jobs recorded</h3><p>New background work will appear here.</p></div>}
      </section>

      <section className={styles.section} aria-labelledby="delivery-heading" aria-busy={loading}>
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>Notifications</p><h2 id="delivery-heading">Delivery attempts <span className={styles.count}>{data.delivery_attempts.length}</span></h2></div></div>
        <p className={styles.sectionDescription}>Provider acceptance and confirmed delivery are separate events.</p>
        {data.delivery_attempts.length ? <ul className={styles.recordList}>{data.delivery_attempts.map(attempt => <li key={attempt.id} className={styles.record}>
          <div className={styles.recordHeading}><h3>{attempt.delivery_mode === 'manual_whatsapp' ? 'Manual WhatsApp request email' : <>{statusLabel(attempt.channel)} <span className={styles.titleSeparator}>/</span> {statusLabel(attempt.purpose)}</>}</h3><span className={styles.badge} data-tone={statusTone(attempt.status)}>{statusLabel(attempt.status)}</span></div>
          {attempt.delivery_mode === 'manual_whatsapp' && <p className={styles.footnote}>These events describe the internal request email. WhatsApp sending is recorded separately above.</p>}
          <p className={styles.meta}>Created <time dateTime={attempt.created_at}>{dateTime(attempt.created_at)}</time></p>
          <p className={styles.reference}>Order {attempt.order_id}</p>
          {(attempt.destination || attempt.destination_masked) && <p className={styles.meta}>Destination {attempt.destination || attempt.destination_masked}</p>}
          {attempt.provider_reference && <p className={styles.reference}>Provider reference {attempt.provider_reference}</p>}
          <dl className={styles.deliveryEvents}>
            <div><dt>Provider acceptance</dt><dd>{attempt.accepted_at ? <><span className={styles.eventRecorded}>Accepted</span><time dateTime={attempt.accepted_at}>{dateTime(attempt.accepted_at)}</time></> : <span className={styles.muted}>Not recorded</span>}</dd></div>
            <div><dt>Confirmed delivery</dt><dd>{attempt.delivered_at ? <><span className={styles.eventSuccess}>Delivered</span><time dateTime={attempt.delivered_at}>{dateTime(attempt.delivered_at)}</time></> : <span className={styles.muted}>Not recorded</span>}</dd></div>
          </dl>
          {attempt.failed_at && <p className={styles.failureNote}>Delivery failure reported <time dateTime={attempt.failed_at}>{dateTime(attempt.failed_at)}</time>.</p>}
        </li>)}</ul> : <div className={styles.empty}><h3>No delivery attempts recorded</h3><p>Notification attempts and provider receipts will appear here.</p></div>}
      </section>
    </>}
    <p className={styles.footerNote}>Hosting starts at release. Paid gifts retain their saved calendar-month entitlement; free gifts last 24 hours. Access ends at expiry even if cleanup is retrying.</p>
    <p className={styles.footnote}>Waitlist programmes are inactive. Payment credentials are managed outside this page.</p>
  </div>;
}
