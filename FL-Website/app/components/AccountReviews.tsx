import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { backendRequest } from '../lib/backend';
import styles from '../styles/backend.module.css';

type EligibleOrder = { id: string; reference: string; product_id: string | null; product_title: string };
type MyReview = { id: string; order_id: string; product_title: string; rating: number; body: string; is_featured: boolean };
type ReviewRecords = { orders: EligibleOrder[]; reviews: MyReview[] };
export function AccountReviews() {
  const [records, setRecords] = useState<ReviewRecords | null>(null);
  const [orderId, setOrderId] = useState('');
  const [rating, setRating] = useState('5');
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => { setRecords(await backendRequest<ReviewRecords>('reviews.eligibility')); }, []);
  useEffect(() => { let active = true; backendRequest<ReviewRecords>('reviews.eligibility').then(result => { if (active) setRecords(result); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Your reviews could not be loaded.'); }); return () => { active = false; }; }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending || !orderId) return;
    setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.create', { order_id: orderId, rating: Number(rating), body: body.trim() }); setBody(''); setOrderId(''); setNotice('Your review is published.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be published.'); }
    finally { setPending(false); }
  }
  async function remove(reviewId: string) {
    if (pending) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.delete', { review_id: reviewId }); setNotice('Your review has been deleted. You can post a new review if you wish.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be deleted.'); }
    finally { setPending(false); }
  }
  return <section className={styles.panel} aria-labelledby="my-reviews-title"><h2 id="my-reviews-title">My reviews</h2>
    <p className={styles.muted}>Review a gift you purchased after its release. Free claims and ownership transfers do not count as purchases. Reviews are public and cannot be edited; you can delete yours and post again.</p>
    {records && <>
      {records.reviews.length ? <div className={styles.grid}>{records.reviews.map(review => <article className={styles.record} key={review.id}><h3>{review.product_title || 'Custom order'}</h3><p aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}</p><p>{review.body}</p><button className={styles.secondary} type="button" disabled={pending} onClick={() => void remove(review.id)}>Delete my review</button></article>)}</div> : <p className={styles.muted}>You have not posted a review.</p>}
      {records.orders.length > 0 && <form className={styles.form} onSubmit={submit}><label>Gift to review<select required value={orderId} onChange={event => setOrderId(event.target.value)} disabled={pending}><option value="">Choose your purchased gift</option>{records.orders.map(order => <option key={order.id} value={order.id}>{order.product_title || 'Custom order'} · {order.reference}</option>)}</select></label><label>Rating<select value={rating} onChange={event => setRating(event.target.value)} disabled={pending}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} {value === 1 ? 'star' : 'stars'}</option>)}</select></label><label>Your review<textarea required rows={4} minLength={10} maxLength={2000} value={body} onChange={event => setBody(event.target.value)} disabled={pending} /></label><p className={styles.muted}>Your username will be public. Please leave out personal contact details and private gift content.</p><button className={styles.button} disabled={pending || body.trim().length < 10 || !orderId}>{pending ? 'Publishing…' : 'Publish my review'}</button></form>}
    </>}
    {error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}
  </section>;
}
