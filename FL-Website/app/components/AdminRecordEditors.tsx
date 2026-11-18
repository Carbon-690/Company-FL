import { LoadingIndicator } from './LoadingSkeleton';
import { useState, type FormEvent } from 'react';
import { backendRequest, formatMoney, statusLabel, type CustomTicket, type PaymentSummary } from '../lib/backend';
import type { SupportRequest } from '../lib/admin';
import styles from '../styles/backend.module.css';
import local from './AdminWorkspace.module.css';

const message = (error: unknown) => error instanceof Error ? error.message : 'This change could not be saved. Please try again.';
function amountMinor(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('Enter an INR quote with at most two decimal places.');
  const [rupees, paise = ''] = value.split('.'), result = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Enter a valid positive INR quote.');
  return result;
}

export function SupportEditor({request,onChange}:{request:SupportRequest;onChange:(request:SupportRequest)=>void}) {
  const [status,setStatus]=useState(request.status.toLowerCase()),[pending,setPending]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function save(event:FormEvent){event.preventDefault();setPending(true);setError('');setNotice('');try{const result=await backendRequest<{request:SupportRequest}>('admin.support.update',{request_id:request.id,status});onChange(result.request);setNotice('Support status saved.');}catch(failure){setError(message(failure));}finally{setPending(false);}}
  return <article className={styles.record}><span className={styles.reference}>{request.reference}</span><h3>{request.subject}</h3><p className={local.customerMessage}>{request.message}</p>{request.email&&<p className={styles.muted}>Contact: {request.email}</p>}{request.order_reference&&<p className={styles.muted}>Order: {request.order_reference}</p>}
    <form className={styles.form} onSubmit={save}><label>Support status<select value={status} onChange={event=>setStatus(event.target.value)} disabled={pending}>{['open','in_progress','resolved','closed'].map(value=><option key={value} value={value}>{statusLabel(value)}</option>)}</select></label><button className={styles.secondary} disabled={pending}>{pending ? <LoadingIndicator>Saving support status…</LoadingIndicator> : 'Save support status'}</button></form>
    {error&&<p role="alert" className={styles.error}>{error}</p>}<p role="status" className={styles.success}>{notice}</p>
  </article>;
}

export function CustomEditor({ ticket, payments, onChange }: { ticket: CustomTicket; payments: PaymentSummary[]; onChange: (ticket: CustomTicket) => void }) {
  const [scope, setScope] = useState(ticket.scope || ''), [revisions, setRevisions] = useState(ticket.revision_terms || ''), [amount, setAmount] = useState(ticket.amount_minor == null ? '' : String(ticket.amount_minor / 100));
  const [hosting, setHosting] = useState(String(ticket.hosting_months || 6));
  const [reason, setReason] = useState(''), [pending, setPending] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const paid = payments.some(payment => payment.order_id === ticket.order_id && ['CAPTURED', 'PAID'].includes(payment.status.toUpperCase()));
  const cancelled = Boolean(ticket.cancellation_requested_at) || ticket.status.toLowerCase().includes('cancel');
  async function command(action: string, payload: Record<string, unknown>, success: string) {
    if (pending) return; setPending(action); setError(''); setNotice('');
    try { const result = await backendRequest<{ ticket: CustomTicket }>(action, { ticket_id: ticket.id, ...payload }); onChange(result.ticket); setNotice(success); }
    catch (failure) { setError(message(failure)); } finally { setPending(''); }
  }
  async function quote(event: FormEvent) { event.preventDefault(); try { await command('admin.custom.quote', { scope: scope.trim(), revision_terms: revisions.trim(), amount_minor: amountMinor(amount), currency: 'INR', hosting_months: Number(hosting) }, 'Quote saved for the customer to review.'); } catch (failure) { setError(message(failure)); } }
  return <article className={styles.record} aria-label={ticket.reference}>
    <span className={styles.reference}>{ticket.reference}</span><div className={styles.row}><h3>{statusLabel(ticket.status)}</h3><span className={styles.badge}>{paid ? 'Verified payment captured' : 'No captured payment'}</span></div>
    {ticket.brief && <p className={local.customerMessage}>Customer request: {ticket.brief}</p>}
    <p className={styles.muted}>{formatMoney(ticket.amount_minor, ticket.currency)} · Requested {new Date(ticket.created_at).toLocaleDateString()}</p>
    <details><summary>Scope, revision terms and quote</summary><form className={styles.form} onSubmit={quote}>
      <label>Scope<textarea required maxLength={10000} rows={4} value={scope} onChange={event => setScope(event.target.value)} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)} /></label>
      <label>Revision terms<textarea required maxLength={4000} rows={3} value={revisions} onChange={event => setRevisions(event.target.value)} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)} /></label>
      <label>Quote (INR)<input required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)} /></label>
      <label>Hosting from release (calendar months)<input type="number" required min={1} max={120} value={hosting} onChange={event => setHosting(event.target.value)} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)} /></label>
      <button className={styles.button} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)}>{pending === 'admin.custom.quote' ? <LoadingIndicator>Saving quote…</LoadingIndicator> : 'Save quote'}</button>
    </form></details>
    {ticket.quote_accepted_at ? <p className={styles.muted}>Customer accepted scope and quote {new Date(ticket.quote_accepted_at).toLocaleString()}.</p> : <p className={styles.muted}>Customer has not accepted this quote.</p>}
    <div className={styles.actions}><button className={styles.secondary} type="button" disabled={Boolean(pending) || cancelled || Boolean(ticket.design_started_at) || !ticket.quote_accepted_at || (!paid && ticket.amount_minor !== 0)} onClick={() => void command('admin.custom.start', {}, 'Design work explicitly started.')}>{pending === 'admin.custom.start' ? <LoadingIndicator>Starting design work…</LoadingIndicator> : 'Start design work'}</button></div>
    {ticket.design_started_at && <p className={styles.muted}>Design work started {new Date(ticket.design_started_at).toLocaleString()}.</p>}
    {ticket.approval_recorded_at ? <p className={styles.muted}>Design approval recorded {new Date(ticket.approval_recorded_at).toLocaleString()}.</p> : <p className={styles.muted}>Customer design approval is still required before release.</p>}
    <p className={styles.notice}>Payment collection and artifact creation are unavailable. Attachment and release remain unavailable until the real artifact integration exists.</p>
    {cancelled && <p className={styles.notice}>Cancellation requested or recorded. Work cannot start while cancellation is pending.</p>}
    {!ticket.released_at && !ticket.status.toLowerCase().includes('cancelled') && <details><summary>Record cancellation</summary><form className={styles.form} onSubmit={event => { event.preventDefault(); void command('admin.custom.cancel', { reason: reason.trim() }, 'Cancellation recorded; any payment refund remains a separate verified operation.'); }}><label>Cancellation reason<textarea required maxLength={2000} rows={2} value={reason} onChange={event => setReason(event.target.value)} disabled={Boolean(pending)} /></label><button className={styles.secondary} disabled={Boolean(pending)}>{pending === 'admin.custom.cancel' ? <LoadingIndicator>Recording cancellation…</LoadingIndicator> : 'Cancel custom request'}</button></form></details>}
    {error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}
  </article>;
}
