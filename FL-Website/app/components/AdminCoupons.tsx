import { useEffect, useState, type FormEvent } from 'react';
import { adminDateTime } from '../lib/admin';
import { backendRequest, type BackendProduct, type OrderSummary } from '../lib/backend';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { gifts } from './personalisation/model';
import styles from './AdminPanels.module.css';
import couponStyles from './AdminCoupons.module.css';

type Coupon = {
  id: string;
  code: string;
  product_id: string | null;
  product_title?: string | null;
  discount_bps: number;
  redemption_limit: number;
  active: boolean;
  completed: number;
  pending: number;
  available: number;
  needs_attention: number;
};
type CouponAttention = {
  id?: string; code: string; order_reference: string; detected_at: string;
  kind?: 'late_capture' | 'mismatch'; provider_payment_id?: string | null; provider_link_id?: string | null;
};
type CouponList = { coupons: Coupon[]; attention?: CouponAttention[] };

const maxRedemptionLimit = 2_147_483_647;
const emptyDraft = { code: '', productId: '', discount: '', limit: '' };

export function AdminCoupons({ products, orders, onOpenOrder, onRefreshCatalogue }: {
  products: BackendProduct[];
  orders: OrderSummary[];
  onOpenOrder: (id: string) => void;
  onRefreshCatalogue: () => void;
}) {
  const [data, setData] = useState<CouponList | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    backendRequest<CouponList>('admin.coupons.list').then(result => {
      if (active) setData(result);
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : 'Coupon records could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  function reload() {
    setLoading(true);
    setError('');
    setRevision(value => value + 1);
  }

  async function save(action: 'admin.coupons.create' | 'admin.coupons.set_active', payload: Record<string, unknown>, id: string, success: string) {
    setPending(id);
    setError('');
    setNotice('');
    try {
      await backendRequest(action, payload);
      if (action === 'admin.coupons.create') setDraft(emptyDraft);
      setNotice(success);
      reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The coupon could not be saved.');
    } finally {
      setPending('');
    }
  }

  const disabled = loading || Boolean(pending);
  const eligibleProducts = products.filter(product => product.published && product.kind === 'paid' && product.currency === 'INR' && (product.price_minor ?? 0) > 0 && product.template_version === 2 && gifts.some(gift => gift.key === product.template_key));

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setNotice('');
    const code = draft.code.trim().replace(/[a-z]/g, letter => letter.toUpperCase());
    if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(code)) {
      setError('Start the code with a letter or number and use up to 40 letters, numbers, hyphens or underscores.');
      return;
    }
    const percentage = draft.discount.trim();
    const discountBps = Math.round(Number(percentage) * 100);
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(percentage) || discountBps < 1 || discountBps > 10_000) {
      setError('Enter a percentage from 0.01 to 100 with up to two decimal places.');
      return;
    }
    const limit = draft.limit.trim();
    const redemptionLimit = Number(limit);
    if (!/^\d+$/.test(limit) || redemptionLimit < 1 || redemptionLimit > maxRedemptionLimit) {
      setError('Enter a positive whole number up to 2,147,483,647 for the redemption limit.');
      return;
    }
    if (draft.productId && !eligibleProducts.some(product => product.id === draft.productId)) {
      setError('Select an eligible gift or choose all eligible gifts.');
      return;
    }
    void save('admin.coupons.create', { code, product_id: draft.productId || null, discount_bps: discountBps, redemption_limit: redemptionLimit }, 'create', `Coupon ${code} created.`);
  }

  return <div className={styles.panel}>
    <div className={styles.toolbar}>
      <p className={styles.intro}>Storewide coupons apply to current and future eligible gifts.</p>
      <button type="button" className={styles.secondary} disabled={disabled} onClick={() => { reload(); onRefreshCatalogue(); }}>
        {loading && data ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh coupons'}
      </button>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.success}>{notice}</p>}
    {loading && !data && <LoadingSkeleton variant="list" label="Loading coupons…" />}
    {data && <>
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

      <section className={styles.section} aria-labelledby="coupon-create-heading">
        <div className={styles.sectionHeading}><h2 id="coupon-create-heading">Create a coupon</h2></div>
        <form onSubmit={create}>
          <fieldset disabled={disabled} className={couponStyles.formFields}>
            <label>Coupon code
              <input required value={draft.code} onChange={event => setDraft({ ...draft, code: event.target.value })} autoComplete="off" spellCheck={false} />
            </label>
            <label>Applies to
              <select value={draft.productId} onChange={event => setDraft({ ...draft, productId: event.target.value })}>
                <option value="">All eligible gifts</option>
                {eligibleProducts.map(product => <option key={product.id} value={product.id}>{product.title}</option>)}
              </select>
            </label>
            <label>Discount percentage
              <input required inputMode="decimal" value={draft.discount} onChange={event => setDraft({ ...draft, discount: event.target.value })} />
            </label>
            <label>Redemption limit
              <input required inputMode="numeric" value={draft.limit} onChange={event => setDraft({ ...draft, limit: event.target.value })} />
            </label>
            <button type="submit" className={styles.button}>{pending === 'create' ? <LoadingIndicator>Creating…</LoadingIndicator> : 'Create coupon'}</button>
          </fieldset>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="coupon-list-heading" aria-busy={loading}>
        <div className={styles.sectionHeading}><h2 id="coupon-list-heading">Saved coupons</h2></div>
        {data.coupons.length ? <ul className={styles.recordList}>{data.coupons.map(coupon => {
          const action = coupon.active ? 'Disable' : 'Enable';
          const scope = coupon.product_id ? coupon.product_title || products.find(product => product.id === coupon.product_id)?.title || 'Gift unavailable' : 'All eligible gifts';
          return <li key={coupon.id} className={styles.record}>
            <article aria-labelledby={`coupon-${coupon.id}`}>
              <div className={styles.recordHeading}><h3 id={`coupon-${coupon.id}`}>{coupon.code}</h3><span className={styles.badge} data-tone={coupon.active ? 'success' : 'neutral'}>{coupon.active ? 'Active' : 'Disabled'}</span></div>
              <p className={styles.meta}>{coupon.discount_bps / 100}% off · {scope}</p>
              <dl className={couponStyles.counts}>
                <div><dt>Limit</dt><dd>{coupon.redemption_limit.toLocaleString('en-IN')}</dd></div>
                <div><dt>Completed</dt><dd>{coupon.completed.toLocaleString('en-IN')}</dd></div>
                <div><dt>Pending</dt><dd>{coupon.pending.toLocaleString('en-IN')}</dd></div>
                <div><dt>Available</dt><dd>{coupon.available.toLocaleString('en-IN')}</dd></div>
              </dl>
              {coupon.needs_attention > 0 && <p className={styles.failureNote}>{coupon.needs_attention} needs attention</p>}
              <div className={styles.recordActions}><button type="button" className={styles.secondary} disabled={disabled} onClick={() => void save('admin.coupons.set_active', { coupon_id: coupon.id, active: !coupon.active }, coupon.id, `Coupon ${coupon.code} ${coupon.active ? 'disabled' : 'enabled'}.`)}>
                {pending === coupon.id ? <LoadingIndicator>Saving {coupon.code}…</LoadingIndicator> : `${action} ${coupon.code}`}
              </button></div>
            </article>
          </li>;
        })}</ul> : <div className={styles.empty}><h3>No coupons yet</h3><p>Created coupons will appear here.</p></div>}
      </section>
    </>}
  </div>;
}
