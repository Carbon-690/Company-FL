import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { backendRequest } from '../lib/backend';
import { Sketch } from './CustomSketchbook';
import { RatingStars } from './ReviewArtwork';
import { InkArrow } from './StorefrontArtwork';
import { Avatar } from './Avatar';
import type { PublicReview } from '../lib/community';
import styles from './AccountReviews.module.css';

type EligibleOrder = { id: string; reference: string; product_id: string | null; product_title: string };
type MyReview = PublicReview & { order_id: string };
type ReviewRecords = { orders: EligibleOrder[]; reviews: MyReview[] };
export function AccountReviews() {
  const [records, setRecords] = useState<ReviewRecords | null>(null);
  const [orderId, setOrderId] = useState('');
  const [rating, setRating] = useState('');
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
    event.preventDefault(); if (pending || !rating || !orderId) return;
    setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.create', { order_id: orderId, rating: Number(rating), body: body.trim() }); setBody(''); setOrderId(''); setRating(''); setWriting(false); setNotice('Your review is published.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be published.'); }
    finally { setPending(false); }
  }
  async function remove(reviewId: string) {
    if (pending) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('reviews.delete', { review_id: reviewId }); setDeleting(null); setNotice('Your review has been deleted. You can post a new review if you wish.'); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be deleted.'); }
    finally { setPending(false); }
  }

  const eligible = records?.orders || [];
  const selected = eligible.find(order => order.id === orderId) || eligible[0];

  function startReview() {
    setOrderId(selected.id);
    setWriting(true);
    setNotice('');
    setError('');
  }

  return <section className={styles.panel} aria-label="My reviews">
    {loading && (records ? <LoadingIndicator>Updating your reviews…</LoadingIndicator> : <LoadingSkeleton variant="list" label="Loading your reviews…" />)}
    {records && <>
      {eligible.length > 0 && !writing && <div className={styles.invite}>
        <div>
          <p className={styles.kicker}>{eligible.length === 1 ? 'Ready for your review' : `${eligible.length} gifts to review`}</p>
          <h2>How was <em>{selected.product_title || 'your custom gift'}?</em></h2>
          <p className={styles.muted}>Order #{selected.reference}</p>
          <button className={styles.button} type="button" disabled={pending} onClick={startReview}>Write a review <InkArrow /></button>
          <p className={styles.muted}>Reviews are public and appear with your picture and username.</p>
        </div>
        <Sketch art="stationery" className={styles.art} />
      </div>}
      {!eligible.length && !records.reviews.length && <div className={styles.invite}>
        <div>
          <h2>No reviews <em>just yet.</em></h2>
          <p className={styles.muted}>Once a gift you purchased is released, you can share a few words about it here.</p>
          <Link className={styles.button} to="/gifts">Explore gifts <InkArrow /></Link>
        </div>
        <Sketch art="stationery" className={styles.art} />
      </div>}
      {eligible.length > 0 && writing && <form className={styles.form} onSubmit={submit}>
        <div className={styles.heading}>
          <h2>A few words <em>from you.</em></h2>
          <button className={styles.textButton} type="button" disabled={pending} onClick={() => setWriting(false)}>Cancel</button>
        </div>
        <div className={styles.choices}>
          <label>Gift to review
            <select aria-label="Gift to review" aria-describedby="review-reference" required autoFocus value={orderId} onChange={event => setOrderId(event.target.value)} disabled={pending}>
              {eligible.map(order => <option key={order.id} value={order.id}>{order.product_title || 'Custom order'}{eligible.length > 1 && ' · ' + order.reference}</option>)}
            </select>
            <span className={styles.orderRef} id="review-reference">Order #{selected.reference}</span>
          </label>
          <fieldset className={styles.rating} disabled={pending}>
            <legend>Rating</legend>
            {[1, 2, 3, 4, 5].map(star => <label key={star} className={styles.star}>
              <input type="radio" required name="rating" value={star} checked={Number(rating) === star} onChange={e => setRating(e.target.value)}
                aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`} />
              <svg viewBox="0 0 26 26" aria-hidden="true" fill={star <= Number(rating) ? '#ffc766' : '#fff9ec'}>
                <path d="m13 2 3.4 7.2 8 1-5.9 5.4 1.6 8-7-4-7.3 4 1.5-8-5.8-5.4 8-1Z" stroke="#90531d" strokeWidth="1.45" strokeLinejoin="round" />
              </svg>
            </label>)}
          </fieldset>
        </div>
        <label>Your review
          <textarea required rows={4} minLength={10} maxLength={2000} value={body} placeholder="What made this gift special?"
            aria-describedby="review-guidance" onChange={event => setBody(event.target.value)} disabled={pending} />
        </label>
        <p className={styles.remaining}>{body.trim().length < 10 ? 'At least 10 characters' : ''} <span>{body.length} / 2,000</span></p>
        <p className={styles.muted} id="review-guidance">Your picture and username will be public. Leave out private details. Once published, you can delete your review but can’t edit it.</p>
        <button className={styles.button} disabled={pending || body.trim().length < 10 || !orderId || !rating}>
          {pending ? <LoadingIndicator>Publishing…</LoadingIndicator> : <>Publish my review <InkArrow /></>}
        </button>
      </form>}
      {records.reviews.length > 0 && <section className={styles.published}>
        <h2>Published reviews</h2>
      {records.reviews.map(review => <article className={styles.record} key={review.id}>
        <div className={styles.heading}>
          <h3><Avatar id={review.avatar_id} /> {review.product_title || 'Custom order'}</h3>
          <RatingStars rating={review.rating} />
        </div>
        <p className={styles.reviewBody}>{review.body}</p>
        {deleting === review.id ? <div className={styles.confirm}>
          <p>Delete this review? You can write a new one later.</p>
          <div className={styles.actions}>
            <button className={styles.secondary} type="button" disabled={pending} onClick={() => setDeleting(null)}>Keep review</button>
            <button className={styles.button} type="button" disabled={pending} onClick={() => void remove(review.id)}>
              {pending ? <LoadingIndicator>Deleting…</LoadingIndicator> : 'Delete review'}
            </button>
          </div>
        </div> : <button className={styles.textButton} type="button" onClick={() => setDeleting(review.id)}>Delete my review</button>}
      </article>)}
      </section>}
    </>}
    {error && <div className={styles.confirm}>
      <p role="alert">{error}</p>
      {!records && <button className={styles.secondary} type="button" disabled={loading} onClick={() => void retry()}>Try again</button>}
    </div>}
    {notice && <p className={styles.success} role="status">{notice}</p>}
  </section>;
}
