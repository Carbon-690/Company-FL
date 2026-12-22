import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import { giftThumbnail } from '../lib/buyer-gift';
import { AdminDeliveryRecovery } from './AdminDeliveryRecovery';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { ArrowIcon, PencilIcon } from './icons';
import layout from './AdminWhatsAppTask.module.css';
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
  link_sent_at?: string | null;
  qr_caption?: string;
  can_download_qr?: boolean;
};

type Step = 'draft' | 'handoff' | 'qr' | 'caption' | 'confirm';
type Action = 'open' | 'copy' | 'link' | 'preview' | 'download' | 'caption' | 'mark';
type Props = { jobId: string; onChange: (includeNext?: boolean) => Promise<string | undefined> };

function draftForContact(url: string, destination: string) {
  const draft = new URL(url);
  const text = draft.searchParams.get('text');
  if (draft.origin !== 'https://wa.me' || draft.username || draft.password || !/^\/[1-9]\d{7,14}$/.test(draft.pathname)
    || '+' + draft.pathname.slice(1) !== destination || !text?.trim() || draft.searchParams.getAll('text').length !== 1) {
    throw new Error('The draft could not be verified for this number. Refresh the task.');
  }
  return { href: draft.href, text };
}

function Progress({ task, step }: { task: WhatsAppTask; step: Step }) {
  const stages = [
    { id: 'draft', label: 'Link' },
    ...(task.can_download_qr ? [{ id: 'qr', label: 'QR card' }] : []),
    ...(task.qr_caption ? [{ id: 'caption', label: 'Caption' }] : []),
    { id: 'confirm', label: 'Confirm' },
  ];
  const current = stages.findIndex(stage => stage.id === (step === 'handoff' ? 'draft' : step));
  return <ol className={layout.progress} aria-label="Delivery progress">
    {stages.map(({ id, label }, index) => <li key={id} aria-current={index === current ? 'step' : undefined} data-complete={index < current}>
      <span aria-hidden="true">{index < current ? '✓' : index + 1}</span> {label}
    </li>)}
  </ol>;
}

function Message({ text }: { text: string }) {
  return <div className={layout.message}>
    {text.split('\n\n').map((paragraph, index) => <p key={index}>
      {paragraph.split(/(\*[^*\n]+\*)/g).map((part, i) => i % 2 ? <strong key={i}>{part.slice(1, -1)}</strong> : part)}
    </p>)}
  </div>;
}

export function AdminWhatsAppTask({ jobId, onChange }: Props) {
  const [task, setTask] = useState<WhatsAppTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [action, setAction] = useState<Action>();
  const [step, setStep] = useState<Step>('draft');
  const [message, setMessage] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [manualCopy, setManualCopy] = useState('');
  const [card, setCard] = useState<{ url: string; filename: string }>();
  const [confirmed, setConfirmed] = useState(false);
  const [nextJob, setNextJob] = useState<string>();
  const active = useRef(false);
  const panel = useRef<HTMLElement>(null);
  const back = useRef<HTMLAnchorElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = !!action;
  const invalid = message !== undefined && (!message.trim() || /https?:\/\/|#gift=|[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/i.test(message));
  const cover = task && giftThumbnail(task.gift_title);

  useEffect(() => {
    active.current = true;
    back.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    return () => { active.current = false; };
  }, []);
  useEffect(() => () => { if (card) URL.revokeObjectURL(card.url); }, [card]);
  useEffect(() => {
    if (loading) return;
    heading.current?.focus({ preventScroll: true });
    const bounds = panel.current?.getBoundingClientRect();
    if (bounds && (bounds.bottom > window.innerHeight || bounds.top < 64)) {
      panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [step, loading, manualCopy, card]);

  useEffect(() => {
    let current = true;
    backendRequest<WhatsAppTask>('admin.delivery.whatsapp_task', { job_id: jobId, intent: 'review' })
      .then(result => {
        if (!current) return;
        setTask(result);
        setStep(result.link_sent_at ? 'qr' : 'draft');
      })
      .catch(failure => {
        if (current) setError(failure instanceof Error ? failure.message : 'The WhatsApp task could not be loaded.');
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [jobId, attempt]);

  function go(to: Step, feedback = '') {
    setStep(to);
    setNotice(feedback);
    setManualCopy('');
    setEditing(false);
    setConfirmed(false);
  }

  function refresh() {
    setTask(null);
    setError('');
    setMessage(undefined);
    setCard(undefined);
    go('draft');
    setLoading(true);
    setAttempt(value => value + 1);
  }

  function fail(failure: unknown) {
    setTask(null);
    setManualCopy('');
    setCard(undefined);
    setError(failure instanceof Error ? failure.message : 'Delivery unavailable. Refresh the task to try again.');
  }

  async function copy(text: string, to: Step, feedback: string) {
    try {
      await navigator.clipboard.writeText(text);
      go(to, feedback);
    } catch {
      setManualCopy(text);
    }
  }

  async function prepareDraft(intent: 'open' | 'copy') {
    if (busy || task?.status !== 'ready' || task.link_sent_at || invalid) return;
    setAction(intent);
    const tab = intent === 'open' ? window.open('about:blank', '_blank') : null;
    if (tab) tab.opener = null;
    try {
      const result = await backendRequest<{ draft_url: string }>('admin.delivery.whatsapp_task', {
        job_id: jobId, intent: 'open', ...(message !== undefined ? { message } : {}),
      });
      if (!active.current) { tab?.close(); return; }
      const draft = draftForContact(result.draft_url, task.whatsapp_destination);
      const to = task.can_download_qr || task.qr_caption ? 'handoff' : 'confirm';
      if (intent === 'copy') {
        await copy(draft.text, to, 'Message copied');
      } else {
        go(to, 'Draft opened');
        if (tab && !tab.closed) tab.location.replace(draft.href);
        else window.location.assign(draft.href);
      }
    } catch (failure) {
      tab?.close();
      fail(failure);
    } finally { setAction(undefined); }
  }

  async function recordLink() {
    if (busy || task?.link_sent_at || !task?.can_download_qr) return;
    setAction('link');
    try {
      await backendRequest('admin.delivery.link_sent', { job_id: jobId });
      if (!active.current) return;
      void onChange();
      refresh();
    } catch (failure) { fail(failure); }
    finally { setAction(undefined); }
  }

  async function getCard(intent: 'preview' | 'download') {
    if (busy || !task?.can_download_qr || !task.link_sent_at || task.status !== 'ready') return;
    setAction(intent);
    try {
      const result = await backendRequest<{ filename: string; content: string }>(
        'admin.delivery.whatsapp_task', { job_id: jobId, intent: 'qr' },
      );
      if (!active.current) return;
      const bytes = Uint8Array.from(atob(result.content), byte => byte.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      const filename = `${task.order_reference}-${result.filename}`;
      setCard({ url, filename });
      if (intent === 'preview') return;
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      go(task.qr_caption ? 'caption' : 'confirm');
    } catch (failure) { fail(failure); }
    finally { setAction(undefined); }
  }

  async function copyCaption() {
    if (busy || !task?.qr_caption) return;
    setAction('caption');
    await copy(task.qr_caption, 'confirm', 'Caption copied');
    setAction(undefined);
  }

  const hasCard = !!(task?.qr_caption || task?.can_download_qr);
  const previous = task?.qr_caption ? 'caption' : task?.can_download_qr ? 'qr' : 'draft';
  return <section ref={panel} className={`${styles.panel} ${layout.task}`} aria-label="WhatsApp delivery" aria-busy={loading || busy}>
    <div className={layout.bar}>
      <Link ref={back} className={styles.textButton} to="/admin#whatsapp"><ArrowIcon /> All deliveries</Link>
      <button type="button" className={styles.textButton} disabled={loading || busy} onClick={refresh}>Refresh task</button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {loading && <LoadingSkeleton variant="list" label="Checking WhatsApp delivery…" />}
    {!loading && task && <>
      <header className={layout.order}>
        {cover && <img src={cover} width="54" height="54" alt="" />}
        <div><h2>{task.gift_title}</h2><span>Order #{task.order_reference}</span></div>
        <div className={layout.contact}>
          <strong>{task.purchaser_first_name || 'Buyer'}</strong>
          <bdi>{task.whatsapp_destination}</bdi>
          {task.delivery_revision > 1 && <span>Contact revision {task.delivery_revision}</span>}
        </div>
      </header>
      {task.status === 'pending' && <p>Preparing delivery. Refresh this task shortly.</p>}
      {task.status === 'sent' && <>
        <h3 ref={heading} tabIndex={-1}>Sent manually</h3>
        {task.manual_sent_at && <p className={layout.note}>{new Date(task.manual_sent_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>}
        {nextJob && nextJob !== jobId && <div className={layout.actions}>
          <Link className={styles.button} to={`/admin?deliveryJob=${nextJob}#whatsapp`}>Next delivery <ArrowIcon /></Link>
        </div>}
      </>}
      {task.status === 'ready' && <>
        <Progress task={task} step={step} />
        {manualCopy && <>
          <h3 ref={heading} tabIndex={-1}>Copy {step === 'caption' ? 'caption' : 'message'}</h3>
          <p className={layout.note} role="alert">Clipboard unavailable. Select and copy the text below.</p>
          <textarea className={layout.edit} aria-label="Text to copy" readOnly value={manualCopy} rows={7} onFocus={event => event.target.select()} />
          <div className={layout.actions}>
            <button type="button" className={styles.textButton} onClick={() => go(step)}>Back</button>
            <button type="button" className={styles.button} onClick={() => go(step === 'draft' && hasCard ? 'handoff' : 'confirm')}>Continue</button>
          </div>
        </>}
        {!manualCopy && step === 'draft' && <>
          <div className={layout.title}>
            <h3 ref={heading} tabIndex={-1}>WhatsApp draft</h3>
            {task.message && <button type="button" className={styles.textButton} disabled={busy || invalid} onClick={() => setEditing(!editing)}>
              {!editing && <PencilIcon />}{editing ? 'Done' : 'Edit'}
            </button>}
          </div>
          {task.message && <div className={layout.paper}>
            {editing ? <textarea aria-label="WhatsApp message" rows={7} aria-invalid={invalid} maxLength={600} className={layout.edit}
              autoFocus value={message ?? task.message} disabled={busy} onChange={e => setMessage(e.target.value)} />
              : <Message text={message ?? task.message} />}
            {invalid && <p role="alert" className={styles.error}>Enter a message without links or control characters.</p>}
            <p className={layout.detail}>Private gift link and signature included</p>
          </div>}
          <div className={layout.actions}>
            <button type="button" className={styles.secondary} disabled={busy || invalid} onClick={() => void prepareDraft('copy')}>
              {action === 'copy' ? <LoadingIndicator>Copying…</LoadingIndicator> : 'Copy message'}
            </button>
            <button type="button" className={styles.button} disabled={busy || invalid} onClick={() => void prepareDraft('open')}>
              {action === 'open' ? <LoadingIndicator>Checking contact…</LoadingIndicator> : 'Open WhatsApp draft'}
            </button>
          </div>
        </>}
        {!manualCopy && step === 'handoff' && <>
          <h3 ref={heading} tabIndex={-1}>Gift link</h3>
          {notice && <p role="status" className={layout.detail}>{notice}</p>}
          <p className={layout.note}>Confirm after sending the message in WhatsApp Business.</p>
          <div className={layout.actions}>
            <button type="button" className={styles.textButton} disabled={busy} onClick={() => go('draft')}>Back to draft</button>
            <button type="button" className={styles.button} disabled={busy} onClick={() => task.can_download_qr ? void recordLink() : go('caption')}>
              {busy ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Confirm link sent'}
            </button>
          </div>
        </>}
        {!manualCopy && step === 'qr' && <>
          <h3 ref={heading} tabIndex={-1}>Personalized QR card</h3>
          <p className={layout.note}>Link sent · QR pending</p>
          {card && <figure className={layout.paper}>
            <img className={layout.preview} width="144" height="144" alt="Current gift QR card" src={card.url} />
            <figcaption>{card.filename}</figcaption>
          </figure>}
          <div className={layout.actions}>
            {!card && <button type="button" className={styles.textButton} disabled={busy} onClick={() => void getCard('preview')}>
              {action === 'preview' ? <LoadingIndicator>Loading…</LoadingIndicator> : 'Preview'}
            </button>}
            <button type="button" className={styles.button} disabled={busy} onClick={() => void getCard('download')}>
              {action === 'download' ? <LoadingIndicator>Preparing…</LoadingIndicator> : 'Download QR card'}
            </button>
          </div>
        </>}
        {!manualCopy && step === 'caption' && <>
          <h3 ref={heading} tabIndex={-1}>QR caption</h3>
          <div className={layout.paper}>
            {card && <div className={layout.file}><img alt="" src={card.url} />{card.filename}</div>}
            <Message text={task.qr_caption!} />
          </div>
          <div className={layout.actions}>
            <button type="button" className={styles.textButton} disabled={busy} onClick={() => go(task.can_download_qr ? 'qr' : 'draft')}>
              {task.can_download_qr ? 'Back to QR card' : 'Back to draft'}
            </button>
            <button type="button" className={styles.button} disabled={busy} onClick={() => void copyCaption()}>Copy QR caption</button>
          </div>
        </>}
        {!manualCopy && step === 'confirm' && <>
          <h3 ref={heading} tabIndex={-1}>Confirm delivery</h3>
          {notice && <p role="status" className={layout.detail}>{notice}</p>}
          <label className={layout.paper}>
            <input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />
            {hasCard ? `QR card sent${task.qr_caption ? ' with caption' : ''} in the same chat` : 'Gift link sent in WhatsApp Business'}
          </label>
          <div className={layout.actions}>
            <button type="button" className={styles.textButton} disabled={busy} onClick={() => go(previous)}>
              Back to {previous === 'qr' ? 'QR card' : previous}
            </button>
            <AdminDeliveryRecovery
              job={{ id: jobId, delivery_mode: 'manual_whatsapp', can_mark_sent: true, whatsapp_task: true }}
              ambiguous={false} disabled={busy || !confirmed} insideTask onConfirming={saving => setAction(saving ? 'mark' : undefined)}
              onSaved={async () => {
                if (!active.current) return;
                refresh();
                void onChange(true).then(setNextJob);
              }}
            />
          </div>
        </>}
      </>}
    </>}
  </section>;
}
