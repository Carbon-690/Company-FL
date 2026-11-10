import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { SignInForm } from '../components/SignInForm';
import { AdminProductEditor } from '../components/AdminProductEditor';
import { AdminMembers, AdminReviews } from '../components/AdminCommunity';
import { AdminOperations } from '../components/AdminOperations';
import { backendRequest, formatMoney, statusLabel, type BackendProduct, type CustomTicket, type OrderSummary, type PaymentSummary } from '../lib/backend';
import styles from '../styles/backend.module.css';
import local from './admin.module.css';

export const meta = () => [{ title: 'Administration — Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }];
type SupportRequest = { id: string; reference: string; subject: string; message: string; status: string; email?: string | null; order_reference?: string | null; created_at?: string };
type Job = { id: string; kind?: string; status: string; last_error?: string | null; attempts?: number };
type Overview = { products: BackendProduct[]; orders: OrderSummary[]; tickets: CustomTicket[]; support_requests: SupportRequest[]; jobs: Job[]; payments: PaymentSummary[]; settings: Record<string, unknown> };
const sections = ['Overview', 'Gift Catalogue', 'Store Orders', 'Custom Orders', 'Reviews', 'Customers & Support', 'Operations', 'Admin Access'] as const;
type Section = typeof sections[number];
const message = (error: unknown) => error instanceof Error ? error.message : 'This change could not be saved. Please try again.';
function amountMinor(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('Enter an INR quote with at most two decimal places.');
  const [rupees, paise = ''] = value.split('.'), result = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Enter a valid positive INR quote.');
  return result;
}
function SupportEditor({request,onChange}:{request:SupportRequest;onChange:(request:SupportRequest)=>void}) {
  const [status,setStatus]=useState(request.status.toLowerCase()),[pending,setPending]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function save(event:FormEvent){event.preventDefault();setPending(true);setError('');setNotice('');try{const result=await backendRequest<{request:SupportRequest}>('admin.support.update',{request_id:request.id,status});onChange(result.request);setNotice('Support status saved.');}catch(failure){setError(message(failure));}finally{setPending(false);}}
  return <article className={styles.record}><span className={styles.reference}>{request.reference}</span><h3>{request.subject}</h3><p className={local.customerMessage}>{request.message}</p>{request.email&&<p className={styles.muted}>Contact: {request.email}</p>}{request.order_reference&&<p className={styles.muted}>Order: {request.order_reference}</p>}
    <form className={styles.form} onSubmit={save}><label>Support status<select value={status} onChange={event=>setStatus(event.target.value)} disabled={pending}>{['open','in_progress','resolved','closed'].map(value=><option key={value} value={value}>{statusLabel(value)}</option>)}</select></label><button className={styles.secondary} disabled={pending}>Save support status</button></form>
    {error&&<p role="alert" className={styles.error}>{error}</p>}<p role="status" className={styles.success}>{notice}</p>
  </article>;
}

function CustomEditor({ ticket, payments, onChange }: { ticket: CustomTicket; payments: PaymentSummary[]; onChange: (ticket: CustomTicket) => void }) {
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
      <button className={styles.button} disabled={Boolean(pending) || paid || cancelled || Boolean(ticket.design_started_at)}>Save quote</button>
    </form></details>
    {ticket.quote_accepted_at ? <p className={styles.muted}>Customer accepted scope and quote {new Date(ticket.quote_accepted_at).toLocaleString()}.</p> : <p className={styles.muted}>Customer has not accepted this quote.</p>}
    <div className={styles.actions}><button className={styles.secondary} type="button" disabled={Boolean(pending) || cancelled || Boolean(ticket.design_started_at) || !ticket.quote_accepted_at || (!paid && ticket.amount_minor !== 0)} onClick={() => void command('admin.custom.start', {}, 'Design work explicitly started.')}>Start design work</button></div>
    {ticket.design_started_at && <p className={styles.muted}>Design work started {new Date(ticket.design_started_at).toLocaleString()}.</p>}
    {ticket.approval_recorded_at ? <p className={styles.muted}>Design approval recorded {new Date(ticket.approval_recorded_at).toLocaleString()}.</p> : <p className={styles.muted}>Customer design approval is still required before release.</p>}
    <p className={styles.notice}>Payment collection and artifact creation are unavailable. Attachment and release remain unavailable until the real artifact integration exists.</p>
    {cancelled && <p className={styles.notice}>Cancellation requested or recorded. Work cannot start while cancellation is pending.</p>}
    {!ticket.released_at && !ticket.status.toLowerCase().includes('cancelled') && <details><summary>Record cancellation</summary><form className={styles.form} onSubmit={event => { event.preventDefault(); void command('admin.custom.cancel', { reason: reason.trim() }, 'Cancellation recorded; any payment refund remains a separate verified operation.'); }}><label>Cancellation reason<textarea required maxLength={2000} rows={2} value={reason} onChange={event => setReason(event.target.value)} disabled={Boolean(pending)} /></label><button className={styles.secondary} disabled={Boolean(pending)}>Cancel custom request</button></form></details>}
    {error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}
  </article>;
}
function AdminWorkspace() {
  const [section, setSection] = useState<Section>('Overview'), [data, setData] = useState<Overview | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  async function load() { setLoading(true); setError(''); try { setData(await backendRequest<Overview>('admin.overview')); } catch (failure) { setError(message(failure)); } finally { setLoading(false); } }
  useEffect(() => { let active = true; backendRequest<Overview>('admin.overview').then(value => { if (active) setData(value); }).catch(failure => { if (active) setError(message(failure)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const updateProduct = (product: BackendProduct) => setData(previous => previous ? { ...previous, products: previous.products.map(item => item.id === product.id ? product : item) } : previous);
  const updateTicket = (ticket: CustomTicket) => setData(previous => previous ? { ...previous, tickets: previous.tickets.map(item => item.id === ticket.id ? ticket : item) } : previous);
  return <>
    <div className={styles.row}><div><p className={styles.reference}>FOREVER LINK ADMINISTRATION</p><h1>Your working space.</h1></div><button className={styles.secondary} type="button" onClick={() => void load()} disabled={loading}>Refresh records</button></div>
    <nav className={styles.tabs} aria-label="Administration sections">{sections.map(item => <button type="button" key={item} aria-current={section === item ? 'page' : undefined} className={section === item ? styles.button : styles.secondary} onClick={() => setSection(item)}>{item}</button>)}</nav>
    {loading && <p role="status" className={styles.notice}>Loading saved records…</p>}{error && <p role="alert" className={styles.error}>{error}</p>}
    {data && <section className={styles.panel} aria-labelledby="admin-section-title"><h2 id="admin-section-title">{section}</h2>
      {section === 'Overview' && <><p className={styles.muted}>Order progress, gift release, delivery acceptance and hosting activity are recorded separately.</p><div className={styles.grid}>{[['Catalogue products', data.products.length], ['Store orders', data.orders.length], ['Custom requests', data.tickets.length], ['Support requests', data.support_requests.length]].map(([label, count]) => <article className={styles.record} key={label}><h3>{label}</h3><strong className={local.count}>{count}</strong></article>)}</div><p className={styles.notice}>Payment collection and artifact creation remain disabled. Drafts and quotes do not represent paid purchases or created gifts.</p></>}
      {section === 'Gift Catalogue' && <><p className={styles.muted}>Catalogue edits affect future orders. Existing orders retain their saved price, template and hosting period.</p><div className={styles.grid}>{data.products.map(product => <AdminProductEditor key={product.id} product={product} onSave={updateProduct} />)}</div></>}
      {section === 'Store Orders' && <>{data.orders.length ? <div className={styles.stack}>{data.orders.map(order => <article className={styles.record} key={order.id}><span className={styles.reference}>Order {order.reference}</span><div className={styles.row}><h3>{order.product_title}</h3><span className={styles.badge}>{statusLabel(order.fulfilment_status || order.status)}</span></div><p className={styles.muted}>{formatMoney(order.amount_minor, order.currency)} · {new Date(order.created_at).toLocaleString()}</p><p className={styles.muted}>Payment {order.paid_at ? 'captured' : 'not captured'} · Ready {order.ready_at ? 'yes' : 'no'} · Released {order.released_at ? 'yes' : 'no'} · Delivery {order.delivered_at ? 'confirmed' : 'not confirmed'}</p><p className={styles.muted}>Hosting: {order.hosting_active ? 'active' : order.released_at ? 'ended' : 'not started'}{order.expires_at ? ` · Deadline ${new Date(order.expires_at).toLocaleString()}` : ''}{order.content_deleted_at ? ' · Content removed' : ''}</p></article>)}</div> : <p className={styles.muted}>No store orders recorded.</p>}<h3 className={local.subheading}>Payment records</h3>{data.payments.length ? <div className={styles.stack}>{data.payments.map(payment => <article key={payment.id} className={styles.record}><span className={styles.reference}>{payment.id}</span><h3>{formatMoney(payment.amount_minor, payment.currency)}</h3><p className={styles.muted}>{statusLabel(payment.status)} · {statusLabel(payment.purpose)}</p></article>)}</div> : <p className={styles.muted}>No verified payments recorded.</p>}</>}
      {section === 'Custom Orders' && (data.tickets.length ? <div className={styles.stack}>{data.tickets.map(ticket => <CustomEditor key={ticket.id} ticket={ticket} payments={data.payments} onChange={updateTicket} />)}</div> : <p className={styles.muted}>No custom requests recorded.</p>)}
      {section === 'Reviews' && <AdminReviews />}
      {section === 'Customers & Support' && (data.support_requests.length ? <div className={styles.stack}>{data.support_requests.map(request => <SupportEditor key={request.id} request={request} onChange={updated => setData(previous => previous ? { ...previous, support_requests: previous.support_requests.map(item => item.id === updated.id ? updated : item) } : previous)} />)}</div> : <p className={styles.muted}>No support requests recorded.</p>)}
      {section === 'Operations' && <AdminOperations />}
      {section === 'Admin Access' && <AdminMembers />}
    </section>}
  </>;
}
export default function AdminPage(){
  const {user,loading}=useAuth();
  const [access,setAccess]=useState<{userId:string;allowed:boolean}|null>(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;setAccess(null);setError('');if(!user)return;backendRequest<{is_admin:boolean}>('admin.status').then(result=>{if(active)setAccess({userId:user.id,allowed:result.is_admin===true});}).catch(failure=>{if(active)setError(message(failure));});return()=>{active=false;};},[user?.id]);
  const checked=access?.userId===user?.id;
  return <main className={styles.workspace}><Link className={styles.reference} to="/account">← Back to your account</Link>{loading?<p role="status">Checking your account…</p>:!user?<section className={styles.panel}><h1>Admin access required</h1><p className={styles.muted}>Sign in with your authorized Forever Link account.</p><SignInForm/></section>:error?<section className={styles.panel}><h1>Admin access required</h1><p role="alert" className={styles.error}>{error}</p><p className={styles.muted}>Refresh this page to check your access again.</p></section>:!checked?<p role="status">Checking administration access…</p>:!access?.allowed?<section className={styles.panel}><h1>Admin access required</h1><p className={styles.muted}>Your account does not have administration access.</p></section>:<AdminWorkspace key={user.id}/>}</main>;
}
