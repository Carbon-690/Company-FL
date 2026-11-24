import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import { AdminDeliveryRecovery } from './AdminDeliveryRecovery';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import styles from './AdminPanels.module.css';

type WhatsAppTask = {
  order_reference: string;
  gift_title: string;
  purchaser_first_name: string | null;
  whatsapp_destination: string;
  delivery_revision: number;
  status: 'pending' | 'ready' | 'sent';
  manual_sent_at: string | null;
  qr_caption?: string;
};

export function AdminWhatsAppTask({ jobId }: { jobId: string }) {
  const [task, setTask] = useState<WhatsAppTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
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

  async function openDraft() {
    if (opening || task?.status !== 'ready') return;
    setOpening(true);
    setError('');
    setNotice('');
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const result = await backendRequest<{ draft_url: string }>('admin.delivery.whatsapp_task', { job_id: jobId, intent: 'open' });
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

  return <section className={styles.panel} aria-labelledby="whatsapp-task-heading" aria-busy={loading || opening}>
    <div className={styles.toolbar}>
      <div>
        <h2 id="whatsapp-task-heading">WhatsApp delivery</h2>
        <Link className={styles.textButton} to="/admin#operations">Back to Operations</Link>
      </div>
      <button type="button" className={styles.secondary} disabled={loading || opening} onClick={refresh}>Refresh task</button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}
    {loading && <LoadingSkeleton variant="list" label="Checking WhatsApp delivery…" />}
    {!loading && task && <>
      <div className={styles.recordHeading}>
        <h3>{task.gift_title}</h3>
        <span className={styles.badge} data-tone={task.status === 'sent' ? 'success' : 'neutral'}>
          {task.status === 'ready' ? 'Awaiting manual send' : task.status === 'sent' ? 'Sent manually' : 'Awaiting request email'}
        </span>
      </div>
      <dl className={styles.deliveryEvents}>
        <div><dt>Order reference</dt><dd>{task.order_reference}</dd></div>
        <div><dt>Contact revision</dt><dd>{task.delivery_revision}</dd></div>
        <div><dt>Purchaser first name</dt><dd>{task.purchaser_first_name || 'Unavailable'}</dd></div>
        <div><dt>Purchaser’s WhatsApp number</dt><dd>{task.whatsapp_destination}</dd></div>
      </dl>
      {task.status === 'pending' && <p className={styles.footnote}>Refresh the task after the operator email arrives.</p>}
      {task.status === 'ready' && <>
        <p className={styles.footnote}>Check the number in Forever Link’s WhatsApp Business account, then send the gift link.</p>
        {task.qr_caption && <div className={styles.whatsappCaption}>
          <h3>QR card caption</h3>
          <p>{task.qr_caption}</p>
          <button type="button" className={styles.secondary} onClick={() => void copyCaption()}>Copy QR caption</button>
          <p className={styles.footnote}>Send the PNG from the request email in the same chat before marking the task as sent.</p>
        </div>}
        <div className={styles.recordActions}>
          <button type="button" className={styles.button} disabled={opening} onClick={() => void openDraft()}>
            {opening ? <LoadingIndicator>Checking contact…</LoadingIndicator> : 'Open WhatsApp draft'}
          </button>
        </div>
        <AdminDeliveryRecovery
          job={{ id: jobId, delivery_mode: 'manual_whatsapp', can_mark_sent: true, whatsapp_task: true }}
          ambiguous={false} disabled={opening} insideTask
          onSaved={async message => { setNotice(message); refresh(); }}
        />
      </>}
    </>}
  </section>;
}
