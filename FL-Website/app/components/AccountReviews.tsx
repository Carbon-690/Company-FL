import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import styles from './AccountReviews.module.css';

type EligibleOrder = { id: string; reference: string; product_id: string | null; product_title: string };
type MyReview = { id: string; order_id: string; product_title: string; rating: number; body: string; is_featured: boolean };
type ReviewRecords = { orders: EligibleOrder[]; reviews: MyReview[] };
export function AccountReviews() {
  const [records, setRecords] = useState<ReviewRecords | null>(null);
  const [orderId, setOrderId] = useState('');
  const [rating, setRating] = useState('5');
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [writing, setWriting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => { setRecords(await backendRequest<ReviewRecords>('reviews.eligibility')); }, []);
  useEffect(() => { let active = true; backendRequest<ReviewRecords>('reviews.eligibility').then(result => { if (active) setRecords(result); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Your reviews could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  async function retry() {
    setLoading(true); setError('');
    try { await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your reviews could not be loaded.'); }
    finally { setLoading(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending || !orderId) return;
    setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.create', { order_id: orderId, rating: Number(rating), body: body.trim() }); setBody(''); setOrderId(''); setWriting(false); setNotice('Your review is published.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be published.'); }
    finally { setPending(false); }
  }
  async function remove(reviewId: string) {
    if (pending) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.delete', { review_id: reviewId }); setDeleting(null); setNotice('Your review has been deleted. You can post a new review if you wish.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be deleted.'); }
    finally { setPending(false); }
  }
  return <section className={styles.panel} aria-labelledby="my-reviews-title"><h2 id="my-reviews-title">My reviews</h2>
    {loading && <>{records ? <LoadingIndicator>Updating your reviews…</LoadingIndicator> : <LoadingSkeleton variant="list" label="Loading your reviews…" />}</>}
    {records && <>
      {records.reviews.length ? <div className={styles.grid}>{records.reviews.map(review => <article className={styles.record} key={review.id}><div className={styles.reviewHeading}><h3>{review.product_title || 'Custom order'}</h3><span className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}<span aria-hidden="true">{'☆'.repeat(5 - review.rating)}</span></span></div><p className={styles.reviewBody}>{review.body}</p>{deleting === review.id ? <div className={styles.confirm}><p>Delete this review? You can write a new one later.</p><div className={styles.actions}><button className={styles.secondary} type="button" disabled={pending} onClick={() => setDeleting(null)}>Keep review</button><button className={styles.button} type="button" disabled={pending} onClick={() => void remove(review.id)}>{pending ? <LoadingIndicator>Deleting…</LoadingIndicator> : 'Delete review'}</button></div></div> : <button className={styles.textButton} type="button" onClick={() => setDeleting(review.id)}>Delete my review</button>}</article>)}</div> : <div className={styles.empty}><span aria-hidden="true">☆</span><h3>No reviews just yet.</h3><p>Once a gift you purchased is released, you can share a few words about it here.</p>{!records.orders.length && <Link className={styles.secondary} to="/gifts">Explore gifts</Link>}</div>}
      {records.orders.length > 0 && !writing && <div className={styles.writeAction}><button className={styles.button} type="button" onClick={() => setWriting(true)}>Write a review</button><p className={styles.muted}>Reviews are public and appear with your username.</p></div>}
      {records.orders.length > 0 && writing && <form className={styles.form} onSubmit={submit}><div className={styles.formHeading}><h3>A few words from you.</h3><button className={styles.textButton} type="button" disabled={pending} onClick={() => setWriting(false)}>Cancel</button></div><label>Gift to review<select required value={orderId} onChange={event => setOrderId(event.target.value)} disabled={pending}><option value="">Choose your purchased gift</option>{records.orders.map(order => <option key={order.id} value={order.id}>{order.product_title || 'Custom order'} · {order.reference}</option>)}</select></label><label>Rating<select value={rating} onChange={event => setRating(event.target.value)} disabled={pending}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} {value === 1 ? 'star' : 'stars'}</option>)}</select></label><label>Your review<textarea required rows={4} minLength={10} maxLength={2000} value={body} onChange={event => setBody(event.target.value)} disabled={pending} /></label><p className={styles.muted}>Your username will be public. Leave out contact details and private gift content. Published reviews can be deleted, but cannot be edited.</p><button className={styles.button} disabled={pending || body.trim().length < 10 || !orderId}>{pending ? <LoadingIndicator>Publishing…</LoadingIndicator> : 'Publish my review'}</button></form>}
    </>}
    {error && <div className={styles.confirm}><p className={styles.error} role="alert">{error}</p>{!records && <button className={styles.secondary} type="button" disabled={loading} onClick={() => void retry()}>Try again</button>}</div>}{notice && <p className={styles.success} role="status">{notice}</p>}
  </section>;
}
