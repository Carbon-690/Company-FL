import { useEffect, useRef, useState } from 'react';
import { adminDateTime } from '../lib/admin';
import { backendRequest, type BackendProduct, type OrderSummary } from '../lib/backend';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { gifts } from './personalisation/model';
import { CouponEditor } from './CouponEditor';
import { Icon } from './personalisation/icons';
import { audiences, count, dateLabel, istInput, money, offerName, statuses, statusOf, type Coupon } from '../lib/admin-coupons';
import styles from './AdminPanels.module.css';
import s from './AdminCoupons.module.css';

type CouponAttention = {
  id?: string; code: string; order_reference: string; detected_at: string;
  kind?: 'late_capture' | 'mismatch'; provider_payment_id?: string | null; provider_link_id?: string | null;
};
type CouponList = {
  mode?: 'test' | 'live'; coupons: Coupon[]; attention?: CouponAttention[];
  deleted_usage?: Pick<Coupon, 'completed' | 'pending'>;
};
type Confirmation = { id: string; action: 'archive' | 'restore' | 'delete'; error?: string };

const emptyFilters = { query: '', status: '', gift: '', category: '', date: '', sort: 'newest' };

function matchesGift(c: Coupon, product: BackendProduct) {
  if (c.product_id) return c.product_id === product.id;
  if (c.product_ids?.length) return c.product_ids.includes(product.id);
  return !c.categories?.length || c.categories.some(cat => product.categories?.includes(cat));
}

export function AdminCoupons({ products, orders, onOpenOrder, onRefreshCatalogue }: {
  products: BackendProduct[];
  orders: OrderSummary[];
  onOpenOrder: (id: string) => void;
  onRefreshCatalogue: () => void;
}) {
  const [data, setData] = useState<CouponList | null>(null);
  const [editor, setEditor] = useState<{ original?: Coupon; duplicate?: boolean } | null>(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [copied, setCopied] = useState('');
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(''), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    backendRequest<CouponList>('admin.coupons.list').then(result => {
      if (active) { setData(result); setNow(Date.now()); }
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : 'Coupon records could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  function reload() {
    setConfirm(null);
    setLoading(true);
    setError('');
    setRevision(value => value + 1);
  }

  async function save(action: 'admin.coupons.archive' | 'admin.coupons.set_active' | 'admin.coupons.delete', payload: Record<string, unknown>, id: string, success: string) {
    setPending(id);
    setError('');
    setNotice('');
    setConfirm(current => current && { ...current, error: undefined });
    try {
      await backendRequest(action, payload);
      setNotice(success);
      reload();
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'The coupon could not be saved.';
      if (confirm?.id === id) setConfirm({ ...confirm, error: message });
      else setError(message);
    } finally {
      setPending('');
    }
  }

  const disabled = loading || Boolean(pending);
  const eligibleProducts = products.filter(product => product.published && product.kind === 'paid' && product.currency === 'INR' && (product.price_minor ?? 0) > 0 && product.template_version === 2 && gifts.some(gift => gift.key === product.template_key));

  function open(original?: Coupon, duplicate = false) {
    setNotice('');
    setError('');
    setConfirm(null);
    setEditor({ original, duplicate });
  }

  function close(message?: string) {
    setEditor(null);
    if (message) {
      setFilters(emptyFilters);
      setNotice(message);
      reload();
    }
    requestAnimationFrame(() => { start.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); });
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch {
      setError(`Copy unavailable. Select the code manually — ${code}`);
    }
  }

  const coupons = data?.coupons || [];
  const categories = [...new Set(eligibleProducts.flatMap(p => p.categories || []))].sort();
  const update = (patch: Partial<typeof filters>) => {
    setConfirm(null);
    setFilters({ ...filters, ...patch });
  };
  const redeemed = coupons.reduce((sum, c) => sum + c.completed, data?.deleted_usage?.completed ?? 0);
  const reserved = coupons.reduce((sum, c) => sum + c.pending, data?.deleted_usage?.pending ?? 0);
  const visible = coupons.filter(c => {
    const status = statusOf(c, now);
    const expiringActive = filters.status === 'Active' && status === 'Expiring soon';
    if (filters.status ? status !== filters.status && !expiringActive : c.archived) return false;
    if (!`${c.code} ${c.campaign || ''}`.toLowerCase().includes(filters.query.trim().toLowerCase())) return false;
    if (filters.date && ((c.starts_at && istInput(c.starts_at).slice(0, 10) > filters.date)
      || (c.ends_at && istInput(c.ends_at) <= filters.date + 'T00:00'))) return false;
    return !(filters.gift || filters.category) || eligibleProducts.some(p => matchesGift(c, p)
      && (!filters.gift || p.id === filters.gift) && (!filters.category || p.categories?.includes(filters.category))
      && p.price_minor! >= (c.minimum_minor || 0));
  }).sort((a, b) => {
    if (filters.sort === 'used') return b.completed - a.completed;
    if (filters.sort === 'expiry') return (a.ends_at || 'z').localeCompare(b.ends_at || 'z');
    if (filters.sort === 'code') return a.code.localeCompare(b.code);
    return (b.created_at || '').localeCompare(a.created_at || '');
  });

  const active = coupons.filter(c => ['Active', 'Expiring soon'].includes(statusOf(c, now))).length;
  const expiring = coupons.filter(c => statusOf(c, now) === 'Expiring soon').length;
  const extras = [filters.gift, filters.category, filters.date].filter(Boolean).length;
  if (editor) return <div className={styles.panel}><CouponEditor products={eligibleProducts} {...editor} onClose={close} /></div>;

  return <div className={styles.panel}>
    <div className={s.bar} ref={start} tabIndex={-1}>
      <button type="button" className={styles.button} disabled={disabled || !data} onClick={() => open()}><Icon name="plus" size={18} />Create coupon</button>
      <button type="button" className={styles.textButton} aria-label="Refresh coupons" disabled={disabled} onClick={() => { reload(); onRefreshCatalogue(); }}>
        <Icon name="rotate" size={17} />{loading && data ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}
    {loading && !data && <LoadingSkeleton variant="list" label="Loading coupons…" />}
    {data && <>
      {data.mode === 'test' && <p className={styles.failureNote}>Test usage counts. Coupon settings also apply to live checkout.</p>}
      {Boolean(data.attention?.length) && <section className={styles.section} aria-labelledby="coupon-attention-heading">
        <div className={styles.sectionHeading}><h2 id="coupon-attention-heading">Payments needing attention</h2></div>
        <p className={styles.sectionDescription}>Review these orders and their Razorpay records before taking action.</p>
        <ul className={styles.recordList}>{data.attention?.map(item => {
          const order = orders.find(record => record.reference === item.order_reference);
          return <li key={item.id || `${item.order_reference}-${item.provider_payment_id}`} className={styles.record}>
            <div className={styles.recordHeading}><h3>{item.order_reference}</h3><span className={styles.badge} data-tone="warning">{item.kind === 'mismatch' ? 'Payment details differ' : 'Late capture'}</span></div>
            <p className={styles.meta}>Coupon {item.code} · <time dateTime={item.detected_at}>{adminDateTime(item.detected_at)}</time></p>
            {item.provider_payment_id && <p className={styles.reference}>Razorpay payment {item.provider_payment_id}</p>}
            {item.provider_link_id && <p className={styles.reference}>Razorpay link {item.provider_link_id}</p>}
            {order && <div className={styles.recordActions}><button type="button" className={styles.secondary} onClick={() => onOpenOrder(order.id)}>View order {item.order_reference}</button></div>}
          </li>;
        })}</ul>
      </section>}

      {(coupons.length > 0 || redeemed > 0 || reserved > 0) &&
        <dl className={s.totals}>
          <div><dt>Active</dt><dd>{active}</dd></div>
          <div><dt title="Active offers ending within 72 hours">Expiring soon</dt><dd>{expiring}</dd></div>
          <div><dt>Redeemed</dt><dd>{count(redeemed)}</dd></div>
          <div><dt>Pending</dt><dd>{count(reserved)}</dd></div>
        </dl>}
      {coupons.length === 0 ? <div className={styles.empty}>
        <h2>No coupons yet</h2><p>Create an offer for a gift, a collection or the whole Store.</p>
      </div> : <>
        <div className={s.filterBar}>
          <input type="search" aria-label="Search coupons" placeholder="Search code or campaign" value={filters.query} onChange={e => update({ query: e.target.value })} />
          <select aria-label="Coupon status" value={filters.status} onChange={e => update({ status: e.target.value })}>
            <option value="">All unarchived</option>{statuses.map(status => <option key={status}>{status}</option>)}
          </select>
          <button type="button" className={styles.secondary} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <Icon name="sliders" size={16} />Filters{extras > 0 && ` (${extras})`}
          </button>
        </div>
        {expanded && <div className={s.filters}>
          <label>Gift<select value={filters.gift} onChange={e => update({ gift: e.target.value })}>
            <option value="">Any gift</option>{eligibleProducts.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select></label>
          <label>Category<select value={filters.category} onChange={e => update({ category: e.target.value })}>
            <option value="">Any category</option>{categories.map(cat => <option key={cat}>{cat}</option>)}
          </select></label>
          <label>Valid on (IST)<input type="date" value={filters.date} onChange={e => update({ date: e.target.value })} /></label>
        </div>}
        <div className={s.resultBar}>
          <span aria-live="polite">{visible.length} {visible.length === 1 ? 'coupon' : 'coupons'}</span>
          {(extras > 0 || filters.query || filters.status) && <button type="button" className={styles.textButton} onClick={() => update(emptyFilters)}>Clear filters</button>}
          <select aria-label="Sort coupons" value={filters.sort} onChange={e => update({ sort: e.target.value })}>
            <option value="newest">Newest first</option><option value="expiry">Ending first</option>
            <option value="used">Most used</option><option value="code">Code A–Z</option>
          </select>
        </div>
        <section aria-label="Saved coupons" aria-busy={loading} className={s.list}>
          {visible.length === 0 && <div className={styles.empty}><h3>No matching coupons</h3><p>Try another code or clear the filters.</p></div>}
          {visible.map(c => {
            const status = statusOf(c, now);
            const availableNow = ['Active', 'Expiring soon'].includes(status);
            const action = c.active ? 'Pause' : 'Resume';
            const archiveAction = c.archived ? 'restore' : 'archive';
            const confirmation = confirm?.id === c.id ? confirm : null;
            const deleting = confirmation?.action === 'delete';
            const names = (c.product_id ? [c.product_id] : c.product_ids || []).map(id => products.find(p => p.id === id)?.title || c.product_title || 'Unavailable gift');
            const scope = names.join(', ') || c.categories?.join(', ') || 'All eligible gifts';
            const tone = status === 'Active' ? 'success' : ['Expiring soon','Remaining uses held','No eligible gifts'].includes(status) ? 'warning' : status === 'Scheduled' ? 'featured' : 'neutral';
            return <article key={c.id} aria-labelledby={`coupon-${c.id}`} className={s.ticket}>
              <div className={s.identity}>
                <div className={s.name}>
                  <h3 id={`coupon-${c.id}`}>{c.code}</h3>
                  <button type="button" className={styles.textButton} aria-label={`Copy ${c.code}`} title="Copy code" onClick={() => copy(c.code)}>
                    <Icon name={copied === c.code ? 'check' : 'copy'} size={17} />
                  </button>
                  <span className={styles.badge} data-tone={tone}>{status}</span>
                </div>
                {copied === c.code && <p role="status" className={styles.meta}>Code copied</p>}
                {c.campaign && <p className={s.campaign}>{c.campaign}</p>}
                <p><strong>{offerName(c)}</strong> · {scope}</p>
                <p className={styles.meta}>{audiences[c.audience] || audiences.everyone} · {count(c.account_limit === undefined ? 1 : c.account_limit)} per account
                  {c.minimum_minor > 0 && ` · Min ${money(c.minimum_minor)}`}</p>
                <p className={styles.meta}>{c.starts_at && `From ${dateLabel(c.starts_at)} IST · `}{c.ends_at ? `Ends ${dateLabel(c.ends_at)} IST` : 'No expiry'}</p>
                {c.needs_attention > 0 && <p className={styles.failureNote}>{c.needs_attention} needs attention</p>}
              </div>
              <div className={s.usage}>
                <dl className={s.counts}>
                  <div><dt>Available now</dt><dd>{availableNow ? count(c.available) : '0'}</dd></div>
                  <div><dt>Limit</dt><dd>{count(c.redemption_limit)}</dd></div>
                  <div><dt>Completed</dt><dd>{count(c.completed)}</dd></div>
                  <div><dt>Pending</dt><dd>{count(c.pending)}</dd></div>
                </dl>
                {c.redemption_limit && <div className={s.meter} aria-hidden="true">
                  <i style={{ width: `${100 * c.completed / c.redemption_limit}%` }} />
                  <i style={{ width: `${100 * c.pending / c.redemption_limit}%` }} />
                </div>}
              </div>
              <div className={s.actions}>
                {!c.archived && <>
                  <button type="button" className={styles.secondary} onClick={() => open(c)} disabled={disabled}>Edit</button>
                  <button type="button" className={styles.textButton} disabled={disabled} aria-label={`${action} ${c.code}`}
                    onClick={() => save('admin.coupons.set_active', { coupon_id: c.id, active: !c.active }, c.id,
                      c.active ? `${c.code} paused. Existing payment links still work.` : `${c.code} resumed.`)}>
                    {pending === c.id ? <LoadingIndicator>Saving…</LoadingIndicator> : action}
                  </button>
                </>}
                <button type="button" className={styles.textButton} disabled={disabled} onClick={() => open(c, true)}>Duplicate</button>
                <button type="button" className={styles.textButton} disabled={disabled} aria-expanded={confirmation?.action === archiveAction}
                  onClick={() => setConfirm(confirmation?.action === archiveAction ? null : { id: c.id, action: archiveAction })}>{c.archived ? 'Restore' : 'Archive'}</button>
                {c.archived && <button type="button" className={`${styles.textButton} ${s.delete}`} disabled={disabled} aria-expanded={deleting}
                  onClick={() => setConfirm(deleting ? null : { id: c.id, action: 'delete' })}>
                  <Icon name="trash" size={16} />Delete
                </button>}
              </div>
              {confirmation && <div className={s.confirm} data-delete={deleting}>
                {deleting ? <p id={`delete-${c.id}`}><strong>Delete {c.code} permanently?</strong> You can’t restore this coupon or reuse its code. Existing payment links and order history will stay intact.</p>
                  : <p>{c.archived ? 'Restore as paused? You can resume it after reviewing the settings.' : 'Archive this coupon? New uses will stop. Existing payments and history will be kept.'}</p>}
                {confirmation.error && <p role="alert" className={styles.error}>{confirmation.error}</p>}
                {deleting ? <button type="button" className={styles.button} disabled={disabled} aria-describedby={`delete-${c.id}`}
                  onClick={() => save('admin.coupons.delete', { coupon_id: c.id, revision: c.revision }, c.id, `${c.code} deleted.`)}>
                  {pending === c.id ? <LoadingIndicator>Deleting…</LoadingIndicator> : 'Confirm delete'}
                </button> : <button type="button" className={styles.button} disabled={disabled} onClick={() => save('admin.coupons.archive',
                  { coupon_id: c.id, archived: !c.archived }, c.id, c.archived ? `${c.code} restored as paused.` : `${c.code} archived.`)}>
                  {c.archived ? 'Confirm restore' : 'Confirm archive'}
                </button>}
                <button type="button" disabled={disabled} className={styles.textButton} onClick={() => setConfirm(null)}>Cancel</button>
              </div>}
            </article>;
          })}
        </section>
      </>}
    </>}
  </div>;
}
