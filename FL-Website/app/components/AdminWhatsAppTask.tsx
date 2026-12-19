import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import { AdminDeliveryRecovery } from './AdminDeliveryRecovery';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import layout from './WhatsAppQueue.module.css';
import styles from './AdminPanels.module.css';

type WhatsAppTask = {
  order_reference: string;
  gift_title: string;
  purchaser_first_name: string | null;
  whatsapp_destination: string;
  delivery_revision: number;
  status: 'pending' | 'ready' | 'sent';
  manual_sent_at: string | null;
  message?: string;
  link_sent_at?: string;
  qr_caption?: string;
  can_download_qr?: boolean;
};

export function AdminWhatsAppTask({ jobId, onChange }: { jobId: string; onChange: () => void }) {
  const [task, setTask] = useState<WhatsAppTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string>();
  const [preview, setPreview] = useState('');
  const busy = opening || downloading || saving;
  const invalid = message !== undefined && /https?:\/\/|#gift=|[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/i.test(message);
  const back = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    backendRequest<WhatsAppTask>('admin.delivery.whatsapp_task', { job_id: jobId, intent: 'review' })
      .then(result => { if (active) setTask(result); })
      .catch(failure => {
        if (active) {
          setTask(null);
          setError(failure instanceof Error ? failure.message : 'The WhatsApp task could not be loaded.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [jobId, attempt]);

  function refresh() {
    setError('');
    setPreview('');
    setLoading(true);
    setAttempt(value => value + 1);
  }

  async function copyCaption() {
    if (!task?.qr_caption) return;
    try {
      await navigator.clipboard.writeText(task.qr_caption);
      setNotice('QR caption copied.');
    } catch {
      setNotice('Select the QR caption to copy it.');
    }
  }

  async function recordLink() {
    if (busy || task?.link_sent_at || !task?.can_download_qr) return;
    setSaving(true);
    setError('');
    try {
      await backendRequest('admin.delivery.link_sent', { job_id: jobId });
      setNotice('Gift link recorded. Send the QR card in the same chat.');
      onChange();
      refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Refresh to check the link status.');
      setTask(null);
    } finally { setSaving(false); }
  }

  async function downloadCard(download: boolean) {
    if (busy || !task?.can_download_qr || task.status !== 'ready') return;
    setDownloading(true);
    setError('');
    setNotice('');
    try {
      const card = await backendRequest<{ filename: string; content: string }>(
        'admin.delivery.whatsapp_task', { job_id: jobId, intent: 'qr' },
      );
      const bytes = Uint8Array.from(atob(card.content), byte => byte.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      setPreview(url);
      if (!download) return;
      const link = document.createElement('a');
      link.href = url;
      link.download = card.filename;
      link.click();
      setNotice('QR card downloaded. Attach it in the buyer’s chat.');
    } catch (failure) {
      setTask(null);
      setError(failure instanceof Error ? failure.message : 'The QR card could not be downloaded. Refresh the task to try again.');
    } finally {
      setDownloading(false);
    }
  }

  async function openDraft() {
    if (busy || task?.status !== 'ready') return;
    setOpening(true);
    setError('');
    setNotice('');
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const result = await backendRequest<{ draft_url: string }>('admin.delivery.whatsapp_task', { job_id: jobId, intent: 'open', ...(message !== undefined ? { message } : {}) });
      const draft = new URL(result.draft_url);
      if (draft.origin !== 'https://wa.me' || !/^\/[1-9]\d{7,14}$/.test(draft.pathname)) {
        throw new Error('The WhatsApp draft is unavailable.');
      }
      if (tab && !tab.closed) tab.location.replace(draft.href);
      else window.location.assign(draft.href);
    } catch (failure) {
      tab?.close();
      setTask(null);
      setError(failure instanceof Error ? failure.message : 'The WhatsApp draft could not be opened.');
    } finally {
      setOpening(false);
    }
  }

  return <section className={styles.panel} aria-label="WhatsApp delivery" aria-busy={loading || busy}>
    <div className={layout.bar}>
      <Link ref={back} className={styles.textButton} to="/admin#whatsapp">← All deliveries</Link>
      <button type="button" className={styles.secondary} disabled={loading || busy || confirming} onClick={refresh}>Refresh task</button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}
    {loading && <LoadingSkeleton variant="list" label="Checking WhatsApp delivery…" />}
    {!loading && task && <>
      <header className={layout.taskTitle}>
        <div><span>Order #{task.order_reference}</span><h2>{task.gift_title}</h2></div>
        <span className={styles.badge} data-tone={task.status === 'sent' ? 'success' : 'warning'}>
          {task.status === 'sent' ? 'Sent manually' : task.status === 'pending' ? 'Preparing' : task.link_sent_at ? 'Link sent · QR pending' : 'Awaiting manual send'}
        </span>
      </header>
      <div className={layout.contact}>
        <strong>{task.purchaser_first_name || 'Buyer'}</strong>
        <bdi>{task.whatsapp_destination}</bdi>
        <span>Contact revision {task.delivery_revision}</span>
      </div>
      {task.status === 'pending' && <p>Delivery is not ready yet. Refresh this task shortly.</p>}
      {task.status === 'sent' && task.manual_sent_at && <p>Recorded on {new Date(task.manual_sent_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.</p>}
      {task.status === 'ready' && <>
        <div className={layout.steps}>
          {!task.link_sent_at && <div>
            <h3>Gift message</h3>
            {task.message && <>
              <textarea aria-label="WhatsApp message" rows={8} aria-invalid={invalid} maxLength={600} className={layout.edit}
                value={message ?? task.message} disabled={busy || confirming} onChange={e => setMessage(e.target.value)} />
              {invalid && <p role="alert" className={styles.error}>Remove extra links or control characters from the message.</p>}
              <p className={styles.footnote}>The private gift link and Forever Link sign-off are added automatically.</p>
            </>}
          </div>}
          {task.qr_caption && <div className={!task.link_sent_at ? layout.qr : undefined}>
            <h3>Personalized QR card</h3>
            {preview && <img className={layout.preview} alt="Current gift QR card" src={preview} />}
            {task.can_download_qr && <div className={styles.recordActions}>
              <button type="button" className={styles.secondary} disabled={busy || confirming} onClick={() => void downloadCard(true)}>
                {downloading ? <LoadingIndicator>Preparing…</LoadingIndicator> : 'Download QR card'}
              </button>
              {!preview && <button type="button" className={styles.textButton} disabled={busy || confirming} onClick={() => void downloadCard(false)}>Preview</button>}
            </div>}
            <p className={layout.caption}>{task.qr_caption}</p>
            <button type="button" className={styles.secondary} disabled={busy || confirming} onClick={() => void copyCaption()}>Copy QR caption</button>
          </div>}
          {!task.link_sent_at && <div className={layout.switchApp}>
            <div className={styles.recordActions}>
              <button type="button" className={styles.button} disabled={busy || confirming || invalid || (message !== undefined && !message.trim())} onClick={() => void openDraft()}>
                {opening ? <LoadingIndicator>Checking contact…</LoadingIndicator> : 'Open WhatsApp draft'}
              </button>
            </div>
            <p className={styles.footnote}>Check the number and send from Forever Link’s WhatsApp Business account.</p>
          </div>}
        </div>
        <div className={layout.confirm}>
          <p>{task.qr_caption ? 'Mark as sent once both the link and QR card are in the same chat.' : 'Mark as sent once you’ve sent the gift link in WhatsApp.'}</p>
          <div>
            {task.can_download_qr && !task.link_sent_at && <button type="button" className={styles.textButton} disabled={busy || confirming}
              onClick={() => void recordLink()}>{saving ? 'Saving…' : 'Link sent · QR still pending'}</button>}
            <AdminDeliveryRecovery
              job={{ id: jobId, delivery_mode: 'manual_whatsapp', can_mark_sent: true, whatsapp_task: true }}
              ambiguous={false} disabled={busy} insideTask onConfirming={setConfirming}
              markLabel={task.can_download_qr && !task.link_sent_at ? 'Mark both as sent' : 'Mark as sent'}
              onSaved={async text => { setNotice(text); onChange(); refresh(); }}
            />
          </div>
        </div>
      </>}
    </>}
  </section>;
}
