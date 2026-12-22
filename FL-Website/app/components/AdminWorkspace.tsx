import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { GiftDeliveryStatus, giftDeliveryProgress } from './GiftDelivery';
import { backendRequest, formatMoney, statusLabel, type BackendProduct, type CustomTicket, type OrderSummary } from '../lib/backend';
import { adminDate, adminDateTime, adminStatusTone, type AdminOverview } from '../lib/admin';
import { AdminProductEditor } from './AdminProductEditor';
import { AdminProductCreator } from './AdminProductCreator';
import { AdminStoreOrder } from './AdminStoreOrder';
import { AdminCoupons } from './AdminCoupons';
import { AdminMembers, AdminReviews } from './AdminCommunity';
import { AdminOperations } from './AdminOperations';
import { WhatsAppQueue, useWhatsAppQueue } from './WhatsAppQueue';
import { AdminWhatsAppTask } from './AdminWhatsAppTask';
import { orderIdPattern } from '../auth/sign-in-return';
import { CustomEditor, SupportEditor } from './AdminRecordEditors';
import { ArrowIcon, SearchIcon } from './icons';
import { TopicIcon } from './HelpArtwork';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import { Workspace } from './Workspace';
import styles from './AdminWorkspace.module.css';

const sections = [
  { id: 'overview', label: 'Overview', description: 'Recent orders and requests across Forever Link.' },
  { id: 'catalogue', label: 'Gift Catalogue', description: 'Edit gifts, prices and what appears in the store.' },
  { id: 'coupons', label: 'Coupons', description: 'Create discounts and check redemptions.' },
  { id: 'orders', label: 'Store Orders', description: 'Check payment, release, delivery and hosting separately.' },
  { id: 'whatsapp', label: 'WhatsApp Delivery', description: '' },
  { id: 'custom-orders', label: 'Custom Orders', description: 'Review briefs, prepare quotes and track approvals.' },
  { id: 'reviews', label: 'Reviews', description: '' },
  { id: 'support', label: 'Customers & Support', description: 'Review customer messages and update each request.' },
  { id: 'operations', label: 'Operations', description: '' },
  { id: 'access', label: 'Admin Access', description: '' },
] as const;

type Selection = { kind: 'product' | 'order' | 'ticket' | 'support'; id: string } | { kind: 'new-product' | 'reorder' } | null;

function byStorePosition(a: BackendProduct, b: BackendProduct) {
  if (a.position === undefined || b.position === undefined) return 0;
  return a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function Status({ value }: { value: string }) {
  return <span className={`${styles.badge} ${styles[adminStatusTone(value)]}`}>{statusLabel(value)}</span>;
}

function AdminOrder({ order }: { order: OrderSummary }) {
  const stages = [
    { label: 'Payment', at: order.paid_at || order.coupon_confirmed_at,
      yes: order.paid_at ? 'Captured' : 'Covered by coupon', no: order.kind === 'free' ? 'Free gift' : 'Not captured' },
    { label: 'Gift ready', at: order.ready_at, yes: 'Ready', no: 'Not ready' },
    { label: 'Release', at: order.released_at, yes: 'Released', no: 'Not released' },
    { label: 'Delivery', at: order.delivered_at, yes: 'Confirmed', no: 'Not confirmed' },
  ];

  return <article className={styles.orderDetail} aria-label={order.reference}>
    <header className={styles.recordHeader}>
      <div>
        <span className={styles.reference}>Order #{order.reference} · {adminDate(order.created_at)}</span>
        <h2>{order.product_title}</h2>
        <Status value={giftDeliveryProgress(order) || order.fulfilment_status || order.status} />
      </div>
      <strong>{order.kind === 'free' ? 'Free gift' : formatMoney(order.amount_minor, order.currency)}</strong>
    </header>
    <dl className={styles.lifecycle}>
      {stages.map(stage => <div key={stage.label} data-confirmed={!!stage.at}>
        <dt>{stage.label}</dt>
        <dd>{stage.at ? stage.yes : stage.no}</dd>
        {stage.at && <dd><time dateTime={stage.at}>{adminDateTime(stage.at)}</time></dd>}
      </div>)}
    </dl>
    <div className={styles.orderFacts}>
      <section aria-label="Gift delivery">
        <h3><OccasionIcon name="sorry" />Gift delivery</h3>
        <GiftDeliveryStatus order={order} contacts={order.delivery} />
      </section>
      <section>
        <h3><TopicIcon topic="technical" />Hosting &amp; retention</h3>
        <p>Hosting is {order.hosting_active ? 'active' : order.released_at ? 'ended' : 'not started'}.</p>
        {order.expires_at && <p>Hosting deadline: {adminDateTime(order.expires_at)}</p>}
        {order.content_deleted_at && <p>Gift content has been removed. The order reference remains available for support.</p>}
      </section>
    </div>
  </article>;
}

function OrderList({ orders, onSelect, compact = false }: { orders: OrderSummary[]; onSelect: (id: string) => void; compact?: boolean }) {
  return <div className={compact ? styles.compactOrders : styles.orderList}>
    <div className={styles.orderHead} aria-hidden="true"><span>Gift and reference</span><span>Status</span><span>Amount</span><span>Created</span><span /></div>
    {orders.map(order => <article key={order.id} className={styles.orderRow}>
      <div className={styles.recordTitle}><h3>{order.product_title}</h3><span className={styles.reference}>{order.reference}</span></div>
      <div><Status value={order.fulfilment_status || order.status} /></div>
      <span className={styles.amount}>{order.kind === 'free' ? 'Free' : formatMoney(order.amount_minor, order.currency)}</span>
      <time className={styles.date} dateTime={order.created_at}>{adminDate(order.created_at)}</time>
      <button className={styles.rowAction} type="button" aria-label={`View order ${order.reference}`} onClick={() => onSelect(order.id)}><InkArrow /></button>
    </article>)}
  </div>;
}

function Overview({ data, onNavigate, openOrder, openTicket }: {
  data: AdminOverview;
  onNavigate: () => void;
  openOrder: (id: string) => void;
  openTicket: (id: string) => void;
}) {
  const failed = data.jobs.filter(job => job.status === 'failed').length;
  const open = data.support_requests.filter(request => /^(open|in_progress)$/i.test(request.status)).length;
  const totals = [
    { id: 'catalogue', label: 'Catalogue products', count: data.products.length },
    { id: 'orders', label: 'Store orders', count: data.orders.length },
    { id: 'custom-orders', label: 'Custom requests', count: data.tickets.length },
    { id: 'support', label: 'Support requests', count: data.support_requests.length },
  ];
  const latestOrders = data.orders.slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5);

  return <>
    {(failed > 0 || open > 0) && <section className={styles.attention} aria-labelledby="attention-heading">
      <h2 id="attention-heading">Needs attention</h2>
      <div>
        {failed > 0 && <Link to="/admin#operations" onClick={onNavigate}>{failed} failed {failed === 1 ? 'job' : 'jobs'} <InkArrow /></Link>}
        {open > 0 && <Link to="/admin#support" onClick={onNavigate}>{open} open support {open === 1 ? 'request' : 'requests'} <InkArrow /></Link>}
      </div>
    </section>}
    <nav className={styles.summaryBand} aria-label="Record totals">
      {totals.map(({ id, label, count }) => <Link key={id} to={`/admin#${id}`} onClick={onNavigate}>
        <span>{label}</span>
        <strong>{count.toLocaleString('en-IN')}</strong>
        <InkArrow />
      </Link>)}
    </nav>
    <div className={styles.overviewColumns}>
      <section aria-labelledby="recent-heading">
        <div className={styles.sectionTitle}>
          <h2 id="recent-heading">Recent store orders</h2>
          <Link to="/admin#orders" onClick={onNavigate}>View all <InkArrow /></Link>
        </div>
        {latestOrders.length ? <OrderList compact orders={latestOrders} onSelect={openOrder} /> : <p className={styles.muted}>No orders recorded yet.</p>}
      </section>
      <section aria-labelledby="custom-heading">
        <div className={styles.sectionTitle}>
          <h2 id="custom-heading">Custom requests</h2>
          <Link to="/admin#custom-orders" onClick={onNavigate}>View all <InkArrow /></Link>
        </div>
        {data.tickets.length ? data.tickets.slice(0, 3).map(ticket => <button type="button" className={styles.queueItem} key={ticket.id} onClick={() => openTicket(ticket.id)} aria-label={`View request ${ticket.reference}`}>
          <span>
            <span className={styles.reference}>{ticket.reference}</span>
            <strong>{ticket.brief || 'Custom gift request'}</strong>
            <small>{ticket.approval_recorded_at ? 'Approval recorded' : ticket.design_started_at ? 'Design in progress' : ticket.quote_accepted_at ? 'Quote accepted' : ticket.scope ? 'Quote awaiting acceptance' : 'Quote to prepare'}</small>
          </span>
          <InkArrow />
        </button>) : <p className={styles.muted}>No custom requests recorded.</p>}
      </section>
    </div>
  </>;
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
  const reorderButton = useRef<HTMLButtonElement>(null);
  const [orderTab, setOrderTab] = useState<'orders' | 'payments'>('orders');
  const records = useRef<HTMLDivElement>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    backendRequest<AdminOverview>('admin.overview').then(result => { if (active) { setData(result); setRefreshed(new Date()); } }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Records could not be loaded. Please try again.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  useEffect(() => {
    setQuery('');
  }, [section.id]);

  // Opening a record from a long list should start at its details, including on a phone.
  useEffect(() => {
    const list = records.current;
    if (!list || !selection) return;
    list.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [selection]);

  const showList = () => {
    setSelection(null);
    setOrderTab('orders');
  };
  // Cover operations return public fields only. Retain the Admin sort position.
  const updateProduct = (product: BackendProduct) => setData(previous => previous ? {
    ...previous,
    products: previous.products.map(item => item.id === product.id
      ? { ...product, position: product.position ?? item.position } : item).sort(byStorePosition),
  } : previous);
  const createProduct = (product: BackendProduct) => {
    setData(previous => previous ? { ...previous, products: [...previous.products, product].sort(byStorePosition) } : previous);
    setQuery(''); setSelection({ kind: 'product', id: product.id });
    setCatalogueNotice('Gift added as a draft. Add images and page content, then publish when ready.');
  };
  const removeProduct = (id: string) => {
    setData(previous => previous ? { ...previous, products: previous.products.filter(item => item.id !== id) } : previous);
    setSelection(null); setCatalogueNotice('Gift removed. Existing orders and delivered gifts are preserved.');
  };
  const finishReorder = (products?: BackendProduct[]) => {
    if (products) {
      setData(previous => previous ? { ...previous, products } : previous);
      setCatalogueNotice('Store order saved.');
      setQuery('');
    }
    setSelection(current => current?.kind === 'reorder' ? null : current);
    requestAnimationFrame(() => reorderButton.current?.focus());
  };
  const updateTicket = (ticket: CustomTicket) => setData(previous => previous ? { ...previous, tickets: previous.tickets.map(item => item.id === ticket.id ? ticket : item) } : previous);
  const openOrder = (id: string) => { setSelection({ kind: 'order', id }); setOrderTab('orders'); navigate('/admin#orders'); };
  const openTicket = (id: string) => { setSelection({ kind: 'ticket', id }); navigate('/admin#custom-orders'); };
  const matches = (...values: (string | null | undefined)[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const activeProduct = selection?.kind === 'product' ? data?.products.find(item => item.id === selection.id) : undefined;
  const activeOrder = selection?.kind === 'order' ? data?.orders.find(item => item.id === selection.id) : undefined;
  const activeTicket = selection?.kind === 'ticket' ? data?.tickets.find(item => item.id === selection.id) : undefined;
  const activeSupport = selection?.kind === 'support' ? data?.support_requests.find(item => item.id === selection.id) : undefined;
  const back = (label: string) => <button className={styles.backButton} type="button" onClick={() => setSelection(null)}><ArrowIcon />{label}</button>;
  const search = (label: string) => <div className={styles.search}><SearchIcon /><input type="search" aria-label={label} placeholder={label} value={query} onChange={event => setQuery(event.target.value)} />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button>}</div>;
  const empty = (title: string, detail: string) => <div className={styles.empty}><h2>{title}</h2><p>{detail}</p></div>;

  const taskId = deliveryJob && orderIdPattern.test(deliveryJob) ? deliveryJob : null;
  const queue = useWhatsAppQueue(section.id === 'whatsapp' && !taskId);
  const navigation = sections.map(item => item.id === 'whatsapp' ? { ...item, count: queue.count } : item);
  const reordering = section.id === 'catalogue' && selection?.kind === 'reorder';
  const hasOwnRefresh = reordering || ['whatsapp', 'access', 'coupons', 'operations', 'reviews'].includes(section.id);
  const canReorder = (data?.products.filter(product => product.published).length ?? 0) > 1;
  const matchingGifts = data?.products.filter(product => matches(product.title, product.slug)) ?? [];
  return <Workspace kind="admin" sections={navigation} section={section} onNavigate={showList}
    actions={!hasOwnRefresh && <div className={styles.refreshControls}>
      <button type="button" className={styles.secondary} disabled={loading} onClick={() => setRevision(value => value + 1)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 7a9 9 0 0 0-15-2L2 8m0-6v6h6m-4 9a9 9 0 0 0 15 2l3-3m0 6v-6h-6" />
        </svg>
        {loading && data ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh records'}
      </button>
      {refreshed && <span>Refreshed {refreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
    </div>}>
    {section.id !== 'whatsapp' && loading && !data && <LoadingSkeleton variant="list" label="Loading saved records…" />}
    {section.id !== 'whatsapp' && error && <div className={styles.errorPanel}><p role="alert">{error}</p><button type="button" className={styles.secondary} disabled={loading} onClick={() => setRevision(value => value + 1)}>Try again</button></div>}
    {section.id === 'whatsapp' && <div className={styles.sectionContent}>
      {taskId ? <AdminWhatsAppTask key={taskId} jobId={taskId} onChange={queue.refresh} /> : <WhatsAppQueue queue={queue} />}
    </div>}
    {data && section.id !== 'whatsapp' && <div ref={records} tabIndex={-1} className={styles.sectionContent}>
      {section.id === 'overview' && <Overview data={data} onNavigate={showList} openOrder={openOrder} openTicket={openTicket} />}
      {section.id === 'catalogue' && catalogueNotice && <p role="status" className={styles.catalogueNotice}>{catalogueNotice}</p>}
      {section.id === 'catalogue' && (reordering
        ? <AdminStoreOrder products={data.products} onSave={finishReorder} onCancel={() => finishReorder()} />
        : selection?.kind === 'new-product'
          ? <div className={styles.editorSurface}><AdminProductCreator onCreate={createProduct} onCancel={() => setSelection(null)} /></div>
          : activeProduct
            ? <>{back('Back to catalogue')}<div className={styles.editorSurface}><AdminProductEditor key={activeProduct.id} product={activeProduct} onSave={updateProduct} onRemove={removeProduct} /></div></>
            : <>
              <div className={styles.catalogueToolbar}>
                {search('Search catalogue')}
                <button type="button" ref={reorderButton} className={styles.secondary} disabled={loading || !canReorder}
                  onClick={() => { setCatalogueNotice(''); setSelection({ kind: 'reorder' }); }}>Reorder gifts</button>
                <button type="button" className={styles.primary} onClick={() => { setCatalogueNotice(''); setSelection({ kind: 'new-product' }); }}>Add gift</button>
              </div>
              <p className={styles.contextNote}>{!canReorder && 'Publish at least two gifts to change the store order. '}Catalogue changes apply to future orders. Existing orders keep their saved price, template, and hosting period.</p>
              <div className={styles.catalogueList}>
                {matchingGifts.map(product => <article className={styles.catalogueRow} key={product.id}>
                  <div className={styles.catalogueIdentity}>
                    {product.image_url && <img src={product.image_url} alt="" width="60" height="60" />}
                    <div><h2>{product.title}</h2><span>{product.slug}</span></div>
                  </div>
                  <span className={styles.amount}>{product.price_minor === 0 ? 'Free' : formatMoney(product.price_minor, product.currency)}</span>
                  <Status value={product.published ? 'Published' : 'Draft'} />
                  <button type="button" className={styles.secondary} onClick={() => { setCatalogueNotice(''); setSelection({ kind: 'product', id: product.id }); }}
                    aria-label={`Edit gift ${product.title}`}>Edit gift <ArrowIcon /></button>
                </article>)}
              </div>
              {!matchingGifts.length && empty('No gifts found.', query ? 'Try another title or URL slug.' : 'Add your first gift to start the catalogue.')}
            </>)}
      {section.id === 'orders' && (activeOrder ? <>{back('Back to store orders')}<AdminOrder order={activeOrder} /></> : <><div className={styles.subtabs} role="group" aria-label="Order records"><button type="button" aria-pressed={orderTab === 'orders'} onClick={() => setOrderTab('orders')}>Orders</button><button type="button" aria-pressed={orderTab === 'payments'} onClick={() => setOrderTab('payments')}>Payment records</button></div>{orderTab === 'orders' ? <>{search('Search orders')}{data.orders.some(order => matches(order.reference, order.product_title, order.status, order.fulfilment_status)) ? <OrderList orders={data.orders.filter(order => matches(order.reference, order.product_title, order.status, order.fulfilment_status))} onSelect={openOrder} /> : empty('No orders found.', query ? 'Try a gift title, reference, or status.' : 'Saved store orders will appear here.')}</> : <>{data.payments.length ? <div className={styles.paymentList}>{data.payments.map(payment => <article key={payment.id}><div><h2>{formatMoney(payment.amount_minor, payment.currency)}</h2><p>{statusLabel(payment.purpose)}{payment.provider_mode === 'test' ? ' · Test mode, no real money charged' : ''}</p><span className={styles.reference}>{payment.id}</span></div><Status value={payment.status} /><time dateTime={payment.created_at}>{adminDate(payment.created_at)}</time></article>)}</div> : empty('No payment records yet.', 'Saved payment records will appear here.')}</>}</>)}
      {section.id === 'custom-orders' && (activeTicket ? <>{back('Back to custom orders')}<div className={styles.editorSurface}><CustomEditor ticket={activeTicket} payments={data.payments} onChange={updateTicket} /></div></> : <>{search('Search custom orders')}<div className={styles.requestList}>{data.tickets.filter(ticket => matches(ticket.reference, ticket.brief, ticket.status)).map(ticket => <article key={ticket.id}><div><span className={styles.reference}>{ticket.reference}</span><h2>{ticket.brief || 'Custom gift request'}</h2><p>{adminDate(ticket.created_at)} · {formatMoney(ticket.amount_minor, ticket.currency)}</p></div><Status value={ticket.status} /><button type="button" className={styles.secondary} aria-label={`View request ${ticket.reference}`} onClick={() => setSelection({ kind: 'ticket', id: ticket.id })}>View request <ArrowIcon /></button></article>)}</div>{!data.tickets.some(ticket => matches(ticket.reference, ticket.brief, ticket.status)) && empty('No custom requests found.', 'Saved requests and quotes will appear here.')}</>)}
      {section.id === 'support' && (activeSupport ? <>{back('Back to support requests')}<div className={styles.editorSurface}><SupportEditor key={activeSupport.id} request={activeSupport} onChange={request => setData(previous => previous ? { ...previous, support_requests: previous.support_requests.map(item => item.id === request.id ? request : item) } : previous)} /></div></> : <>{search('Search support requests')}<div className={styles.requestList}>{data.support_requests.filter(request => matches(request.reference, request.subject, request.status, request.order_reference)).map(request => <article key={request.id}><div><span className={styles.reference}>{request.reference}</span><h2>{request.subject}</h2><p>{adminDate(request.created_at)}{request.order_reference ? ` · ${request.order_reference}` : ''}</p></div><Status value={request.status} /><button type="button" className={styles.secondary} aria-label={`View request ${request.reference}`} onClick={() => setSelection({ kind: 'support', id: request.id })}>View request <ArrowIcon /></button></article>)}</div>{!data.support_requests.some(request => matches(request.reference, request.subject, request.status, request.order_reference)) && empty('No support requests found.', 'Customer enquiries will appear here.')}</>)}
      {section.id === 'reviews' && <AdminReviews />}
      {section.id === 'coupons' && <AdminCoupons products={data.products} orders={data.orders} onOpenOrder={openOrder} onRefreshCatalogue={() => setRevision(value => value + 1)} />}
      {section.id === 'operations' && (deliveryJob && orderIdPattern.test(deliveryJob)
        ? <AdminWhatsAppTask key={deliveryJob} jobId={deliveryJob} onChange={queue.refresh} />
        : <AdminOperations />)}
      {section.id === 'access' && <AdminMembers />}
    </div>}
  </Workspace>;
}
