import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { GiftDeliveryStatus, giftDeliveryProgress } from './GiftDelivery';
import { backendRequest, formatMoney, statusLabel, type BackendProduct, type CustomTicket, type OrderSummary } from '../lib/backend';
import { adminDate, adminDateTime, adminStatusTone, type AdminOverview } from '../lib/admin';
import { AdminProductEditor } from './AdminProductEditor';
import { AdminProductCreator } from './AdminProductCreator';
import { AdminCoupons } from './AdminCoupons';
import { AdminMembers, AdminReviews } from './AdminCommunity';
import { AdminOperations } from './AdminOperations';
import { AdminWhatsAppTask } from './AdminWhatsAppTask';
import { orderIdPattern } from '../auth/sign-in-return';
import { CustomEditor, SupportEditor } from './AdminRecordEditors';
import { ArrowIcon, SearchIcon } from './icons';
import styles from './AdminWorkspace.module.css';

const sections = [
  { id: 'overview', label: 'Overview', description: 'Orders, requests, and the work that needs your attention.', icon: 'home' },
  { id: 'catalogue', label: 'Gift Catalogue', description: 'Thoughtful gifts, clearly presented. Manage what customers discover.', icon: 'gift' },
  { id: 'coupons', label: 'Coupons', description: 'Manage discounts and review coupon redemption activity.', icon: 'coupon' },
  { id: 'orders', label: 'Store Orders', description: 'Payment, gift release, delivery, and hosting — clearly kept apart.', icon: 'orders' },
  { id: 'custom-orders', label: 'Custom Orders', description: 'From a first idea to an approved gift. Keep every request moving.', icon: 'custom' },
  { id: 'reviews', label: 'Reviews', description: 'Customer stories and the reviews featured on your homepage.', icon: 'reviews' },
  { id: 'support', label: 'Customers & Support', description: 'Customer enquiries, order questions, and the help they need.', icon: 'support' },
  { id: 'operations', label: 'Operations', description: 'Background jobs, delivery records, and admission settings.', icon: 'operations' },
  { id: 'access', label: 'Admin Access', description: 'The verified accounts trusted to manage Forever Link.', icon: 'access' },
] as const;
type Selection = { kind: 'product' | 'order' | 'ticket' | 'support'; id: string } | { kind: 'new-product' } | null;

function AdminIcon({ name }: { name: string }) {
  if (name === 'coupon') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13 12 21 3 12V4h8l9 9Z" /><circle cx="7.5" cy="8.5" r="1" /></svg>;
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'home' ? <><path d="m3 10 9-7 9 7v11h-6v-8H9v8H3V10Z" /></> : name === 'gift' ? <><rect x="3" y="9" width="18" height="12" rx="1" /><path d="M2 9h20V5H2v4Zm10-4v16M12 5C6 5 5 1 8 1c2 0 4 4 4 4Zm0 0c6 0 7-4 4-4-2 0-4 4-4 4Z" /></> : name === 'orders' ? <><path d="M2 4h3l3 12h11l3-9H6" /><circle cx="9" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></> : name === 'custom' ? <><path d="M14 21H4V3h15v9M7 7h8M7 11h6M7 15h4m3 3 6-6 2 2-6 6-3 1 1-3Z" /></> : name === 'reviews' ? <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" /> : name === 'support' ? <><path d="M4 13v-2a8 8 0 0 1 16 0v2M19 19v2h-6" /><rect x="2" y="12" width="4" height="7" rx="1" /><rect x="18" y="12" width="4" height="7" rx="1" /></> : name === 'access' ? <><circle cx="8" cy="7" r="3" /><circle cx="18" cy="7" r="3" /><path d="M2 21v-3a6 6 0 0 1 12 0v3m2-8a6 6 0 0 1 6 5v3" /></> : name === 'refresh' ? <><path d="M20 7a9 9 0 0 0-15-2L2 8m0-6v6h6m-4 9a9 9 0 0 0 15 2l3-3m0 6v-6h-6" /></> : <><path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5" /></>}
  </svg>;
}

function Status({ value }: { value: string }) {
  return <span className={`${styles.badge} ${styles[adminStatusTone(value)]}`}>{statusLabel(value)}</span>;
}

function OrderList({ orders, onSelect, compact = false }: { orders: OrderSummary[]; onSelect: (id: string) => void; compact?: boolean }) {
  return <div className={compact ? styles.compactOrders : styles.orderList}>
    <div className={styles.orderHead} aria-hidden="true"><span>Order / Gift</span><span>Status</span><span>Amount</span><span>Created</span><span /></div>
    {orders.map(order => <article key={order.id} className={styles.orderRow}>
      <div className={styles.recordTitle}><span className={styles.reference}>{order.reference}</span><h3>{order.product_title}</h3></div>
      <div><Status value={order.fulfilment_status || order.status} /></div>
      <span className={styles.amount}>{order.kind === 'free' ? 'Free' : formatMoney(order.amount_minor, order.currency)}</span>
      <time className={styles.date} dateTime={order.created_at}>{adminDate(order.created_at)}</time>
      <button className={styles.rowAction} type="button" aria-label={`View order ${order.reference}`} onClick={() => onSelect(order.id)}><ArrowIcon /></button>
    </article>)}
  </div>;
}

export function AdminWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const section = sections.find(item => item.id === location.hash.slice(1)) ?? sections[0];
  const deliveryJob = new URLSearchParams(location.search).get('deliveryJob');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshed, setRefreshed] = useState<Date | null>(null);
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<Selection>(null);
  const [catalogueNotice, setCatalogueNotice] = useState('');
  const [orderTab, setOrderTab] = useState<'orders' | 'payments'>('orders');
  const heading = useRef<HTMLHeadingElement>(null);
  const mobileNav = useRef<HTMLElement>(null);
  const previousSection = useRef(section.id);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    backendRequest<AdminOverview>('admin.overview').then(result => { if (active) { setData(result); setRefreshed(new Date()); } }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Records could not be loaded. Please try again.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  useEffect(() => {
    setQuery('');
    if (section.id !== previousSection.current) { window.scrollTo({ top: 0, behavior: 'instant' }); heading.current?.focus({ preventScroll: true }); previousSection.current = section.id; }
    mobileNav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [section.id]);

  const updateProduct = (product: BackendProduct) => setData(previous => previous ? { ...previous, products: previous.products.map(item => item.id === product.id ? product : item) } : previous);
  const createProduct = (product: BackendProduct) => {
    setData(previous => previous ? { ...previous, products: [product, ...previous.products] } : previous);
    setQuery(''); setSelection({ kind: 'product', id: product.id });
    setCatalogueNotice('Gift added as a draft. Add images and page content, then publish when ready.');
  };
  const removeProduct = (id: string) => {
    setData(previous => previous ? { ...previous, products: previous.products.filter(item => item.id !== id) } : previous);
    setSelection(null); setCatalogueNotice('Gift removed. Existing orders and delivered gifts are preserved.');
  };
  const updateTicket = (ticket: CustomTicket) => setData(previous => previous ? { ...previous, tickets: previous.tickets.map(item => item.id === ticket.id ? ticket : item) } : previous);
  const openOrder = (id: string) => { setSelection({ kind: 'order', id }); setOrderTab('orders'); navigate('/admin#orders'); };
  const openTicket = (id: string) => { setSelection({ kind: 'ticket', id }); navigate('/admin#custom-orders'); };
  const matches = (...values: (string | null | undefined)[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const activeProduct = selection?.kind === 'product' ? data?.products.find(item => item.id === selection.id) : undefined;
  const activeOrder = selection?.kind === 'order' ? data?.orders.find(item => item.id === selection.id) : undefined;
  const activeTicket = selection?.kind === 'ticket' ? data?.tickets.find(item => item.id === selection.id) : undefined;
  const activeSupport = selection?.kind === 'support' ? data?.support_requests.find(item => item.id === selection.id) : undefined;
  const navLinks = sections.map(item => <Link key={item.id} to={`/admin#${item.id}`} preventScrollReset aria-current={section.id === item.id ? 'page' : undefined} onClick={() => setSelection(null)}><AdminIcon name={item.icon} /><span>{item.label}</span></Link>);
  const identity = <div className={styles.identity}><AdminIcon name="operations" /><div><p>Administration</p><span>Forever Link workspace</span></div></div>;
  const back = (label: string) => <button className={styles.backButton} type="button" onClick={() => setSelection(null)}><ArrowIcon />{label}</button>;
  const search = (label: string) => <div className={styles.search}><SearchIcon /><input type="search" aria-label={label} placeholder={label} value={query} onChange={event => setQuery(event.target.value)} />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button>}</div>;
  const empty = (title: string, detail: string) => <div className={styles.empty}><h2>{title}</h2><p>{detail}</p></div>;

  return <div className={styles.page}><div className={styles.workspace}>
    <aside className={styles.sidebar}>{identity}<nav className={styles.navigation} aria-label="Administration sections">{navLinks}</nav><div className={styles.sidebarBottom}><Link to="/account">Back to my account <ArrowIcon /></Link><Link to="/gifts">View storefront <ArrowIcon /></Link></div></aside>
    <div className={styles.mobileTop}>{identity}<nav ref={mobileNav} className={styles.capsules} aria-label="Administration sections">{navLinks}</nav></div>
    <div className={styles.content}>
      <header className={styles.sectionHeader}><div className={styles.titleGroup}><h1 ref={heading} tabIndex={-1}>{section.label}</h1><p>{section.description}</p></div>{section.id !== 'coupons' && <div className={styles.refreshControls}><button type="button" className={styles.secondary} disabled={loading} onClick={() => setRevision(value => value + 1)}><AdminIcon name="refresh" />{loading && data ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh records'}</button>{refreshed && <span>Refreshed {refreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}</div>}</header>
      {loading && !data && <LoadingSkeleton variant="list" label="Loading saved records…" />}
      {error && <div className={styles.errorPanel}><p role="alert">{error}</p><button type="button" className={styles.secondary} disabled={loading} onClick={() => setRevision(value => value + 1)}>Try again</button></div>}
      {data && <div className={styles.sectionContent}>
        {section.id === 'overview' && <>
          <dl className={styles.summaryBand}>{[['Catalogue products', data.products.length], ['Store orders', data.orders.length], ['Custom requests', data.tickets.length], ['Support requests', data.support_requests.length]].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
          {(data.jobs.some(job => job.status === 'failed') || data.support_requests.some(request => /^(open|in_progress)$/i.test(request.status))) && <div className={styles.attention}><strong>Needs attention</strong><div>{data.jobs.filter(job => job.status === 'failed').length > 0 && <Link to="/admin#operations">{data.jobs.filter(job => job.status === 'failed').length} failed {data.jobs.filter(job => job.status === 'failed').length === 1 ? 'job' : 'jobs'}</Link>}{data.support_requests.filter(request => /^(open|in_progress)$/i.test(request.status)).length > 0 && <Link to="/admin#support">{data.support_requests.filter(request => /^(open|in_progress)$/i.test(request.status)).length} open support {data.support_requests.filter(request => /^(open|in_progress)$/i.test(request.status)).length === 1 ? 'request' : 'requests'}</Link>}</div></div>}
          <div className={styles.overviewColumns}><section><div className={styles.sectionTitle}><h2>Recent store orders</h2><Link to="/admin#orders" onClick={() => setSelection(null)}>View all <ArrowIcon /></Link></div>{data.orders.length ? <OrderList compact orders={data.orders.slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5)} onSelect={openOrder} /> : empty('No orders recorded yet.', 'Saved store orders will appear here.')}</section><aside className={styles.overviewAside}><div className={styles.sectionTitle}><h2>Custom requests</h2><Link to="/admin#custom-orders" onClick={() => setSelection(null)}>View all <ArrowIcon /></Link></div>{data.tickets.length ? data.tickets.slice(0, 3).map(ticket => <button type="button" className={styles.queueItem} key={ticket.id} onClick={() => openTicket(ticket.id)} aria-label={`View request ${ticket.reference}`}><span><span className={styles.reference}>{ticket.reference}</span><strong>{ticket.brief || 'Custom gift request'}</strong><small>{ticket.approval_recorded_at ? 'Approval recorded' : ticket.design_started_at ? 'Design in progress' : ticket.quote_accepted_at ? 'Quote accepted' : ticket.scope ? 'Quote awaiting acceptance' : 'Quote to prepare'}</small></span><ArrowIcon /></button>) : <p className={styles.muted}>No custom requests recorded.</p>}<section className={styles.operationsSummary}><h2>Operations</h2><p>{data.jobs.filter(job => job.status === 'failed').length ? `${data.jobs.filter(job => job.status === 'failed').length} ${data.jobs.filter(job => job.status === 'failed').length === 1 ? 'job needs' : 'jobs need'} attention` : 'No failed jobs in these records.'}</p><span>Delivery and hosting are tracked separately.</span><Link to="/admin#operations">Open operations <ArrowIcon /></Link></section></aside></div>
        </>}
        {section.id === 'catalogue' && catalogueNotice && <p role="status" className={styles.catalogueNotice}>{catalogueNotice}</p>}
        {section.id === 'catalogue' && (selection?.kind === 'new-product' ? <div className={styles.editorSurface}><AdminProductCreator onCreate={createProduct} onCancel={() => setSelection(null)} /></div> : activeProduct ? <>{back('Back to catalogue')}<div className={styles.editorSurface}><AdminProductEditor key={activeProduct.id} product={activeProduct} onSave={updateProduct} onRemove={removeProduct} /></div></> : <><div className={styles.catalogueToolbar}>{search('Search catalogue')}<button type="button" className={styles.primary} onClick={() => { setCatalogueNotice(''); setSelection({ kind: 'new-product' }); }}>Add gift</button></div><p className={styles.contextNote}>Catalogue changes apply to future orders. Existing orders keep their saved price, template, and hosting period.</p><div className={styles.catalogueList}>{data.products.filter(product => matches(product.title, product.slug)).map(product => <article className={styles.catalogueRow} key={product.id}><div className={styles.catalogueIdentity}>{product.image_url && <img src={product.image_url} alt="" width="60" height="60" />}<div><h2>{product.title}</h2><span>{product.slug}</span></div></div><span className={styles.amount}>{product.price_minor === 0 ? 'Free' : formatMoney(product.price_minor, product.currency)}</span><Status value={product.published ? 'Published' : 'Draft'} /><button type="button" className={styles.secondary} onClick={() => setSelection({ kind: 'product', id: product.id })} aria-label={`Edit gift ${product.title}`}>Edit gift <ArrowIcon /></button></article>)}</div>{!data.products.some(product => matches(product.title, product.slug)) && empty('No gifts found.', query ? 'Try another title or URL slug.' : 'Add your first gift to start the catalogue.')}</>)}
        {section.id === 'orders' && (activeOrder ? <>{back('Back to store orders')}<article className={styles.orderDetail} aria-label={activeOrder.reference}><span className={styles.reference}>{activeOrder.reference}</span><div className={styles.detailTitle}><h2>{activeOrder.product_title}</h2><Status value={giftDeliveryProgress(activeOrder) || activeOrder.fulfilment_status || activeOrder.status} /></div><p className={styles.detailAmount}>{activeOrder.kind === 'free' ? 'Free gift' : formatMoney(activeOrder.amount_minor, activeOrder.currency)}</p><dl className={styles.lifecycle}><div><dt>Payment</dt><dd>{activeOrder.paid_at ? 'Captured' : 'Not captured'}</dd><span>{adminDateTime(activeOrder.paid_at)}</span></div><div><dt>Gift ready</dt><dd>{activeOrder.ready_at ? 'Ready' : 'Not ready'}</dd><span>{adminDateTime(activeOrder.ready_at)}</span></div><div><dt>Release</dt><dd>{activeOrder.released_at ? 'Released' : 'Not released'}</dd><span>{adminDateTime(activeOrder.released_at)}</span></div><div><dt>Delivery</dt><dd>{activeOrder.delivered_at ? 'Confirmed' : 'Not confirmed'}</dd><span>{adminDateTime(activeOrder.delivered_at)}</span></div></dl><section aria-label="Gift delivery"><h3>Gift delivery</h3><GiftDeliveryStatus order={activeOrder} /></section><section className={styles.hosting}><h3>Hosting & retention</h3><p>Hosting is {activeOrder.hosting_active ? 'active' : activeOrder.released_at ? 'ended' : 'not started'}.</p>{activeOrder.expires_at && <p>Hosting deadline: {adminDateTime(activeOrder.expires_at)}</p>}{activeOrder.content_deleted_at && <p>Gift content has been removed. The order reference remains available for support.</p>}</section></article></> : <><div className={styles.subtabs} role="group" aria-label="Order records"><button type="button" aria-pressed={orderTab === 'orders'} onClick={() => setOrderTab('orders')}>Orders</button><button type="button" aria-pressed={orderTab === 'payments'} onClick={() => setOrderTab('payments')}>Payment records</button></div>{orderTab === 'orders' ? <>{search('Search orders')}{data.orders.some(order => matches(order.reference, order.product_title, order.status, order.fulfilment_status)) ? <OrderList orders={data.orders.filter(order => matches(order.reference, order.product_title, order.status, order.fulfilment_status))} onSelect={openOrder} /> : empty('No orders found.', query ? 'Try a gift title, reference, or status.' : 'Saved store orders will appear here.')}</> : <>{data.payments.length ? <div className={styles.paymentList}>{data.payments.map(payment => <article key={payment.id}><div><h2>{formatMoney(payment.amount_minor, payment.currency)}</h2><p>{statusLabel(payment.purpose)}{payment.provider_mode === 'test' ? ' · Test mode, no real money charged' : ''}</p><span className={styles.reference}>{payment.id}</span></div><Status value={payment.status} /><time dateTime={payment.created_at}>{adminDate(payment.created_at)}</time></article>)}</div> : empty('No payment records yet.', 'Saved payment records will appear here.')}</>}</>)}
        {section.id === 'custom-orders' && (activeTicket ? <>{back('Back to custom orders')}<div className={styles.editorSurface}><CustomEditor ticket={activeTicket} payments={data.payments} onChange={updateTicket} /></div></> : <>{search('Search custom orders')}<div className={styles.requestList}>{data.tickets.filter(ticket => matches(ticket.reference, ticket.brief, ticket.status)).map(ticket => <article key={ticket.id}><div><span className={styles.reference}>{ticket.reference}</span><h2>{ticket.brief || 'Custom gift request'}</h2><p>{adminDate(ticket.created_at)} · {formatMoney(ticket.amount_minor, ticket.currency)}</p></div><Status value={ticket.status} /><button type="button" className={styles.secondary} aria-label={`View request ${ticket.reference}`} onClick={() => setSelection({ kind: 'ticket', id: ticket.id })}>View request <ArrowIcon /></button></article>)}</div>{!data.tickets.some(ticket => matches(ticket.reference, ticket.brief, ticket.status)) && empty('No custom requests found.', 'Saved requests and quotes will appear here.')}</>)}
        {section.id === 'support' && (activeSupport ? <>{back('Back to support requests')}<div className={styles.editorSurface}><SupportEditor key={activeSupport.id} request={activeSupport} onChange={request => setData(previous => previous ? { ...previous, support_requests: previous.support_requests.map(item => item.id === request.id ? request : item) } : previous)} /></div></> : <>{search('Search support requests')}<div className={styles.requestList}>{data.support_requests.filter(request => matches(request.reference, request.subject, request.status, request.order_reference)).map(request => <article key={request.id}><div><span className={styles.reference}>{request.reference}</span><h2>{request.subject}</h2><p>{adminDate(request.created_at)}{request.order_reference ? ` · ${request.order_reference}` : ''}</p></div><Status value={request.status} /><button type="button" className={styles.secondary} aria-label={`View request ${request.reference}`} onClick={() => setSelection({ kind: 'support', id: request.id })}>View request <ArrowIcon /></button></article>)}</div>{!data.support_requests.some(request => matches(request.reference, request.subject, request.status, request.order_reference)) && empty('No support requests found.', 'Customer enquiries will appear here.')}</>)}
        {section.id === 'reviews' && <AdminReviews />}
        {section.id === 'coupons' && <AdminCoupons products={data.products} orders={data.orders} onOpenOrder={openOrder} onRefreshCatalogue={() => setRevision(value => value + 1)} />}
        {section.id === 'operations' && (deliveryJob && orderIdPattern.test(deliveryJob)
          ? <AdminWhatsAppTask key={deliveryJob} jobId={deliveryJob} />
          : <AdminOperations />)}
        {section.id === 'access' && <AdminMembers />}
      </div>}
      <footer className={styles.footer}><p>Payment confirmation, gift release, delivery, and hosting are separate states.</p><Link to="/account">Back to my account <ArrowIcon /></Link></footer>
    </div>
  </div></div>;
}
