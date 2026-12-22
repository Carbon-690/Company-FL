import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import { LoadingSkeleton } from './LoadingSkeleton';
import base from './AdminWorkspace.module.css';
import styles from './WhatsAppQueue.module.css';

type Order = { id: string; order_reference: string; gift_title: string };
type Waiting = Order & {
  purchaser_first_name?: string; ready_at: string; link_sent_at?: string;
  alert_failed: boolean; legacy: boolean;
};
type Queue = {
  server_now: string; paid_today: number; sent_today: number; pending_count: number;
  pending: Waiting[]; sent: (Order & { manual_sent_at: string })[];
};

export function useWhatsAppQueue(showList: boolean) {
  const [data, setData] = useState<Queue>();
  const [count, setCount] = useState<number>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const refresh = useCallback(async (includeNext = false) => {
    const current = ++request.current;
    if (showList) setLoading(true);
    try {
      const next = await backendRequest<Queue>('admin.delivery.whatsapp_queue', { summary: !showList && !includeNext });
      if (current !== request.current) return;
      setCount(next.pending_count);
      if (showList) { setData(next); setError(''); }
      if (includeNext) return next.pending.find(item => !item.legacy)?.id;
    } catch (failure) {
      if (showList && current === request.current) setError(failure instanceof Error ? failure.message : 'Could not refresh deliveries.');
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [showList]);

  useEffect(() => {
    if (!showList) setData(undefined);
    void refresh();
    const update = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(update, showList ? 30000 : 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      request.current++;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refresh, showList]);
  return { data, count, refresh, loading, error };
}

function indiaTime(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }) + ' IST';
}

function waitingTime(at: string, now: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(at)) / 60000));
  if (!minutes) return 'Just now';
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + ' hr ' + (minutes % 60) + ' min';
}

export function WhatsAppQueue({ queue }: { queue: ReturnType<typeof useWhatsAppQueue> }) {
  const { data, loading, refresh, error } = queue;
  const [view, setView] = useState('Pending');
  const heading = useRef<HTMLDivElement>(null);
  const attention = data?.pending.filter(item => item.alert_failed || item.legacy || item.link_sent_at) ?? [];
  const waiting = view === 'Pending' ? data?.pending ?? [] : attention;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  return <div className={styles.queue} ref={heading} tabIndex={-1}>
    <div className={styles.summary}>
      {data && <div><span>Today · IST</span><strong>{data.paid_today}</strong> paid {data.paid_today === 1 ? 'order' : 'orders'}
        <strong>{data.sent_today}</strong> sent via WhatsApp</div>}
      <button type="button" disabled={loading} className={base.secondary} onClick={() => void refresh()}>{loading ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    {error && <p role="alert" className={styles.warning}>{error} {data && 'Showing the last saved list.'}</p>}
    {!data && !error && <LoadingSkeleton variant="list" label="Loading WhatsApp deliveries…" />}
    {data && <>
      <div className={base.subtabs} role="group" aria-label="Delivery status">
        {['Pending', 'Sent', 'Needs attention'].map(label => <button key={label} type="button"
          aria-pressed={label === view} onClick={() => setView(label)}>
          {label}{label === 'Pending' ? ' (' + data.pending_count + ')' : label === 'Needs attention' ? ' (' + attention.length + ')' : ''}
        </button>)}
      </div>
      {view === 'Sent' ? <>
        <p className={base.muted}>Last 100 manual sends, most recent first.</p>
        {data.sent.map(item => <article key={item.id} className={styles.sent}>
          <div><span>Order #{item.order_reference}</span><h2>{item.gift_title}</h2></div>
          <time dateTime={item.manual_sent_at}>{indiaTime(item.manual_sent_at)}</time>
        </article>)}
        {!data.sent.length && <p className={base.muted}>No manual sends recorded yet.</p>}
      </> : <>
        {!!waiting.length && <div className={styles.columns} aria-hidden="true">
          <span>Gift and order</span><span>Buyer</span><span>Waiting time</span><span />
        </div>}
        {waiting.map(item => <article className={styles.row} key={item.id}>
          <div className={styles.gift}><h2>{item.gift_title}</h2><span>Order #{item.order_reference}</span>
            {item.link_sent_at && <strong>Link sent · QR pending</strong>}
            {item.legacy ? <strong>Earlier request · check Operations</strong> : item.alert_failed && <strong>Admin email failed or unconfirmed</strong>}
          </div>
          <span className={styles.buyer}>{item.purchaser_first_name || '—'}</span>
          <time title={indiaTime(item.ready_at)} dateTime={item.ready_at} className={styles.waiting}>
            {waitingTime(item.ready_at, data.server_now)}
          </time>
          <Link className={base.secondary} aria-label={`${item.legacy ? 'Review' : item.link_sent_at ? 'Finish QR for' : 'Deliver'} order ${item.order_reference}`}
            to={item.legacy ? '/admin#operations' : `/admin?deliveryJob=${item.id}#whatsapp`}>
            {item.legacy ? 'Review' : item.link_sent_at ? 'Finish QR' : 'Deliver'}
          </Link>
        </article>)}
        {!waiting.length && <div className={base.empty}>
          <h2>{view === 'Pending' ? 'No deliveries waiting' : 'No deliveries need attention'}</h2>
          <p>New deliveries appear here automatically.</p>
        </div>}
      </>}
    </>}
  </div>;
}
